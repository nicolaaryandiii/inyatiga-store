import HTML from "./admin.html";
import { PACKING_GRAM, PICKUP_OPTION, ZONE_NAMA, slugify } from "../../src/katalog.js";
import { emailDikirim, kirimEmail } from "./email.js";
import { bacaProduk, bacaToko, jenisGambar, tokoBersih, uang } from "./katalog.js";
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
const LUNAS = "('Lunas','Dikemas','Dikirim','Selesai')";
const MAKS_FOTO = 8;

export function halamanAdmin(toko) {
  const nonce = acakHex(16);
  return new Response(HTML.replaceAll("__NONCE__", nonce).replace("__TOKO__", toko), {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
      "Cross-Origin-Opener-Policy": "same-origin",
      "Strict-Transport-Security": "max-age=63072000",
      "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self' blob: ${toko}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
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

export async function rutAdmin(request, env, ctx, url) {
  const db = env.DB;
  try {
    // Cegah permintaan titipan dari situs lain
    if (request.headers.get("Origin") !== url.origin) return json(gagal("Permintaan ditolak."), 403);
    const aksi = url.pathname.slice("/admin/api/".length);
    const token = tokenDari(request);
    const hash = token ? await sha(token) : "";
    const sah = token && (await db.prepare("SELECT 1 AS x FROM admin_sesi WHERE hash = ? AND exp > ?").bind(hash, Date.now()).first());
    // unggahan besar hanya dibaca bila sudah login
    const d = await bacaJson(request, sah && aksi === "foto_tambah" ? 1300000 : 50000);
    if (!d) return json(gagal("Data tidak valid atau terlalu besar."), 400);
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
    if (!sah) return json(gagal("Silakan masuk dulu."), 401);
    if (aksi === "keluar") {
      await db.prepare("DELETE FROM admin_sesi WHERE hash = ?").bind(hash).run();
      return json({ ok: true }, 200, kuki("", 0));
    }
    if (!Object.hasOwn(AKSI, aksi)) return json(gagal("Aksi tidak dikenal."), 404);
    return json(await AKSI[aksi](db, d, { env, ctx, hash, asal: url.origin }));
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


const AKSI = {
  async ringkas(db, d, k) {
    const [t, menipis] = await db.batch([
      db.prepare(`SELECT
        COUNT(*) FILTER (WHERE status = 'Menunggu Pembayaran') AS menunggu,
        COALESCE(SUM(total) FILTER (WHERE status = 'Menunggu Pembayaran'), 0) AS menunggu_rp,
        COUNT(*) FILTER (WHERE status IN ('Lunas','Dikemas')) AS perlu_kirim,
        COUNT(*) FILTER (WHERE status IN ${LUNAS}) AS dibayar,
        COALESCE(SUM(total) FILTER (WHERE status IN ${LUNAS}), 0) AS omzet,
        COUNT(*) FILTER (WHERE status IN ${LUNAS} AND waktu >= ?1) AS dibayar_30,
        COALESCE(SUM(total) FILTER (WHERE status IN ${LUNAS} AND waktu >= ?1), 0) AS omzet_30
        FROM pesanan`).bind(Date.now() - 30 * 86400e3),
      db.prepare(`SELECT p.nama, v.ukuran, v.masuk - v.terjual AS sisa FROM v_stok v JOIN produk p ON p.id = v.produk_id
        WHERE p.tampil = 1 AND v.masuk IS NOT NULL AND v.masuk - v.terjual <= 3
          AND EXISTS (SELECT 1 FROM json_each(p.ukuran_json) u WHERE u.value = v.ukuran) ORDER BY sisa`),
    ]);
    return { ok: true, total: t.results[0], menipis: menipis.results, katalog: await bacaProduk(db, k.asal, true) };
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
    const baris = (lagi ? results.slice(0, PER_HALAMAN) : results).map(({ kunci: _k, wa_norm: _w, akun_id: _a, email_resi: _e, ...r }) => r);
    return { ok: true, baris, lagi };
  },

  async pesanan_ubah(db, d, k) {
    const lama = await db.prepare("SELECT * FROM pesanan WHERE id = ?").bind(Number(d.id) || 0).first();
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
    if (beda) await db.batch([
      db.prepare("UPDATE pesanan SET status = ?, resi = ?, catatan = ?, diubah_at = ? WHERE id = ?").bind(d.status, resi, catatan, Date.now(), lama.id),
      catat(db, "pesanan", lama.no, beda),
    ]);
    // Kabari pembeli saat dikirim, dan sekali lagi bila nomor resi baru diisi/diganti belakangan
    const kabari = d.status === "Dikirim" && lama.email && lama.kurir !== PICKUP_OPTION.label && (lama.email_resi === null || (resi && resi !== lama.email_resi));
    if (!kabari) return { ok: true };
    const terkirim = await kirimEmail(k.env, {
      to: lama.email,
      subject: `INYATIGA order ${lama.no} has been shipped`,
      text: emailDikirim({ ...lama, resi }),
      kunci: `kirim-${lama.id}-${(await sha(resi)).slice(0, 12)}`,
    });
    if (terkirim) await db.prepare("UPDATE pesanan SET email_resi = ? WHERE id = ?").bind(resi, lama.id).run();
    return { ok: true, email: terkirim ? "terkirim" : "gagal" };
  },

  // Penjualan di luar website (bazar, WhatsApp, door prize)
  async pesanan_tambah(db, d, k) {
    const nama = teks(d.nama, 100);
    if (nama.length < 2) return gagal("Nama wajib diisi.");
    if (!waSah(d.wa)) return gagal("Nomor WhatsApp tidak valid.");
    if (!STATUS.includes(d.status)) return gagal("Status tidak valid.");
    const items = [];
    const produk = await bacaProduk(db, k.asal, true);
    for (const i of Array.isArray(d.items) ? d.items.slice(0, 30) : []) {
      const p = produk.find((x) => x.id === i?.id);
      if (!p || !p.sizes.includes(i.size) || !Number.isInteger(i.qty) || i.qty < 1 || i.qty > 999) return gagal("Barang atau jumlah tidak valid.");
      items.push({ p, size: i.size, qty: i.qty });
    }
    if (!items.length) return gagal("Pilih minimal satu barang.");
    const subtotal = uang(d.subtotal);
    const ongkir = uang(d.ongkir);
    if (subtotal === null || ongkir === null) return gagal("Nominal tidak valid.");
    const kunci = crypto.randomUUID();
    // harga khusus dibagi rata menurut harga katalog, supaya laporan per produk tetap benar
    const normal = items.reduce((s, i) => s + i.p.price * i.qty, 0);
    for (let coba = 0; coba < 8; coba++) {
      const no = `#INY-${tglWita()}-${100 + acakAngka(900)}`;
      const kol = {
        no, kunci, waktu: Date.now(), nama, wa: digit(d.wa), wa_norm: normWa(d.wa), email: emailBersih(d.email),
        alamat: teks(d.alamat, 400) || "AMBIL DI TOKO", pesanan: items.map((i) => `${i.p.name} (${i.size}) x${i.qty}`).join("\n"),
        jumlah_item: items.reduce((s, i) => s + i.qty, 0), subtotal, kurir: teks(d.kurir, 40) || PICKUP_OPTION.label,
        ongkir_tarif: ongkir, ongkir, total: subtotal + ongkir, metode: teks(d.metode, 80) || "QRIS",
        berat_gram: items.reduce((s, i) => s + i.p.weight * i.qty, 0) + PACKING_GRAM,
        status: d.status, catatan: teks(d.catatan, 500),
      };
      const nm = Object.keys(kol);
      try {
        await db.batch([
          db.prepare(`INSERT INTO pesanan (${nm.join(",")}) VALUES (${nm.map(() => "?").join(",")})`).bind(...Object.values(kol)),
          ...items.map((i) =>
            db
              .prepare("INSERT INTO pesanan_item (pesanan_id, produk_id, ukuran, qty, harga, modal) SELECT id, ?, ?, ?, ?, ? FROM pesanan WHERE kunci = ?")
              .bind(i.p.id, i.size, i.qty, Math.round((i.p.price * subtotal) / normal), i.p.modal, kunci)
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

  async laporan(db, d) {
    const tgl = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? Date.parse(v + "T00:00:00+08:00") : NaN);
    const dari = d.dari ? tgl(d.dari) : 0;
    const sampai = d.sampai ? tgl(d.sampai) + 86400e3 : 9e15;
    if (Number.isNaN(dari) || Number.isNaN(sampai) || sampai <= dari) return gagal("Rentang tanggal tidak valid.");
    const di = `p.status IN ${LUNAS} AND p.waktu >= ?1 AND p.waktu < ?2`;
    const [t, m, produk, hari] = await db.batch([
      db.prepare(`SELECT COUNT(*) AS pesanan, COALESCE(SUM(jumlah_item),0) AS barang, COALESCE(SUM(total),0) AS omzet, COALESCE(SUM(subtotal),0) AS produk,
        COALESCE(SUM(diskon),0) AS diskon, COALESCE(SUM(ongkir),0) AS ongkir, COALESCE(SUM(ongkir_tarif),0) AS tarif, COALESCE(SUM(kode_unik),0) AS kode_unik
        FROM pesanan p WHERE ${di}`).bind(dari, sampai),
      db.prepare(`SELECT COALESCE(SUM(i.qty * COALESCE(i.modal, r.modal)),0) AS modal, COALESCE(SUM(i.qty) FILTER (WHERE COALESCE(i.modal, r.modal) IS NULL),0) AS tanpa_modal
        FROM pesanan_item i JOIN pesanan p ON p.id = i.pesanan_id LEFT JOIN produk r ON r.id = i.produk_id WHERE ${di}`).bind(dari, sampai),
      db.prepare(`SELECT COALESCE(r.nama, 'Produk ' || i.produk_id) AS nama, i.ukuran, SUM(i.qty) AS qty, SUM(i.qty * i.harga) AS penjualan
        FROM pesanan_item i JOIN pesanan p ON p.id = i.pesanan_id LEFT JOIN produk r ON r.id = i.produk_id WHERE ${di}
        GROUP BY i.produk_id, i.ukuran ORDER BY qty DESC, penjualan DESC LIMIT 100`).bind(dari, sampai),
      db.prepare(`SELECT date(p.waktu / 1000, 'unixepoch', '+8 hours') AS tgl, COUNT(*) AS pesanan, SUM(p.jumlah_item) AS barang, SUM(p.total) AS omzet
        FROM pesanan p WHERE ${di} GROUP BY tgl ORDER BY tgl DESC LIMIT 400`).bind(dari, sampai),
    ]);
    const x = t.results[0];
    const { modal, tanpa_modal } = m.results[0];
    // uang masuk - ongkir yang dibayarkan ke kurir - harga modal
    return { ok: true, total: { ...x, modal, tanpa_modal, laba: x.omzet - x.tarif - modal }, produk: produk.results, hari: hari.results };
  },

  async produk(db, d, k) {
    return { ok: true, baris: await bacaProduk(db, k.asal, true) };
  },
  async produk_simpan(db, d) {
    const nama = teks(d.nama, 120);
    const kategori = teks(d.kategori, 40);
    const harga = uang(d.harga);
    const modal = d.modal === null || d.modal === undefined ? null : uang(d.modal);
    const berat = uang(d.berat);
    const deskripsi = String(d.deskripsi ?? "").replace(/[^\S\n]+/g, " ").trim().slice(0, 3000);
    const ukuran = [...new Set((Array.isArray(d.ukuran) ? d.ukuran : []).map((u) => teks(u, 20)))].filter(Boolean);
    if (nama.length < 3) return gagal("Nama produk minimal 3 huruf.");
    if (!kategori) return gagal("Kategori wajib diisi.");
    if (!harga) return gagal("Harga wajib diisi.");
    if (d.modal !== null && d.modal !== undefined && modal === null) return gagal("Harga modal tidak valid.");
    if (!berat || berat > 50000) return gagal("Berat wajib diisi, dalam gram.");
    if (!ukuran.length || ukuran.length > 20 || ukuran.some((u) => u.includes("|"))) return gagal("Isi 1 sampai 20 ukuran, dipisah koma.");
    const kolom = [nama, kategori, harga, modal, berat, JSON.stringify(ukuran), deskripsi, d.tampil ? 1 : 0, uang(d.urutan) ?? 0];
    const now = Date.now();
    if (d.id) {
      const r = await db
        .prepare("UPDATE produk SET nama=?, kategori=?, harga=?, modal=?, berat_gram=?, ukuran_json=?, deskripsi=?, tampil=?, urutan=?, diubah_at=? WHERE id=? RETURNING id")
        .bind(...kolom, now, Number(d.id) || 0)
        .first();
      if (!r) return gagal("Produk tidak ditemukan.");
      // ukuran baru mulai dari stok 0, bukan "tanpa batas"
      await db.batch([
        ...ukuran.map((u) => db.prepare("INSERT INTO stok VALUES (?, ?, 0) ON CONFLICT DO NOTHING").bind(r.id, u)),
        catat(db, "produk", nama, "diubah"),
      ]);
      return { ok: true, id: r.id };
    }
    const dasar = slugify(nama) || "produk";
    for (let i = 0; i < 20; i++) {
      const id = await db
        .prepare(
          `INSERT INTO produk (nama, kategori, harga, modal, berat_gram, ukuran_json, deskripsi, tampil, urutan, slug, dibuat_at)
           VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT (slug) DO NOTHING RETURNING id`
        )
        .bind(...kolom, i ? `${dasar}-${i + 1}` : dasar, now)
        .first("id");
      if (!id) continue;
      const awal = (u) => uang(d.stok_awal?.[u]) ?? 0;
      await db.batch([
        ...ukuran.map((u) => db.prepare("INSERT INTO stok VALUES (?, ?, ?)").bind(id, u, awal(u))),
        ...ukuran.filter(awal).map((u) =>
          db.prepare("INSERT INTO stok_riwayat (waktu, produk_id, ukuran, jenis, jumlah, sisa, catatan) VALUES (?1, ?2, ?3, 'Barang masuk', ?4, ?4, 'Stok awal')").bind(now, id, u, awal(u))
        ),
        catat(db, "produk", nama, "ditambah"),
      ]);
      return { ok: true, id };
    }
    return gagal("Nama produk sudah terlalu sering dipakai. Ganti namanya.");
  },
  async produk_hapus(db, d) {
    const id = Number(d.id) || 0;
    const terjual = await db.prepare("SELECT 1 AS x FROM pesanan_item WHERE produk_id = ? LIMIT 1").bind(id).first();
    if (terjual) return gagal("Produk ini pernah dipesan, jadi tidak bisa dihapus. Sembunyikan saja.");
    const nama = await db.prepare("SELECT nama FROM produk WHERE id = ?").bind(id).first("nama");
    if (!nama) return gagal("Produk tidak ditemukan.");
    await db.batch([
      ...["foto", "stok", "stok_riwayat"].map((t) => db.prepare(`DELETE FROM ${t} WHERE produk_id = ?`).bind(id)),
      db.prepare("DELETE FROM produk WHERE id = ?").bind(id),
      catat(db, "produk", nama, "dihapus"),
    ]);
    return { ok: true };
  },
  async foto_tambah(db, d) {
    const tipe = jenisGambar(d.data);
    if (!tipe) return gagal("Berkas ini bukan foto JPG, PNG, atau WebP.");
    const id = acakHex(12);
    const r = await db
      .prepare(
        `INSERT INTO foto (id, produk_id, urutan, tipe, data) SELECT ?1, id, 99, ?3, ?4 FROM produk
         WHERE id = ?2 AND (SELECT COUNT(*) FROM foto WHERE produk_id = ?2) < ?5`
      )
      .bind(id, Number(d.produk_id) || 0, tipe, d.data, MAKS_FOTO * 2)
      .run();
    return r.meta.changes ? { ok: true, id } : gagal("Foto tidak bisa ditambahkan.");
  },
  // Tetapkan urutan foto; foto yang tidak disebut dihapus.
  async foto_atur(db, d) {
    const id = Number(d.produk_id) || 0;
    const ids = Array.isArray(d.ids) ? d.ids.map(String) : null;
    if (!ids || ids.length > MAKS_FOTO) return gagal(`Maksimal ${MAKS_FOTO} foto per produk.`);
    await db.batch([
      db.prepare("DELETE FROM foto WHERE produk_id = ? AND id NOT IN (SELECT value FROM json_each(?))").bind(id, JSON.stringify(ids)),
      ...ids.map((f, n) => db.prepare("UPDATE foto SET urutan = ? WHERE id = ? AND produk_id = ?").bind(n, f, id)),
      db.prepare("UPDATE produk SET hover_foto = ? WHERE id = ?").bind(ids.includes(d.hover) ? d.hover : null, id),
    ]);
    return { ok: true };
  },

  async stok(db, d, k) {
    const { results } = await db.prepare("SELECT * FROM v_stok").all();
    const peta = new Map(results.map((r) => [`${r.produk_id}|${r.ukuran}`, r]));
    return {
      ok: true,
      baris: (await bacaProduk(db, k.asal, true)).flatMap((p) =>
        p.sizes.map((s) => {
          const r = peta.get(`${p.id}|${s}`);
          return { produk_id: p.id, nama: p.name, tampil: p.tampil, ukuran: s, masuk: r ? r.masuk : null, terjual: r ? r.terjual : 0 };
        })
      ),
    };
  },
  // jenis: "Barang masuk" (+), "Rusak/hilang" (-), "Hitung ulang" (jumlah = sisa sebenarnya), "Tanpa batas"
  async stok_gerak(db, d, k) {
    const p = (await bacaProduk(db, k.asal, true)).find((x) => x.id === d.produk_id);
    if (!p || !p.sizes.includes(d.ukuran)) return gagal("Produk tidak dikenal.");
    const jml = uang(d.jumlah);
    const tanpaBatas = d.jenis === "Tanpa batas";
    if (!["Barang masuk", "Rusak/hilang", "Hitung ulang", "Tanpa batas"].includes(d.jenis)) return gagal("Jenis perubahan tidak dikenal.");
    if (!tanpaBatas && (jml === null || jml > 100000 || (jml === 0 && d.jenis !== "Hitung ulang"))) return gagal("Isi jumlah barang.");
    const kunci = [p.id, d.ukuran];
    await db.prepare("INSERT INTO stok VALUES (?, ?, NULL) ON CONFLICT DO NOTHING").bind(...kunci).run();
    const terjual = "(SELECT terjual FROM v_stok v WHERE v.produk_id = stok.produk_id AND v.ukuran = stok.ukuran)";
    const baru = {
      "Barang masuk": `COALESCE(masuk, ${terjual}) + ?3`,
      "Rusak/hilang": "masuk - ?3",
      "Hitung ulang": `${terjual} + ?3`,
      "Tanpa batas": "NULL",
    }[d.jenis];
    const syarat = d.jenis === "Rusak/hilang" ? `AND masuk IS NOT NULL AND masuk - ${terjual} >= ?3` : "AND ?3 IS ?3";
    const r = await db
      .prepare(`UPDATE stok SET masuk = ${baru} WHERE produk_id = ?1 AND ukuran = ?2 ${syarat} RETURNING masuk, masuk - ${terjual} AS sisa`)
      .bind(...kunci, tanpaBatas ? 0 : jml)
      .first();
    if (!r) return gagal("Jumlahnya lebih besar dari sisa stok.");
    await db.batch([
      db
        .prepare("INSERT INTO stok_riwayat (waktu, produk_id, ukuran, jenis, jumlah, sisa, catatan) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .bind(Date.now(), ...kunci, d.jenis, tanpaBatas ? null : jml, r.sisa, teks(d.catatan, 200)),
      catat(db, "stok", `${p.name} (${d.ukuran})`, `${d.jenis}${tanpaBatas ? "" : " " + jml}, sisa ${r.sisa ?? "tanpa batas"}`),
    ]);
    return { ok: true, masuk: r.masuk };
  },
  async stok_riwayat(db) {
    const { results } = await db
      .prepare(
        `SELECT r.waktu, COALESCE(p.nama, 'Produk ' || r.produk_id) AS nama, r.ukuran, r.jenis, r.jumlah, r.sisa, r.catatan
         FROM stok_riwayat r LEFT JOIN produk p ON p.id = r.produk_id ORDER BY r.id DESC LIMIT 100`
      )
      .all();
    return { ok: true, baris: results };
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
    const { results: p } = await db.prepare("SELECT kunci, nilai FROM pengaturan WHERE kunci IN ('batal_otomatis_jam','email_notif')").all();
    const nilai = Object.fromEntries(p.map((x) => [x.kunci, x.nilai]));
    const { results } = await db.prepare("SELECT waktu, aksi, objek, detail FROM admin_log ORDER BY id DESC LIMIT 50").all();
    return {
      ok: true, batal_otomatis_jam: Number(nilai.batal_otomatis_jam) || 0, email_notif: nilai.email_notif || "",
      toko: await bacaToko(db), zona: ZONE_NAMA, riwayat: results,
    };
  },
  async pengaturan_simpan(db, d) {
    const jam = uang(d.batal_otomatis_jam);
    if (jam === null || jam > 720) return gagal("Pembatalan otomatis: isi 0 sampai 720 jam.");
    const email = emailBersih(d.email_notif);
    if (d.email_notif && !email) return gagal("Email notifikasi tidak valid.");
    const { toko, pesan } = tokoBersih(d.toko);
    if (!toko) return gagal(pesan);
    const simpan = (k, v) => db.prepare("INSERT OR REPLACE INTO pengaturan VALUES (?, ?)").bind(k, v);
    await db.batch([
      simpan("batal_otomatis_jam", String(jam)), simpan("email_notif", email), simpan("toko", JSON.stringify(toko)),
      catat(db, "pengaturan", "toko", `batal otomatis ${jam} jam, gratis ongkir di atas ${toko.gratisMin}, rekening ${toko.bank.bank} …${toko.bank.no.slice(-4)}`),
    ]);
    return { ok: true };
  },
  async tes_email(db, d, k) {
    const to = await db.prepare("SELECT nilai FROM pengaturan WHERE kunci = 'email_notif'").first("nilai");
    if (!to) return gagal("Isi dan simpan email notifikasi dulu.");
    if (!(await pakaiBatas(db, "tes_email", 5, 3600))) return gagal("Terlalu sering. Coba lagi satu jam lagi.");
    const ok = await kirimEmail(k.env, { to, subject: "Tes email INYATIGA", text: "Email dari server INYATIGA berfungsi. Notifikasi order baru akan masuk ke alamat ini." });
    return ok ? { ok: true, to } : gagal("Email gagal dikirim. Cek domain dan kunci API di Resend.");
  },
  async ganti_password(db, d, { hash: hashSesi }) {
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
