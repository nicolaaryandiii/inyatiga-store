import { LABEL_TERPAKAI, TOKO_AWAL } from "../../src/katalog.js";
import { json, teks } from "./util.js";

export const uang = (v) => (Number.isInteger(v) && v >= 0 && v <= 1e9 ? v : null);

export async function bacaToko(db) {
  const t = await db.prepare("SELECT nilai FROM pengaturan WHERE kunci = 'toko'").first("nilai");
  return t ? JSON.parse(t) : TOKO_AWAL;
}

// Produk dalam bentuk yang dipakai website. asal = alamat server ini, untuk foto yang diunggah.
export async function bacaProduk(db, asal, semua = false) {
  const [p, f] = await db.batch([
    db.prepare(`SELECT * FROM produk ${semua ? "" : "WHERE tampil = 1"} ORDER BY urutan, id`),
    db.prepare("SELECT id, produk_id, url FROM foto ORDER BY produk_id, urutan, id"),
  ]);
  const foto = new Map();
  for (const x of f.results) {
    if (!foto.has(x.produk_id)) foto.set(x.produk_id, []);
    foto.get(x.produk_id).push({ id: x.id, url: x.url || `${asal}/foto/${x.id}` });
  }
  return p.results.map((r) => {
    const fs = foto.get(r.id) || [];
    const o = {
      id: r.id, slug: r.slug, name: r.nama, cat: r.kategori, price: r.harga, weight: r.berat_gram,
      sizes: JSON.parse(r.ukuran_json), desc: r.deskripsi, images: fs.map((x) => x.url),
      hover: fs.find((x) => x.id === r.hover_foto)?.url,
    };
    // modal dan produk tersembunyi hanya untuk admin
    return semua ? { ...o, modal: r.modal, tampil: !!r.tampil, urutan: r.urutan, foto: fs, hover_foto: r.hover_foto } : o;
  });
}

export async function kirimFoto(db, id) {
  const f = /^[\w-]{1,40}$/.test(id) ? await db.prepare("SELECT tipe, data FROM foto WHERE id = ? AND data IS NOT NULL").bind(id).first() : null;
  if (!f) return new Response("Not found", { status: 404 });
  return new Response(Uint8Array.fromBase64(f.data), {
    headers: {
      "Content-Type": f.tipe,
      "Cache-Control": "public, max-age=31536000, immutable", // id foto tidak pernah dipakai ulang
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'",
      "Cross-Origin-Resource-Policy": "cross-origin",
    },
  });
}

// Jenis gambar dari isi berkasnya, bukan dari nama. null = bukan gambar yang diterima.
export function jenisGambar(b64) {
  if (typeof b64 !== "string" || b64.length < 100 || b64.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(b64)) return null;
  const b = Uint8Array.fromBase64(b64.slice(0, 16));
  const s = String.fromCharCode(...b);
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (s.startsWith("\x89PNG")) return "image/png";
  if (s.startsWith("RIFF") && s.slice(8, 12) === "WEBP") return "image/webp";
  return null;
}

// Periksa pengaturan toko dari panel admin. Mengembalikan {toko} atau {pesan}.
export function tokoBersih(d) {
  const salah = (pesan) => ({ pesan });
  const bank = { bank: teks(d?.bank?.bank, 30), no: String(d?.bank?.no ?? "").replace(/\D/g, "").slice(0, 25), nama: teks(d?.bank?.nama, 80) };
  if (!bank.bank || bank.no.length < 5 || !bank.nama) return salah("Lengkapi nama bank, nomor rekening, dan nama pemilik.");
  const gratisMin = uang(d.gratisMin);
  if (gratisMin === null) return salah("Batas gratis ongkir tidak valid.");
  const reguler = [];
  for (const c of Array.isArray(d.reguler) ? d.reguler.slice(0, 8) : []) {
    const label = teks(c?.label, 40);
    const perKg = Array.isArray(c?.perKg) ? c.perKg.map(uang) : [];
    if (!label) return salah("Nama kurir wajib diisi.");
    if (perKg.length !== 8 || perKg.includes(null) || (c.aktif && perKg.includes(0))) return salah(`Isi tarif semua wilayah untuk ${label}.`);
    if ([...LABEL_TERPAKAI, ...reguler.map((r) => r.label)].some((x) => x.toLowerCase() === label.toLowerCase())) return salah(`Nama kurir ${label} sudah dipakai.`);
    reguler.push({ id: label === "JNE Regular" ? "JNE" : label === "J&T Express" ? "J&T" : label, label, perKg, aktif: !!c.aktif });
  }
  const i = d.instan || {};
  const angka = [i.lainnya, i.batasSubsidi, i.subsidi].map(uang);
  if (angka.includes(null)) return salah("Tarif kurir instan tidak valid.");
  const kecamatan = {};
  for (const [k, v] of Object.entries(i.kecamatan || {}).slice(0, 30)) {
    if (uang(v) === null) return salah("Tarif kurir instan tidak valid.");
    kecamatan[teks(k, 40).toUpperCase()] = v;
  }
  return { toko: { bank, gratisMin, reguler, instan: { aktif: !!i.aktif, lainnya: angka[0], batasSubsidi: angka[1], subsidi: angka[2], kecamatan } } };
}

export async function responsKatalog(db, asal, stok, headers) {
  const [produk, toko] = await Promise.all([bacaProduk(db, asal), bacaToko(db)]);
  return json({ ok: true, produk, toko, stok }, 200, headers);
}
