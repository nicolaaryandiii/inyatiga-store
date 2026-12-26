import {
  PACKING_GRAM,
  PICKUP_OPTION,
  getShippingOptions,
  hitungBiaya,
} from "../../src/katalog.js";
import { cariSesi } from "./akun.js";
import { emailOrder, emailOrderBaru, kirimEmail } from "./email.js";
import { bacaProduk, bacaToko } from "./katalog.js";
import { acakAngka, digit, emailBersih, logGalat, normWa, pakaiBatas, sha, teks, tglWita, waSah } from "./util.js";
import { cekVoucher } from "./voucher.js";

const MAKS_BELUM_BAYAR_PER_WA = 3;

export async function petaStok(db) {
  const { results } = await db.prepare("SELECT produk_id, ukuran, masuk, terjual FROM v_stok WHERE masuk IS NOT NULL").all();
  return Object.fromEntries(results.map((r) => [`${r.produk_id}|${r.ukuran}`, Math.max(0, r.masuk - r.terjual)]));
}

// [{p, size, qty}] menurut katalog, atau null bila ada item yang tidak dikenal / tidak dijual.
function bacaItem(arr, produk) {
  if (!Array.isArray(arr) || !arr.length || arr.length > 30) return null;
  const peta = new Map();
  for (const i of arr) {
    const p = produk.find((x) => x.id === i?.id);
    if (!p || !p.sizes.includes(i.size) || !Number.isInteger(i.qty) || i.qty < 1 || i.qty > 99) return null;
    const k = `${p.id}|${i.size}`;
    const ada = peta.get(k);
    if (ada) ada.qty += i.qty;
    else peta.set(k, { p, size: i.size, qty: i.qty });
  }
  return [...peta.values()];
}

// Harga, ongkir, diskon, dan total SELALU dihitung di sini; angka dari browser hanya dibandingkan.
export async function buatPesanan(d, { env, ctx, ip, asal }) {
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
  const [produk, toko] = await Promise.all([bacaProduk(db, asal), bacaToko(db)]);
  if (!["QRIS", `Transfer ${toko.bank.bank}`].includes(d.metode)) return gagal("harga");
  const items = bacaItem(d.itemsData, produk);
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

  const berat = items.reduce((s, i) => s + i.p.weight * i.qty, 0) + PACKING_GRAM;
  const kurir = ambil
    ? PICKUP_OPTION
    : getShippingOptions({
        prov: alamat.provinsi,
        kota: alamat.kota,
        kec: alamat.kecamatan,
        billableKg: Math.max(1, Math.ceil(berat / 1000)),
      }, toko).find((o) => o.label === d.kurir && o.available);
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
  const b = hitungBiaya({ subtotal, diskon, courier: kurir, kodeUnik, gratisMin: toko.gratisMin });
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
            .prepare(`INSERT INTO pesanan_item (pesanan_id, produk_id, ukuran, qty, harga, modal)
               SELECT id, ?1, ?2, ?3, ?4, (SELECT modal FROM produk WHERE id = ?1) FROM pesanan WHERE kunci = ?5`)
            .bind(i.p.id, i.size, i.qty, i.p.price, kunci)
        ),
      ]);
      ctx.waitUntil(kirimKonfirmasi(env, { no, ...o }, akun, toko.bank).catch((e) => logGalat("konfirmasi order", e)));
      ctx.waitUntil(kabariToko(env, { no, ...o }, asal).catch((e) => logGalat("kabar order baru", e)));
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

async function kabariToko(env, o, asal) {
  const to = await env.DB.prepare("SELECT nilai FROM pengaturan WHERE kunci = 'email_notif'").first("nilai");
  // batas harian supaya order iseng tidak menghabiskan jatah email
  if (!to || !(await pakaiBatas(env.DB, "notif", 60, 86400))) return;
  await kirimEmail(env, { to, subject: `Order baru ${o.no}: ${o.nama}, Rp${o.total.toLocaleString("id-ID")}`, text: emailOrderBaru(o, asal), kunci: "notif-" + o.kunci });
}

async function kirimKonfirmasi(env, o, akun, bank) {
  if (!o.email) return;
  // Email yang belum terbukti milik pembeli: maksimal 2 per alamat per hari
  if (!akun?.verified) {
    const k = (await sha(o.email)).slice(0, 20);
    if (!(await pakaiBatas(env.DB, "mail:" + k, 2, 86400))) return;
  }
  await kirimEmail(env, { to: o.email, subject: `INYATIGA order ${o.no} received`, text: emailOrder(o, bank), kunci: "order-" + o.kunci });
}

// Riwayat pesanan pemilik akun. Pesanan tamu ikut tampil hanya bila email akun sudah terverifikasi.
export async function pesananSaya(db, a) {
  const { results } = await db
    .prepare(
      `SELECT no, waktu, status, pesanan, total, kurir, resi FROM pesanan
       WHERE akun_id = ?1 ${a.verified ? "OR email = ?2" : "AND ?2 IS NOT NULL"} ORDER BY waktu DESC LIMIT 50`
    )
    .bind(a.id, a.email)
    .all();
  return { ok: true, pesanan: results };
}
