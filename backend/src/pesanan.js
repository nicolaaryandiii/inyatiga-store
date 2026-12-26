import {
  BANK,
  PACKING_GRAM,
  PICKUP_OPTION,
  PRODUCTS,
  WEIGHT_GRAM,
  getShippingOptions,
  hitungBiaya,
} from "../../src/katalog.js";
import { cariSesi } from "./akun.js";
import { emailOrder, kirimEmail } from "./email.js";
import { acakAngka, digit, emailBersih, logGalat, normWa, pakaiBatas, sha, teks, tglWita, waSah } from "./util.js";
import { cekVoucher } from "./voucher.js";

const MAKS_BELUM_BAYAR_PER_WA = 3;
const METODE = ["QRIS", `Transfer ${BANK.bank}`];

export async function petaStok(db) {
  const { results } = await db.prepare("SELECT produk_id, ukuran, masuk, terjual FROM v_stok WHERE masuk IS NOT NULL").all();
  return Object.fromEntries(results.map((r) => [`${r.produk_id}|${r.ukuran}`, Math.max(0, r.masuk - r.terjual)]));
}

// [{p, size, qty}] menurut katalog, atau null bila ada item yang tidak dikenal / tidak dijual.
function bacaItem(arr) {
  if (!Array.isArray(arr) || !arr.length || arr.length > 30) return null;
  const peta = new Map();
  for (const i of arr) {
    const p = PRODUCTS.find((x) => x.id === i?.id && !x.hidden);
    if (!p || !p.sizes.includes(i.size) || !Number.isInteger(i.qty) || i.qty < 1 || i.qty > 99) return null;
    const k = `${p.id}|${i.size}`;
    const ada = peta.get(k);
    if (ada) ada.qty += i.qty;
    else peta.set(k, { p, size: i.size, qty: i.qty });
  }
  return [...peta.values()];
}

// Harga, ongkir, diskon, dan total SELALU dihitung di sini; angka dari browser hanya dibandingkan.
export async function buatPesanan(d, { env, ctx, ip }) {
  const db = env.DB;
  const gagal = (error, data) => ({ ok: false, error, ...data });

  const kunci = String(d.kunci || "");
  if (!/^[0-9a-f-]{36}$/.test(kunci)) return gagal("data");
  const lama = () => db.prepare("SELECT no, total FROM pesanan WHERE kunci = ?").bind(kunci).first();
  const sudah = await lama();
  if (sudah) return { ok: true, no: sudah.no, total: sudah.total };

  const nama = teks(d.nama, 100);
  if (nama.length < 2) return gagal("nama");
  if (!waSah(d.wa)) return gagal("wa_tidak_valid");
  if (!METODE.includes(d.metode)) return gagal("data");
  const items = bacaItem(d.itemsData);
  if (!items) return gagal("produk");

  const ambil = d.kurir === PICKUP_OPTION.label;
  const alamat = {
    alamat: teks(d.alamat, 400),
    kecamatan: teks(d.kecamatan, 80),
    kota: teks(d.kota, 80),
    provinsi: teks(d.provinsi, 80),
    kode_pos: digit(d.kodePos).slice(0, 5),
  };
  if (!ambil && (alamat.alamat.length < 5 || !alamat.kecamatan || !alamat.kota || !alamat.provinsi || alamat.kode_pos.length !== 5))
    return gagal("alamat");

  const berat = items.reduce((s, i) => s + (WEIGHT_GRAM[i.p.id] ?? 250) * i.qty, 0) + PACKING_GRAM;
  const kurir = ambil
    ? PICKUP_OPTION
    : getShippingOptions({
        prov: alamat.provinsi,
        kota: alamat.kota,
        kec: alamat.kecamatan,
        billableKg: Math.max(1, Math.ceil(berat / 1000)),
      }).find((o) => o.label === d.kurir && o.available);
  if (!kurir) return gagal("kurir");

  const subtotal = items.reduce((s, i) => s + i.p.price * i.qty, 0);
  let voucher = null;
  let diskon = 0;
  if (d.voucher) {
    const v = await cekVoucher(db, ip, { kode: d.voucher, subtotal, wa: d.wa });
    if (!v.ok) return gagal("voucher", { pesan: v.pesan });
    voucher = v.kode;
    diskon = v.diskon;
  }
  const kodeUnik = Number.isInteger(d.kodeUnik) && d.kodeUnik >= 1 && d.kodeUnik <= 99 ? d.kodeUnik : 0;
  if (!kodeUnik) return gagal("data");
  const b = hitungBiaya({ subtotal, diskon, courier: kurir, kodeUnik });
  if (b.total !== d.total) return gagal("harga", { total: b.total });

  const wa = digit(d.wa);
  const waNorm = normWa(wa);
  const [{ results: r1 }, { results: r2 }] = await db.batch([
    db.prepare("SELECT COUNT(*) AS n FROM pesanan WHERE wa_norm = ? AND status = 'Menunggu Pembayaran'").bind(waNorm),
    db.prepare("SELECT no FROM pesanan WHERE status = 'Menunggu Pembayaran' AND total = ? LIMIT 1").bind(b.total),
  ]);
  if (r1[0].n >= MAKS_BELUM_BAYAR_PER_WA) return gagal("pending");
  if (!(await pakaiBatas(db, "order:" + ip, 10, 600)) || !(await pakaiBatas(db, "order:semua", 120, 600))) return gagal("rate");

  const akun = d.sesi ? await cariSesi(db, d.sesi) : null;
  const o = {
    kunci,
    waktu: Date.now(),
    nama,
    wa,
    wa_norm: waNorm,
    email: akun ? akun.email : emailBersih(d.email),
    akun_id: akun ? akun.id : null,
    ...alamat,
    pesanan: items.map((i) => `${i.p.name} (${i.size}) x${i.qty}`).join("\n"),
    jumlah_item: items.reduce((s, i) => s + i.qty, 0),
    subtotal,
    voucher,
    diskon,
    kurir: kurir.label,
    ongkir_tarif: kurir.base,
    subsidi: b.subsidy,
    ongkir: b.ongkir,
    kode_unik: kodeUnik,
    total: b.total,
    metode: d.metode,
    berat_gram: berat,
    catatan: r2[0] ? `NOMINAL SAMA dengan ${r2[0].no} (cek mutasi hati-hati)` : "",
  };

  for (let coba = 0; coba < 12; coba++) {
    // 3 digit seperti biasa; 5 digit bila nomor hari itu mulai penuh
    const no = `#INY-${tglWita()}-${coba < 8 ? 100 + acakAngka(900) : 10000 + acakAngka(90000)}`;
    const kol = { no, ...o };
    const nm = Object.keys(kol);
    try {
      await db.batch([
        db.prepare(`INSERT INTO pesanan (${nm.join(",")}) VALUES (${nm.map(() => "?").join(",")})`).bind(...Object.values(kol)),
        ...items.map((i) =>
          db
            .prepare("INSERT INTO pesanan_item (pesanan_id, produk_id, ukuran, qty) SELECT id, ?, ?, ? FROM pesanan WHERE kunci = ?")
            .bind(i.p.id, i.size, i.qty, kunci)
        ),
      ]);
      ctx.waitUntil(kirimKonfirmasi(env, { no, ...o }, akun).catch((e) => logGalat("konfirmasi order", e)));
      return { ok: true, no, total: o.total };
    } catch (e) {
      const m = String(e?.message);
      if (m.includes("STOK_KURANG")) return gagal("stok", { stok: await petaStok(db) });
      if (m.includes("VOUCHER_HABIS")) return gagal("voucher", { pesan: "This voucher has been fully redeemed." });
      if (m.includes("pesanan.kunci")) {
        const s = await lama();
        return { ok: true, no: s.no, total: s.total };
      }
      if (!m.includes("pesanan.no")) throw e; // nomor bentrok: pilih nomor lain
    }
  }
  throw new Error("nomor order habis");
}

async function kirimKonfirmasi(env, o, akun) {
  if (!o.email) return;
  // Email yang belum terbukti milik pembeli: maksimal 2 per alamat per hari
  if (!akun?.verified) {
    const k = (await sha(o.email)).slice(0, 20);
    if (!(await pakaiBatas(env.DB, "mail:" + k, 2, 86400))) return;
  }
  await kirimEmail(env, { to: o.email, subject: `INYATIGA order ${o.no} received`, text: emailOrder(o), kunci: "order-" + o.kunci });
}
