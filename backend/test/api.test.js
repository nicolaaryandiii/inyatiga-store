import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { Miniflare, Response as MfResponse, convertV4MiniflareOptions } from "miniflare";
import { TOKO_AWAL } from "../../src/katalog.js";

const TOKO = "https://inyatiga-store.vercel.app";
const API = "https://api.test";
const sha = (t) => createHash("sha256").update(t).digest("hex");
const PASS = "a".repeat(64);
let mf, db, email = [], resendGagal = false, ipKe = 0;

before(async () => {
  const dir = mkdtempSync(join(tmpdir(), "iny-"));
  execFileSync("npx", ["wrangler", "deploy", "--dry-run", "--outdir", dir], { stdio: "ignore", env: { ...process.env, WRANGLER_SEND_METRICS: "false" } });
  const html = readdirSync(dir).find((f) => f.endsWith(".html"));
  mf = new Miniflare(convertV4MiniflareOptions({
    compatibilityDate: "2026-12-26",
    modules: [
      { type: "ESModule", path: "index.js", contents: readFileSync(join(dir, "index.js"), "utf8") },
      { type: "Text", path: html, contents: readFileSync(join(dir, html), "utf8") },
    ],
    d1Databases: ["DB"],
    bindings: { TOKO_URL: TOKO, EMAIL_DARI: "INYATIGA <x@example.com>", RESEND_API_KEY: "kunci-tes" },
    outboundService: async (req) => {
      email.push(await req.json());
      return new MfResponse("{}", { status: resendGagal ? 500 : 200 });
    },
  }));
  db = await mf.getD1Database("DB");
  const sql = readdirSync("migrations").sort().map((f) => readFileSync("migrations/" + f, "utf8")).join("\n").replace(/--.*$/gm, "");
  // pisahkan per pernyataan; trigger berakhir dengan "END;"
  const st = [];
  let buf = "";
  for (const b of sql.split("\n")) {
    buf += b + "\n";
    if (/;\s*$/.test(b) && (!/CREATE TRIGGER/.test(buf) || /END;\s*$/.test(b))) st.push(buf), (buf = "");
  }
  await db.batch(st.map((s) => db.prepare(s)));
});
after(() => mf?.dispose());

const post = async (data, { origin = TOKO, ip } = {}) => {
  const r = await mf.dispatchFetch(API + "/", {
    method: "POST",
    headers: { "Content-Type": "text/plain", ...(origin ? { Origin: origin } : {}), "CF-Connecting-IP": ip || `10.0.0.${ipKe}` },
    body: JSON.stringify(data),
  });
  return r.json();
};
const satu = (sql, ...a) => db.prepare(sql).bind(...a).first();
const jeda = async (f) => {
  for (let i = 0; i < 50; i++) {
    if (await f()) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  assert.fail("menunggu terlalu lama");
};

// batas gratis ongkir untuk tes; toko live memakai 0 (semua pesanan gratis)
const aturGratis = (gratisMin) =>
  db.prepare("INSERT OR REPLACE INTO pengaturan VALUES ('toko', ?)").bind(JSON.stringify({ ...TOKO_AWAL, gratisMin })).run();

beforeEach(async () => {
  ipKe++;
  email = [];
  resendGagal = false;
  await db.batch(["pesanan_item", "pesanan", "sesi", "akun", "stok", "voucher", "batas", "admin_sesi", "admin", "admin_log", "stok_riwayat", "pengaturan"].map((t) => db.prepare(`DELETE FROM ${t}`)));
  await db.batch([db.prepare("DELETE FROM foto WHERE url IS NULL"), db.prepare("DELETE FROM produk WHERE id > 6"), db.prepare("UPDATE produk SET harga = 185000, modal = NULL, tampil = 1 WHERE id = 1")]);
  await aturGratis(560000);
});

const order = (x = {}) => ({
  action: "pesan", kunci: randomUUID(), nama: "Budi", wa: "0812 3456 789", email: "", alamat: "", kecamatan: "-", kota: "-", provinsi: "-", kodePos: "",
  itemsData: [{ id: 1, size: "All Size", qty: 1 }], kurir: "Store Pickup", metode: "QRIS", kodeUnik: 37, voucher: "", total: 185037, ...x,
});
const kirim = (x) =>
  order({ alamat: "Jl. Contoh No. 1", kecamatan: "Palaran", kota: "Kota Samarinda", provinsi: "Kalimantan Timur", kodePos: "75243", ...x });

test("order ambil di toko: tersimpan dengan angka server dan email", async () => {
  const r = await post(order({ email: "budi@example.com" }));
  assert.equal(r.ok, true);
  assert.match(r.no, /^#INY-\d{8}-\d{3}$/);
  const p = await satu("SELECT * FROM pesanan");
  assert.equal(p.total, 185037);
  assert.equal(p.wa_norm, "08123456789");
  assert.equal(p.status, "Menunggu Pembayaran");
  await jeda(() => email.length === 1);
  assert.match(email[0].text, /TOTAL TO PAY: Rp185\.037/);
});

test("ongkir dihitung server: instan bersubsidi, reguler, dan gratis ongkir", async () => {
  // Palaran 50.000 - subsidi 15.000
  assert.equal((await post(kirim({ kurir: "Instant Courier", total: 185000 + 35000 + 37 }))).ok, true);
  const p = await satu("SELECT ongkir_tarif, subsidi, ongkir FROM pesanan");
  assert.deepEqual({ ...p }, { ongkir_tarif: 50000, subsidi: 15000, ongkir: 35000 });
  assert.equal((await post(kirim({ kurir: "JNE Regular", total: 185000 + 9000 + 37, wa: "081200000001" }))).ok, true);
  const banyak = kirim({ kurir: "JNE Regular", itemsData: [{ id: 1, size: "All Size", qty: 4 }], total: 740037, wa: "081200000002" });
  assert.equal((await post(banyak)).ok, true);
});

test("batas gratis ongkir 0: semua pesanan gratis ongkir, termasuk kurir instan", async () => {
  await aturGratis(0);
  assert.equal((await post(kirim({ kurir: "Instant Courier", total: 185037 }))).ok, true);
  const p = await satu("SELECT ongkir_tarif, subsidi, ongkir FROM pesanan");
  assert.deepEqual({ ...p }, { ongkir_tarif: 50000, subsidi: 50000, ongkir: 0 });
  assert.equal((await post(kirim({ kurir: "JNE Regular", total: 194037, wa: "081200000003" }))).error, "harga");
});

test("harga yang diubah dari browser ditolak", async () => {
  assert.deepEqual(await post(order({ total: 1037 })), { ok: false, error: "harga", total: 185037 });
  assert.equal((await post(order({ itemsData: [{ id: 2, size: "M", qty: 1 }] }))).error, "produk"); // produk disembunyikan
  for (const qty of [0, -1, 1.5, "1", 100]) assert.equal((await post(order({ itemsData: [{ id: 1, size: "All Size", qty }] }))).error, "produk");
  assert.equal((await post(kirim({ kurir: "Kurir Palsu" }))).error, "kurir");
  assert.equal((await post(kirim({ kurir: "Instant Courier", kota: "Kota Balikpapan" }))).error, "kurir");
  assert.equal((await satu("SELECT COUNT(*) AS n FROM pesanan")).n, 0);
});

test("kirim ulang dengan kunci sama tidak membuat order ganda, juga saat bersamaan", async () => {
  const o = order();
  const r = await Promise.all([post(o), post(o), post(o)]);
  assert.equal(new Set(r.map((x) => x.no)).size, 1);
  assert.equal((await post(o)).no, r[0].no);
  assert.equal((await satu("SELECT COUNT(*) AS n FROM pesanan")).n, 1);
});

test("stok terakhir hanya bisa dibeli sekali; batal mengembalikan stok", async () => {
  await db.prepare("INSERT INTO stok VALUES (1, 'All Size', 1)").run();
  const r = await Promise.all([1, 2, 3, 4].map((i) => post(order({ wa: "08120000001" + i }), { ip: "10.1.0." + i })));
  assert.equal(r.filter((x) => x.ok).length, 1);
  assert.deepEqual(r.find((x) => !x.ok), { ok: false, error: "stok", stok: { "1|All Size": 0 } });
  await db.prepare("UPDATE pesanan SET status = 'Batal'").run();
  const s = await (await mf.dispatchFetch(API + "/?action=stok")).json();
  assert.deepEqual(s, { ok: true, stok: { "1|All Size": 1 } });
});

const isiVoucher = (x = {}) => {
  const v = { kode: "HEMAT", jenis: "Persen", nilai: 10, maks_diskon: 15000, min_belanja: 100000, mulai: null, berakhir: null, kuota: 1, maks_per_wa: 1, aktif: 1, deskripsi: "", ...x };
  return db.prepare(`INSERT INTO voucher (${Object.keys(v)}) VALUES (${Object.keys(v).map(() => "?")})`).bind(...Object.values(v)).run();
};
test("voucher: diskon, syarat, kuota", async () => {
  await isiVoucher();
  await isiVoucher({ kode: "MATI", aktif: 0 });
  await isiVoucher({ kode: "LEWAT", berakhir: Date.now() - 1 });
  await isiVoucher({ kode: "NANTI", mulai: Date.now() + 1e6 });
  const cek = (kode, subtotal = 185000) => post({ action: "voucher", kode, subtotal, wa: "0812" });
  assert.equal((await cek("hemat")).diskon, 15000);
  assert.equal((await cek("HEMAT", 5000)).error, "min_belanja");
  for (const k of ["MATI", "LEWAT", "NANTI", "TIDAKADA", "' OR 1=1"]) assert.equal((await cek(k)).ok, false);
  const beli = (i) => post(order({ voucher: "HEMAT", total: 170037, wa: "08120000002" + i }), { ip: "10.2.0." + i });
  const r = await Promise.all([beli(1), beli(2), beli(3)]);
  assert.equal(r.filter((x) => x.ok).length, 1); // kuota 1
  assert.equal(r.filter((x) => x.error === "voucher").length, 2);
});
test("tebak kode voucher dibatasi per IP, pembeli lain tidak ikut terblokir", async () => {
  await isiVoucher();
  for (let i = 0; i < 20; i++) await post({ action: "voucher", kode: "SALAH" + i, subtotal: 1 });
  assert.equal((await post({ action: "voucher", kode: "HEMAT", subtotal: 185000 })).error, "coba_lagi");
  assert.equal((await post({ action: "voucher", kode: "HEMAT", subtotal: 185000 }, { ip: "10.9.9.9" })).ok, true);
});

test("maksimal 3 order belum dibayar per WhatsApp, format nomor apa pun", async () => {
  for (const wa of ["08123456789", "628123456789", "+62 812-3456-789"]) assert.equal((await post(order({ wa }))).ok, true);
  assert.equal((await post(order())).error, "pending");
});
test("order dibatasi per IP", async () => {
  for (let i = 0; i < 10; i++) assert.equal((await post(order({ wa: "0812000000" + (10 + i) }))).ok, true);
  assert.equal((await post(order({ wa: "081299999999" }))).error, "rate");
});
test("nominal sama ditandai untuk admin", async () => {
  await post(order());
  await post(order({ wa: "081299999999" }));
  assert.match((await satu("SELECT catatan FROM pesanan ORDER BY id DESC")).catatan, /NOMINAL SAMA/);
});

test("asal selain toko ditolak dan tidak mendapat CORS", async () => {
  assert.equal((await post(order(), { origin: "https://jahat.example" })).error, "asal");
  assert.equal((await post(order(), { origin: null })).error, "asal");
  const r = await mf.dispatchFetch(API + "/?action=stok", { headers: { Origin: "https://jahat.example" } });
  assert.equal(r.headers.get("Access-Control-Allow-Origin"), null);
});

const daftar = (x = {}) => post({ action: "daftar", email: "ani@example.com", pass: PASS, nama: "Ani", wa: "081234567890", promo: true, ...x });
test("akun: daftar, verifikasi email, masuk, alamat, keluar", async () => {
  const d = await daftar();
  assert.equal(d.ok, true);
  assert.equal(d.profil.verified, false);
  assert.equal((await daftar()).error, "email_terdaftar");
  assert.equal((await satu("SELECT COUNT(*) AS n FROM sesi WHERE hash = ?", d.sesi)).n, 0); // token asli tidak disimpan
  await jeda(() => email.length === 1);
  const link = email[0].text.match(/https:\S+/)[0];
  assert.match(await (await mf.dispatchFetch(link)).text(), /Email verified/);
  assert.match(await (await mf.dispatchFetch(link)).text(), /Invalid link/); // sekali pakai
  assert.equal((await post({ action: "masuk", email: "ANI@example.com ", pass: PASS })).ok, true);
  const lokasi = { prov: { id: "64", name: "X" }, kota: { id: "1", name: "Y" }, kec: { id: "2", name: "Z" } };
  const a = await post({ action: "simpan_alamat", sesi: d.sesi, alamat: "Jl. Baru 1", kecamatan: "Z", kota: "Y", provinsi: "X", kodePos: "75111", nama: "Ani", wa: "081234567890", lokasi });
  assert.deepEqual([a.profil.alamat, a.profil.lokasi, a.profil.verified], ["Jl. Baru 1", lokasi, true]);
  assert.equal((await post(order({ sesi: d.sesi, email: "orang-lain@example.com" }))).ok, true);
  assert.equal((await satu("SELECT email FROM pesanan")).email, "ani@example.com"); // email dari akun
  assert.equal((await post({ action: "promo", sesi: d.sesi, promo: false })).ok, true);
  assert.equal((await post({ action: "hapus_alamat", sesi: d.sesi })).ok, true);
  const p = (await post({ action: "profil", sesi: d.sesi })).profil;
  assert.deepEqual([p.promo, p.alamat, p.lokasi], [false, "", null]);
  await post({ action: "keluar", sesi: d.sesi });
  assert.equal((await post({ action: "profil", sesi: d.sesi })).error, "sesi");
});
test("akun: salah password 5x mengunci, password benar pun ditolak", async () => {
  await daftar();
  for (let i = 0; i < 4; i++) assert.equal((await post({ action: "masuk", email: "ani@example.com", pass: "b".repeat(64) })).error, "login_salah");
  assert.equal((await post({ action: "masuk", email: "ani@example.com", pass: "b".repeat(64) })).error, "terkunci");
  assert.equal((await post({ action: "masuk", email: "ani@example.com", pass: PASS })).error, "terkunci");
  assert.equal((await post({ action: "masuk", email: "tidak@ada.com", pass: PASS })).error, "login_salah");
});
test("akun: reset password dengan kode email, sesi lama dicabut, kode sekali pakai", async () => {
  const d = await daftar();
  await jeda(() => email.length === 1);
  assert.deepEqual(await post({ action: "lupa", email: "tidak@ada.com" }), { ok: true });
  assert.deepEqual(await post({ action: "lupa", email: "ani@example.com" }), { ok: true });
  await jeda(() => email.length === 2);
  const kode = email[1].text.match(/\b\d{6}\b/)[0];
  const salah = kode === "111111" ? "222222" : "111111";
  assert.equal((await post({ action: "reset", email: "ani@example.com", kode: salah, pass: "c".repeat(64) })).error, "kode_salah");
  const r = await post({ action: "reset", email: "ani@example.com", kode, pass: "c".repeat(64) });
  assert.equal(r.ok, true);
  assert.equal(r.profil.verified, true);
  assert.equal((await post({ action: "profil", sesi: d.sesi })).error, "sesi");
  assert.equal((await post({ action: "reset", email: "ani@example.com", kode, pass: PASS })).error, "kode_salah");
  assert.equal((await post({ action: "masuk", email: "ani@example.com", pass: "c".repeat(64) })).ok, true);
});
test("akun: maksimal 5 perangkat; email gagal tidak menggagalkan pendaftaran", async () => {
  resendGagal = true;
  assert.equal((await daftar()).ok, true);
  for (let i = 0; i < 6; i++) await post({ action: "masuk", email: "ani@example.com", pass: PASS });
  assert.equal((await satu("SELECT COUNT(*) AS n FROM sesi")).n, 5);
});

test("permintaan rusak tidak membuat server error", async () => {
  for (const d of [{}, { action: "constructor" }, { action: "masuk", email: {}, pass: [] }, { action: "pesan", kunci: {} }, order({ itemsData: [null] }), order({ nama: { a: 1 }, wa: null })])
    assert.notEqual((await post(d)).error, "server");
  const r = await mf.dispatchFetch(API + "/", { method: "POST", headers: { Origin: TOKO }, body: "x".repeat(30000) });
  assert.equal(r.status, 400);
});

const adm = async (aksi, data = {}, kuki, origin = API) => {
  const r = await mf.dispatchFetch(`${API}/admin/api/${aksi}`, {
    method: "POST", headers: { Origin: origin, "Content-Type": "application/json", "CF-Connecting-IP": `10.5.0.${ipKe}`, ...(kuki ? { Cookie: kuki } : {}) }, body: JSON.stringify(data),
  });
  return { s: r.status, kuki: (r.headers.get("Set-Cookie") || "").split(";")[0], raw: r.headers.get("Set-Cookie"), ...(await r.json()) };
};
const aktif = async () => {
  await db.prepare("INSERT OR REPLACE INTO pengaturan VALUES ('aktivasi_admin', ?)").bind(sha("kode-rahasia")).run();
  return adm("aktivasi", { kode: "kode-rahasia", pass: PASS });
};
test("admin: semua aksi butuh login, asal lain ditolak, aktivasi sekali pakai", async () => {
  for (const a of ["ringkas", "pesanan", "pesanan_ubah", "pesanan_tambah", "stok", "stok_gerak", "stok_riwayat", "laporan", "produk", "produk_simpan", "produk_hapus", "foto_tambah", "foto_atur", "tes_email", "voucher", "voucher_simpan", "voucher_hapus", "pelanggan", "pengaturan", "pengaturan_simpan", "ganti_password"])
    assert.equal((await adm(a)).s, 401, a);
  const r = await aktif();
  assert.equal(r.ok, true);
  assert.match(r.raw, /^__Host-inyadm=.*HttpOnly; Secure; SameSite=Strict/);
  assert.equal((await adm("aktivasi", { kode: "kode-rahasia", pass: "b".repeat(64) })).s, 401);
  assert.equal((await adm("ringkas", {}, r.kuki)).ok, true);
  assert.equal((await adm("ringkas", {}, r.kuki, "https://lain.kursi.workers.dev")).s, 403);
  assert.equal((await adm("masuk", { pass: PASS })).ok, true);
  await adm("keluar", {}, r.kuki);
  assert.equal((await adm("ringkas", {}, r.kuki)).s, 401);
});
test("admin: tebak password dibatasi", async () => {
  await aktif();
  for (let i = 0; i < 8; i++) assert.equal((await adm("masuk", { pass: "b".repeat(64) })).s, 401);
  assert.equal((await adm("masuk", { pass: PASS })).s, 429);
});
test("admin: ubah status, stok, voucher, pesanan manual, rekap", async () => {
  const { kuki: k } = await aktif();
  await adm("stok_gerak", { produk_id: 1, ukuran: "All Size", jenis: "Barang masuk", jumlah: 2 }, k);
  await post(order());
  const { baris } = await adm("pesanan", { q: "budi" }, k);
  assert.equal(baris.length, 1);
  assert.equal("kunci" in baris[0], false);
  assert.equal((await adm("pesanan", { q: "%" }, k)).baris.length, 0);
  assert.equal((await adm("pesanan_ubah", { id: baris[0].id, status: "Ngawur" }, k)).ok, false);
  assert.equal((await adm("pesanan_ubah", { id: baris[0].id, status: "Lunas", resi: "JNE1", catatan: "" }, k)).ok, true);
  const manual = { nama: "Sari", wa: "081111111111", items: [{ id: 1, size: "All Size", qty: 1 }], subtotal: 150000, ongkir: 0, status: "Selesai", metode: "Tunai" };
  assert.equal((await adm("pesanan_tambah", manual, k)).ok, true);
  assert.equal((await adm("pesanan_tambah", manual, k)).pesan, "Stok tidak cukup.");
  const { total } = await adm("ringkas", {}, k);
  assert.deepEqual([total.dibayar, total.omzet, total.omzet_30], [2, 335037, 335037]);
  // batal -> stok kembali -> terjual lagi -> tidak bisa dihidupkan
  await adm("pesanan_ubah", { id: baris[0].id, status: "Batal", resi: "", catatan: "" }, k);
  assert.equal((await adm("pesanan_tambah", manual, k)).ok, true);
  assert.match((await adm("pesanan_ubah", { id: baris[0].id, status: "Lunas", resi: "", catatan: "" }, k)).pesan, /Stok/);
  const v = { kode: "baru10", jenis: "Persen", nilai: 10, maks_diskon: 0, min_belanja: 0, kuota: 0, maks_per_wa: 0, mulai: "2026-01-01", berakhir: "2099-12-31", aktif: true, deskripsi: "" };
  assert.equal((await adm("voucher_simpan", v, k)).ok, true);
  assert.equal((await post({ action: "voucher", kode: "BARU10", subtotal: 185000 })).diskon, 18500);
  assert.equal((await adm("voucher_simpan", { ...v, nilai: 101 }, k)).ok, false);
  assert.equal((await adm("voucher_hapus", { kode: "BARU10" }, k)).ok, true);
  assert.equal((await adm("ganti_password", { lama: "b".repeat(64), baru: PASS }, k)).ok, false);
  assert.equal((await adm("ganti_password", { lama: PASS, baru: "d".repeat(64) }, k)).ok, true);
});

test("batal otomatis hanya bila diaktifkan, hanya yang belum dibayar", async () => {
  await post(order());
  await post(order({ wa: "081200000099" }));
  await db.prepare("UPDATE pesanan SET waktu = waktu - 90000000").run();
  await db.prepare("UPDATE pesanan SET status = 'Lunas' WHERE wa = '081200000099'").run();
  const w = await mf.getWorker();
  await w.scheduled({ cron: "17 * * * *" });
  assert.equal((await satu("SELECT COUNT(*) AS n FROM pesanan WHERE status = 'Batal'")).n, 0);
  await db.prepare("INSERT OR REPLACE INTO pengaturan VALUES ('batal_otomatis_jam', '24')").run();
  await w.scheduled({ cron: "17 * * * *" });
  const { results } = await db.prepare("SELECT status, catatan FROM pesanan ORDER BY id").all();
  assert.deepEqual(results.map((r) => r.status), ["Batal", "Lunas"]);
  assert.match(results[0].catatan, /belum dibayar > 24 jam/);
});

const katalog = async () => (await mf.dispatchFetch(API + "/?action=katalog")).json();
const PNG = "iVBORw0KGgo" + "A".repeat(200) + "A";
const produkBaru = (x = {}) => ({ nama: "Trail Vest \"BORNEO\"", kategori: "Apparel", harga: 300000, modal: 120000, berat: 1200, ukuran: ["M", "L"], deskripsi: "Baris 1\nBaris 2", tampil: true, urutan: 5, stok_awal: { M: 2 }, ...x });
test("produk: tambah dari panel, tampil di katalog, bisa dibeli dengan harga dan berat dari database", async () => {
  const { kuki: k } = await aktif();
  for (const x of [{ nama: "a" }, { harga: 0 }, { berat: 0 }, { ukuran: [] }, { ukuran: ["a|b"] }, { kategori: "" }, { modal: -1 }]) assert.equal((await adm("produk_simpan", produkBaru(x), k)).ok, false, JSON.stringify(x));
  const { id } = await adm("produk_simpan", produkBaru(), k);
  const { id: kembar } = await adm("produk_simpan", produkBaru({ tampil: false }), k);
  let c = await katalog();
  const p = c.produk.find((x) => x.id === id);
  assert.deepEqual([p.slug, p.price, p.sizes, p.desc], ["trail-vest-borneo", 300000, ["M", "L"], "Baris 1\nBaris 2"]);
  assert.equal(c.produk[0].id, id); // urutan
  assert.equal(c.produk.some((x) => x.id === kembar || x.id === 2), false); // tersembunyi tidak bocor
  assert.equal(JSON.stringify(c.produk).includes("modal"), false); // harga modal tidak bocor
  assert.deepEqual([c.stok[id + "|M"], c.stok[id + "|L"]], [2, 0]);
  // 1200 g + bungkus = 2 kg x 9.000
  const beli = (x) => post(kirim({ kurir: "JNE Regular", itemsData: [{ id, size: "M", qty: 1 }], total: 300000 + 18000 + 37, ...x }));
  assert.equal((await beli()).ok, true);
  assert.equal((await beli({ itemsData: [{ id, size: "L", qty: 1 }] })).error, "stok");
  // ganti harga: order baru ikut harga baru, order lama tetap
  assert.equal((await adm("produk_simpan", produkBaru({ id, harga: 350000 }), k)).ok, true);
  assert.equal((await beli()).error, "harga");
  assert.deepEqual({ ...(await satu("SELECT harga, modal FROM pesanan_item")) }, { harga: 300000, modal: 120000 });
  assert.equal((await adm("produk_hapus", { id }, k)).ok, false); // pernah dipesan
  assert.equal((await adm("produk_hapus", { id: kembar }, k)).ok, true);
  await adm("produk_simpan", produkBaru({ id, tampil: false }), k);
  assert.equal((await beli()).error, "produk");
});
test("foto: hanya gambar asli, disajikan aman, urut, dan terhapus", async () => {
  const { kuki: k } = await aktif();
  const { id } = await adm("produk_simpan", produkBaru(), k);
  for (const data of [null, "abc", btoa("<svg onload=alert(1)>".padEnd(120, " ")), "!".repeat(120)]) assert.equal((await adm("foto_tambah", { produk_id: id, data }, k)).ok, false);
  assert.equal((await adm("foto_tambah", { produk_id: 9999, data: PNG }, k)).ok, false);
  const a = (await adm("foto_tambah", { produk_id: id, data: PNG }, k)).id, b = (await adm("foto_tambah", { produk_id: id, data: PNG }, k)).id;
  assert.equal((await adm("foto_atur", { produk_id: id, ids: [b, a], hover: a }, k)).ok, true);
  const p = (await katalog()).produk.find((x) => x.id === id);
  assert.deepEqual([p.images, p.hover], [[`${API}/foto/${b}`, `${API}/foto/${a}`], `${API}/foto/${a}`]);
  const r = await mf.dispatchFetch(p.images[0]);
  assert.deepEqual([r.status, r.headers.get("Content-Type"), r.headers.get("X-Content-Type-Options")], [200, "image/png", "nosniff"]);
  assert.equal((await r.arrayBuffer()).byteLength, 159);
  await adm("foto_atur", { produk_id: id, ids: [b] }, k);
  assert.equal((await mf.dispatchFetch(`${API}/foto/${a}`)).status, 404);
  assert.equal((await mf.dispatchFetch(`${API}/foto/awal-1-1`)).status, 404);
  const besar = await mf.dispatchFetch(API + "/admin/api/foto_tambah", { method: "POST", headers: { Origin: API }, body: JSON.stringify({ data: "A".repeat(200000) }) });
  assert.equal(besar.status, 400); // tanpa login, unggahan besar tidak dibaca
});
test("stok: barang masuk, rusak, hitung ulang, tanpa batas, dan riwayatnya", async () => {
  const { kuki: k } = await aktif();
  const g = (jenis, jumlah, x) => adm("stok_gerak", { produk_id: 1, ukuran: "All Size", jenis, jumlah, ...x }, k);
  const sisa = async () => (await katalog()).stok["1|All Size"];
  await post(order()); // terjual 1 selagi tidak dilacak
  assert.equal((await g("Barang masuk", 10)).ok, true);
  assert.equal(await sisa(), 10); // yang sudah terjual tidak mengurangi barang yang baru datang
  assert.equal((await g("Rusak/hilang", 11)).ok, false);
  assert.equal((await g("Rusak/hilang", 3, { catatan: "Sobek" })).ok, true);
  assert.equal(await sisa(), 7);
  await Promise.all([g("Barang masuk", 5), g("Barang masuk", 5)]);
  assert.equal(await sisa(), 17);
  await g("Hitung ulang", 0);
  assert.equal(await sisa(), 0);
  for (const j of [0, -1, 1.5, "5"]) assert.equal((await g("Barang masuk", j)).ok, false);
  assert.equal((await g("Ngawur", 1)).ok, false);
  await g("Tanpa batas");
  assert.equal(await sisa(), undefined);
  const { baris } = await adm("stok_riwayat", {}, k);
  assert.deepEqual(baris.map((b) => b.sisa).reverse().slice(0, 2), [10, 7]);
  assert.equal(baris.length, 6);
});
test("pengaturan toko: rekening, ongkir, dan gratis ongkir berlaku di website dan server", async () => {
  const { kuki: k } = await aktif();
  const s = await adm("pengaturan", {}, k);
  const t = s.toko;
  const simpan = (toko, x) => adm("pengaturan_simpan", { batal_otomatis_jam: 0, email_notif: "", toko, ...x }, k);
  for (const x of [{ ...t, bank: { ...t.bank, no: "12" } }, { ...t, gratisMin: -1 }, { ...t, reguler: [{ label: "X", perKg: [1], aktif: true }] }, { ...t, reguler: [{ ...t.reguler[0], label: "Store Pickup" }] }, null])
    assert.equal((await simpan(x)).ok, false);
  assert.equal((await simpan(t, { email_notif: "bukan email" })).ok, false);
  const baru = { ...t, bank: { bank: "Mandiri", no: "123-456-789", nama: "INYATIGA" }, gratisMin: 100000, reguler: [{ ...t.reguler[0], aktif: false }, { label: "SiCepat", perKg: Array(8).fill(7000), aktif: true }] };
  assert.equal((await simpan(baru)).ok, true);
  assert.equal((await katalog()).toko.bank.no, "123456789");
  assert.equal((await post(kirim({ kurir: "JNE Regular", total: 185037 }))).error, "kurir");
  assert.equal((await post(kirim({ kurir: "SiCepat", metode: "Transfer BCA", total: 185037 }))).error, "harga"); // rekening lama ditolak
  assert.equal((await post(kirim({ kurir: "SiCepat", metode: "Transfer Mandiri", total: 185037, email: "budi@example.com" }))).ok, true); // gratis ongkir
  await jeda(() => email.length === 1);
  assert.match(email[0].text, /Mandiri 123456789 a\.n\. INYATIGA/);
});
test("notifikasi order baru ke pemilik; email resi ke pembeli sekali per nomor resi", async () => {
  const { kuki: k } = await aktif();
  assert.equal((await adm("tes_email", {}, k)).ok, false);
  const { toko } = await adm("pengaturan", {}, k);
  await adm("pengaturan_simpan", { batal_otomatis_jam: 0, email_notif: "Toko@Example.com", toko }, k);
  assert.equal((await adm("tes_email", {}, k)).ok, true);
  assert.deepEqual(email.pop().to, ["toko@example.com"]);
  await post(kirim({ kurir: "JNE Regular", total: 194037, email: "budi@example.com" }));
  await jeda(() => email.length === 2);
  assert.match(email.find((e) => e.to[0] === "toko@example.com").text, /Order baru|order baru/);
  email = [];
  const { id } = await satu("SELECT id FROM pesanan");
  const ubah = (status, resi) => adm("pesanan_ubah", { id, status, resi, catatan: "" }, k);
  assert.equal((await ubah("Lunas", "")).email, undefined);
  resendGagal = true;
  assert.equal((await ubah("Dikirim", "JNE123")).email, "gagal");
  resendGagal = false;
  assert.equal((await ubah("Dikirim", "JNE123")).email, "terkirim"); // diulang setelah gagal
  assert.match(email.at(-1).text, /Tracking number: JNE123/);
  assert.equal((await ubah("Dikirim", "JNE123")).email, undefined);
  assert.equal((await ubah("Dikirim", "JNE999")).email, "terkirim");
  assert.equal((await ubah("Selesai", "JNE999")).email, undefined);
});
test("riwayat pesanan: hanya milik sendiri; pesanan tamu hanya setelah email terverifikasi", async () => {
  await post(order({ email: "ani@example.com" })); // tamu memakai email Ani
  await post(order({ email: "lain@example.com", wa: "081277777777" }));
  const d = await daftar();
  await post(order({ sesi: d.sesi, wa: "081288888888" }));
  const milik = async () => (await post({ action: "pesanan_saya", sesi: d.sesi })).pesanan;
  assert.equal((await milik()).length, 1);
  await db.prepare("UPDATE akun SET verified = 1").run();
  const p = await milik();
  assert.equal(p.length, 2);
  assert.deepEqual(Object.keys(p[0]).sort(), ["kurir", "no", "pesanan", "resi", "status", "total", "waktu"]);
  assert.equal((await post({ action: "pesanan_saya", sesi: "palsu" })).error, "sesi");
});
test("laporan: periode, produk terlaris, laba dari modal", async () => {
  const { kuki: k } = await aktif();
  await db.prepare("UPDATE produk SET modal = 80000 WHERE id = 1").run();
  await post(kirim({ kurir: "Instant Courier", total: 185000 + 35000 + 37 }));
  await post(order({ wa: "081299999999" })); // tidak dibayar
  await db.prepare("UPDATE pesanan SET status = 'Lunas' WHERE kurir = 'Instant Courier'").run();
  await adm("pesanan_tambah", { nama: "Sari", wa: "081111111111", items: [{ id: 1, size: "All Size", qty: 2 }], subtotal: 300000, ongkir: 0, status: "Selesai", metode: "Tunai" }, k);
  const kini = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const r = await adm("laporan", { dari: kini, sampai: kini }, k);
  assert.deepEqual([r.total.pesanan, r.total.barang, r.total.omzet, r.total.modal, r.total.tanpa_modal], [2, 3, 520037, 240000, 0]);
  assert.equal(r.total.laba, 520037 - 50000 - 240000);
  assert.deepEqual([r.produk.length, r.produk[0].qty, r.produk[0].penjualan], [1, 3, 485000]);
  assert.equal(r.hari[0].tgl, kini);
  assert.equal((await adm("laporan", { dari: "2020-01-01", sampai: "2020-01-31" }, k)).total.pesanan, 0);
  assert.equal((await adm("laporan", { dari: "ngawur" }, k)).ok, false);
});
