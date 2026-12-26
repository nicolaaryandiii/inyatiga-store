import HTML from "./admin.html";
import { PICKUP_OPTION, PRODUCTS, WEIGHT_GRAM, PACKING_GRAM } from "../../src/katalog.js";
import {
  HEX64, acakAngka, acakHex, bacaJson, batasPenuh, digit, emailBersih, json, kunciIp, logGalat, normWa, pakaiBatas,
  samaHash, sha, teks, tglWita, waSah,
} from "./util.js";
import { kodeVoucher } from "./voucher.js";

const STATUS = ["Menunggu Pembayaran", "Lunas", "Dikemas", "Dikirim", "Selesai", "Batal"];
const COOKIE = "__Host-inyadm";
const SESI_MS = 7 * 86400e3;
const PER_HALAMAN = 50;
const gagal = (pesan) => ({ ok: false, pesan });
const uang = (v) => (Number.isInteger(v) && v >= 0 && v <= 1e9 ? v : null);

export function halamanAdmin() {
  const nonce = acakHex(16);
  return new Response(HTML.replaceAll("__NONCE__", nonce), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Strict-Transport-Security": "max-age=63072000",
      "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
    },
  });
}

const kuki = (nilai, umur) => ({ "Set-Cookie": `${COOKIE}=${nilai}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${umur}` });
function tokenDari(request) {
  const m = (request.headers.get("Cookie") || "").match(new RegExp(`(?:^|;\\s*)${COOKIE}=([0-9a-f]{64})(?:;|$)`));
  return m ? m[1] : null;
}
async function mulaiSesi(db) {
  const token = acakHex();
  await db.prepare("INSERT INTO admin_sesi (hash, exp) VALUES (?, ?)").bind(await sha(token), Date.now() + SESI_MS).run();
  return json({ ok: true }, 200, kuki(token, SESI_MS / 1000));
}
const catat = (db, aksi, objek, detail = "") =>
  db.prepare("INSERT INTO admin_log (waktu, aksi, objek, detail) VALUES (?, ?, ?, ?)").bind(Date.now(), aksi, objek, detail);

export async function rutAdmin(request, env, url) {
  const db = env.DB;
  try {
    // Cegah permintaan titipan dari situs lain
    if (request.headers.get("Origin") !== url.origin) return json(gagal("Permintaan ditolak."), 403);
    const d = await bacaJson(request, 50000);
    if (!d) return json(gagal("Data tidak valid."), 400);
    const aksi = url.pathname.slice("/admin/api/".length);
    if (aksi === "masuk" || aksi === "aktivasi") {
      const ip = await kunciIp(request);
      if ((await batasPenuh(db, "adm:" + ip, 8)) || (await batasPenuh(db, "adm:semua", 100)))
        return json(gagal("Terlalu banyak percobaan. Coba lagi 15 menit lagi."), 429);
      const res = aksi === "masuk" ? await masuk(db, d) : await aktivasi(db, d);
      if (res) return res;
      await pakaiBatas(db, "adm:" + ip, 8, 900);
      await pakaiBatas(db, "adm:semua", 100, 900);
      return json(gagal(aksi === "masuk" ? "Password salah." : "Kode aktivasi salah atau sudah dipakai."), 401);
    }
    const token = tokenDari(request);
    const hash = token ? await sha(token) : "";
    const sah = token && (await db.prepare("SELECT 1 AS x FROM admin_sesi WHERE hash = ? AND exp > ?").bind(hash, Date.now()).first());
    if (!sah) return json(gagal("Silakan masuk dulu."), 401);
    if (aksi === "keluar") {
      await db.prepare("DELETE FROM admin_sesi WHERE hash = ?").bind(hash).run();
      return json({ ok: true }, 200, kuki("", 0));
    }
    if (!Object.hasOwn(AKSI, aksi)) return json(gagal("Aksi tidak dikenal."), 404);
    return json(await AKSI[aksi](db, d, hash));
  } catch (e) {
    logGalat("admin gagal", e, { path: url.pathname });
    return json(gagal("Server bermasalah. Coba lagi."), 500);
  }
}

async function masuk(db, d) {
  if (!HEX64.test(String(d.pass || ""))) return null;
  const a = await db.prepare("SELECT salt, hash FROM admin WHERE id = 1").first();
  if (!a || !samaHash(await sha(a.salt + d.pass), a.hash)) return null;
  return mulaiSesi(db);
}

// Kode aktivasi sekali pakai: hash-nya ada di pengaturan, dihapus begitu dipakai.
async function aktivasi(db, d) {
  if (!HEX64.test(String(d.pass || ""))) return null;
  const ada = await db
    .prepare("DELETE FROM pengaturan WHERE kunci = 'aktivasi_admin' AND nilai = ? RETURNING kunci")
    .bind(await sha(String(d.kode || "").trim()))
    .first();
  if (!ada) return null;
  const salt = acakHex();
  await db.batch([
    db.prepare("INSERT OR REPLACE INTO admin (id, salt, hash) VALUES (1, ?, ?)").bind(salt, await sha(salt + d.pass)),
    db.prepare("DELETE FROM admin_sesi"),
    catat(db, "aktivasi", "admin"),
  ]);
  return mulaiSesi(db);
}

const katalogRingkas = () => PRODUCTS.map((p) => ({ id: p.id, name: p.name, price: p.price, sizes: p.sizes, hidden: !!p.hidden }));

const AKSI = {
  async ringkas(db) {
    const [t, hari, menipis] = await db.batch([
      db.prepare(`SELECT
        COUNT(*) FILTER (WHERE status <> 'Batal') AS pesanan,
        COUNT(*) FILTER (WHERE status = 'Menunggu Pembayaran') AS menunggu,
        COALESCE(SUM(total) FILTER (WHERE status = 'Menunggu Pembayaran'), 0) AS menunggu_rp,
        COUNT(*) FILTER (WHERE status IN ('Lunas','Dikemas')) AS perlu_kirim,
        COUNT(*) FILTER (WHERE status IN ('Lunas','Dikemas','Dikirim','Selesai')) AS dibayar,
        COALESCE(SUM(total) FILTER (WHERE status IN ('Lunas','Dikemas','Dikirim','Selesai')), 0) AS omzet,
        COALESCE(SUM(subtotal) FILTER (WHERE status IN ('Lunas','Dikemas','Dikirim','Selesai')), 0) AS produk,
        COALESCE(SUM(diskon) FILTER (WHERE status IN ('Lunas','Dikemas','Dikirim','Selesai')), 0) AS diskon,
        COALESCE(SUM(ongkir) FILTER (WHERE status IN ('Lunas','Dikemas','Dikirim','Selesai')), 0) AS ongkir,
        COALESCE(SUM(subsidi) FILTER (WHERE status IN ('Lunas','Dikemas','Dikirim','Selesai')), 0) AS subsidi,
        COALESCE(SUM(kode_unik) FILTER (WHERE status IN ('Lunas','Dikemas','Dikirim','Selesai')), 0) AS kode_unik
        FROM pesanan`),
      db.prepare(`SELECT date(waktu / 1000, 'unixepoch', '+8 hours') AS tgl,
        COUNT(*) AS pesanan, SUM(jumlah_item) AS item,
        COALESCE(SUM(total) FILTER (WHERE status IN ('Lunas','Dikemas','Dikirim','Selesai')), 0) AS omzet
        FROM pesanan WHERE status <> 'Batal' GROUP BY tgl ORDER BY tgl DESC LIMIT 60`),
      db.prepare("SELECT produk_id, ukuran, masuk - terjual AS sisa FROM v_stok WHERE masuk IS NOT NULL AND masuk - terjual <= 3 ORDER BY sisa"),
    ]);
    return { ok: true, total: t.results[0], hari: hari.results, menipis: menipis.results, katalog: katalogRingkas() };
  },

  async pesanan(db, d) {
    const syarat = [];
    const nilai = [];
    if (STATUS.includes(d.status)) {
      syarat.push("status = ?");
      nilai.push(d.status);
    }
    const q = teks(d.q, 60);
    if (q) {
      const pola = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
      syarat.push("(no LIKE ? ESCAPE '\\' OR nama LIKE ? ESCAPE '\\' OR wa LIKE ? ESCAPE '\\' OR resi LIKE ? ESCAPE '\\')");
      nilai.push(pola, pola, pola, pola);
    }
    const di = syarat.length ? "WHERE " + syarat.join(" AND ") : "";
    const semua = d.semua === true;
    const hal = Number.isInteger(d.hal) && d.hal > 0 ? d.hal : 0;
    const { results } = await db
      .prepare(`SELECT * FROM pesanan ${di} ORDER BY waktu DESC, id DESC LIMIT ? OFFSET ?`)
      .bind(...nilai, semua ? 10000 : PER_HALAMAN + 1, semua ? 0 : hal * PER_HALAMAN)
      .all();
    const lagi = !semua && results.length > PER_HALAMAN;
    const baris = (lagi ? results.slice(0, PER_HALAMAN) : results).map(({ kunci: _k, wa_norm: _w, akun_id: _a, ...r }) => r);
    return { ok: true, baris, lagi };
  },

  async pesanan_ubah(db, d) {
    const lama = await db.prepare("SELECT id, no, status, resi, catatan FROM pesanan WHERE id = ?").bind(Number(d.id) || 0).first();
    if (!lama) return gagal("Pesanan tidak ditemukan.");
    if (!STATUS.includes(d.status)) return gagal("Status tidak valid.");
    const resi = teks(d.resi, 60);
    const catatan = teks(d.catatan, 500);
    if (lama.status === "Batal" && d.status !== "Batal") {
      // menghidupkan lagi pesanan batal = mengambil stok lagi
      const kurang = await db
        .prepare(
          `SELECT v.ukuran FROM (SELECT produk_id, ukuran, SUM(qty) AS qty FROM pesanan_item WHERE pesanan_id = ? GROUP BY produk_id, ukuran) i
           JOIN v_stok v ON v.produk_id = i.produk_id AND v.ukuran = i.ukuran
           WHERE v.masuk IS NOT NULL AND v.masuk - v.terjual < i.qty`
        )
        .bind(lama.id)
        .first();
      if (kurang) return gagal(`Stok ukuran ${kurang.ukuran} tidak cukup untuk mengaktifkan lagi pesanan ini. Tambah stok dulu.`);
    }
    const beda = [
      lama.status !== d.status && `status: ${lama.status} -> ${d.status}`,
      lama.resi !== resi && "resi diubah",
      lama.catatan !== catatan && "catatan diubah",
    ].filter(Boolean).join("; ");
    if (!beda) return { ok: true };
    await db.batch([
      db.prepare("UPDATE pesanan SET status = ?, resi = ?, catatan = ?, diubah_at = ? WHERE id = ?").bind(d.status, resi, catatan, Date.now(), lama.id),
      catat(db, "pesanan", lama.no, beda),
    ]);
    return { ok: true };
  },

  // Penjualan di luar website (bazar, WhatsApp, door prize)
  async pesanan_tambah(db, d) {
    const nama = teks(d.nama, 100);
    if (nama.length < 2) return gagal("Nama wajib diisi.");
    if (!waSah(d.wa)) return gagal("Nomor WhatsApp tidak valid.");
    if (!STATUS.includes(d.status)) return gagal("Status tidak valid.");
    const items = [];
    for (const i of Array.isArray(d.items) ? d.items.slice(0, 30) : []) {
      const p = PRODUCTS.find((x) => x.id === i?.id);
      if (!p || !p.sizes.includes(i.size) || !Number.isInteger(i.qty) || i.qty < 1 || i.qty > 999) return gagal("Barang atau jumlah tidak valid.");
      items.push({ p, size: i.size, qty: i.qty });
    }
    if (!items.length) return gagal("Pilih minimal satu barang.");
    const subtotal = uang(d.subtotal);
    const ongkir = uang(d.ongkir);
    if (subtotal === null || ongkir === null) return gagal("Nominal tidak valid.");
    const kunci = crypto.randomUUID();
    for (let coba = 0; coba < 8; coba++) {
      const no = `#INY-${tglWita()}-${100 + acakAngka(900)}`;
      const kol = {
        no, kunci, waktu: Date.now(), nama, wa: digit(d.wa), wa_norm: normWa(d.wa), email: emailBersih(d.email),
        alamat: teks(d.alamat, 400) || "AMBIL DI TOKO", pesanan: items.map((i) => `${i.p.name} (${i.size}) x${i.qty}`).join("\n"),
        jumlah_item: items.reduce((s, i) => s + i.qty, 0), subtotal, kurir: teks(d.kurir, 40) || PICKUP_OPTION.label,
        ongkir_tarif: ongkir, ongkir, total: subtotal + ongkir, metode: teks(d.metode, 80) || "QRIS",
        berat_gram: items.reduce((s, i) => s + (WEIGHT_GRAM[i.p.id] ?? 250) * i.qty, 0) + PACKING_GRAM,
        status: d.status, catatan: teks(d.catatan, 500),
      };
      const nm = Object.keys(kol);
      try {
        await db.batch([
          db.prepare(`INSERT INTO pesanan (${nm.join(",")}) VALUES (${nm.map(() => "?").join(",")})`).bind(...Object.values(kol)),
          ...items.map((i) =>
            db.prepare("INSERT INTO pesanan_item (pesanan_id, produk_id, ukuran, qty) SELECT id, ?, ?, ? FROM pesanan WHERE kunci = ?").bind(i.p.id, i.size, i.qty, kunci)
          ),
          catat(db, "pesanan", no, "ditambah manual"),
        ]);
        return { ok: true, no };
      } catch (e) {
        if (String(e?.message).includes("STOK_KURANG")) return gagal("Stok tidak cukup.");
        if (!String(e?.message).includes("pesanan.no")) throw e;
      }
    }
    return gagal("Gagal membuat nomor pesanan. Coba lagi.");
  },

  async stok(db) {
    const { results } = await db.prepare("SELECT * FROM v_stok").all();
    const peta = new Map(results.map((r) => [`${r.produk_id}|${r.ukuran}`, r]));
    return {
      ok: true,
      baris: PRODUCTS.flatMap((p) =>
        p.sizes.map((s) => {
          const r = peta.get(`${p.id}|${s}`);
          return { produk_id: p.id, nama: p.name, hidden: !!p.hidden, ukuran: s, masuk: r ? r.masuk : null, terjual: r ? r.terjual : 0 };
        })
      ),
    };
  },
  async stok_ubah(db, d) {
    const p = PRODUCTS.find((x) => x.id === d.produk_id);
    if (!p || !p.sizes.includes(d.ukuran)) return gagal("Produk tidak dikenal.");
    const masuk = d.masuk === null ? null : uang(d.masuk);
    if (d.masuk !== null && masuk === null) return gagal("Jumlah stok tidak valid.");
    await db.batch([
      db.prepare("INSERT INTO stok (produk_id, ukuran, masuk) VALUES (?1, ?2, ?3) ON CONFLICT (produk_id, ukuran) DO UPDATE SET masuk = ?3").bind(p.id, d.ukuran, masuk),
      catat(db, "stok", `${p.id}|${d.ukuran}`, `stok masuk = ${masuk ?? "tidak dilacak"}`),
    ]);
    return { ok: true };
  },

  async voucher(db) {
    const { results } = await db
      .prepare("SELECT v.*, (SELECT COUNT(*) FROM pesanan p WHERE p.voucher = v.kode AND p.status <> 'Batal') AS terpakai FROM voucher v ORDER BY v.kode")
      .all();
    return { ok: true, baris: results };
  },
  async voucher_simpan(db, d) {
    const kode = kodeVoucher(d.kode);
    if (!kode) return gagal("Kode voucher: 3-20 huruf, angka, - atau _.");
    if (!["Persen", "Nominal"].includes(d.jenis)) return gagal("Jenis voucher tidak valid.");
    const nilai = uang(d.nilai);
    if (!nilai || (d.jenis === "Persen" && nilai > 100)) return gagal("Nilai voucher tidak valid.");
    const angka = [d.maks_diskon, d.min_belanja, d.kuota, d.maks_per_wa].map((v) => uang(v ?? 0));
    if (angka.includes(null)) return gagal("Ada angka yang tidak valid.");
    // tanggal "YYYY-MM-DD" dalam WITA; berakhir berlaku sampai akhir hari itu
    const tgl = (v, tambah) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? Date.parse(v + "T00:00:00+08:00") + tambah : null);
    const mulai = tgl(d.mulai, 0);
    const berakhir = tgl(d.berakhir, 86400e3);
    if (Number.isNaN(mulai) || Number.isNaN(berakhir)) return gagal("Tanggal tidak valid.");
    await db.batch([
      db
        .prepare(
          `INSERT INTO voucher (kode, jenis, nilai, maks_diskon, min_belanja, kuota, maks_per_wa, mulai, berakhir, aktif, deskripsi)
           VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11) ON CONFLICT (kode) DO UPDATE SET
           jenis=?2, nilai=?3, maks_diskon=?4, min_belanja=?5, kuota=?6, maks_per_wa=?7, mulai=?8, berakhir=?9, aktif=?10, deskripsi=?11`
        )
        .bind(kode, d.jenis, nilai, ...angka, mulai, berakhir, d.aktif ? 1 : 0, teks(d.deskripsi, 200)),
      catat(db, "voucher", kode, "disimpan"),
    ]);
    return { ok: true };
  },
  async voucher_hapus(db, d) {
    const kode = kodeVoucher(d.kode);
    await db.batch([db.prepare("DELETE FROM voucher WHERE kode = ?").bind(kode), catat(db, "voucher", kode, "dihapus")]);
    return { ok: true };
  },

  async pelanggan(db) {
    const { results } = await db
      .prepare(
        `SELECT a.email, a.nama, a.wa, a.alamat, a.kecamatan, a.kota, a.provinsi, a.kode_pos, a.promo, a.verified, a.daftar_at, a.login_at,
          (SELECT COUNT(*) FROM pesanan p WHERE p.akun_id = a.id AND p.status <> 'Batal') AS pesanan
         FROM akun a ORDER BY a.daftar_at DESC LIMIT 5000`
      )
      .all();
    return { ok: true, baris: results };
  },

  async pengaturan(db) {
    const jam = await db.prepare("SELECT nilai FROM pengaturan WHERE kunci = 'batal_otomatis_jam'").first("nilai");
    const { results } = await db.prepare("SELECT waktu, aksi, objek, detail FROM admin_log ORDER BY id DESC LIMIT 30").all();
    return { ok: true, batal_otomatis_jam: Number(jam) || 0, riwayat: results };
  },
  async pengaturan_simpan(db, d) {
    const jam = uang(d.batal_otomatis_jam);
    if (jam === null || jam > 720) return gagal("Isi 0 sampai 720 jam.");
    await db.batch([
      db.prepare("INSERT OR REPLACE INTO pengaturan VALUES ('batal_otomatis_jam', ?)").bind(String(jam)),
      catat(db, "pengaturan", "batal otomatis", `${jam} jam`),
    ]);
    return { ok: true };
  },
  async ganti_password(db, d, hashSesi) {
    if (!HEX64.test(String(d.lama || "")) || !HEX64.test(String(d.baru || ""))) return gagal("Password tidak valid.");
    const a = await db.prepare("SELECT salt, hash FROM admin WHERE id = 1").first();
    if (!samaHash(await sha(a.salt + d.lama), a.hash)) return gagal("Password lama salah.");
    const salt = acakHex();
    await db.batch([
      db.prepare("UPDATE admin SET salt = ?, hash = ? WHERE id = 1").bind(salt, await sha(salt + d.baru)),
      db.prepare("DELETE FROM admin_sesi WHERE hash <> ?").bind(hashSesi),
      catat(db, "password", "admin", "diganti"),
    ]);
    return { ok: true };
  },
};
