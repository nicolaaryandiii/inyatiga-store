import { kirimEmail } from "./email.js";
import { pesananSaya } from "./pesanan.js";
import {
  HEX64, acakAngka, acakHex, batasPenuh, digit, emailBersih, pakaiBatas, samaHash, sha, teks, waSah,
} from "./util.js";

const HARI = 86400e3;
const MENIT = 60e3;
const SESI_HARI = 30;
const MAKS_SESI = 5;
const MAKS_GAGAL = 5;
const KUNCI_MENIT = 15;
const gagal = (error, data) => ({ ok: false, error, ...data });

export async function cariSesi(db, token) {
  if (!HEX64.test(String(token || ""))) return null;
  return db
    .prepare("SELECT a.* FROM sesi s JOIN akun a ON a.id = s.akun_id WHERE s.hash = ? AND s.exp > ?")
    .bind(await sha(token), Date.now())
    .first();
}

function profil(a) {
  let lokasi = null;
  try {
    lokasi = JSON.parse(a.lokasi_json || "null");
  } catch {
    lokasi = null;
  }
  return {
    email: a.email, nama: a.nama, wa: a.wa, alamat: a.alamat, kecamatan: a.kecamatan, kota: a.kota,
    provinsi: a.provinsi, kodePos: a.kode_pos, promo: !!a.promo, lokasi, verified: !!a.verified,
  };
}
const ambil = (db, id) => db.prepare("SELECT * FROM akun WHERE id = ?").bind(id).first();

async function buatSesi(db, id) {
  const token = acakHex();
  const now = Date.now();
  await db.batch([
    db.prepare("INSERT INTO sesi (hash, akun_id, exp) VALUES (?, ?, ?)").bind(await sha(token), id, now + SESI_HARI * HARI),
    // simpan hanya 5 perangkat terakhir
    db
      .prepare("DELETE FROM sesi WHERE akun_id = ?1 AND hash NOT IN (SELECT hash FROM sesi WHERE akun_id = ?1 ORDER BY exp DESC LIMIT ?2)")
      .bind(id, MAKS_SESI),
  ]);
  return { ok: true, sesi: token, profil: profil(await ambil(db, id)) };
}

async function catatGagal(db, id, error) {
  const now = Date.now();
  const t = await db
    .prepare(
      `UPDATE akun SET
         terkunci_sampai = CASE WHEN gagal + 1 >= ?2 THEN ?3 ELSE terkunci_sampai END,
         reset_hash = CASE WHEN gagal + 1 >= ?2 THEN NULL ELSE reset_hash END,
         gagal = CASE WHEN gagal + 1 >= ?2 THEN 0 ELSE gagal + 1 END
       WHERE id = ?1 RETURNING terkunci_sampai`
    )
    .bind(id, MAKS_GAGAL, now + KUNCI_MENIT * MENIT)
    .first("terkunci_sampai");
  return t > now ? gagal("terkunci", { menit: Math.ceil((t - now) / MENIT) }) : gagal(error);
}
const terkunci = (a) =>
  a.terkunci_sampai > Date.now() ? gagal("terkunci", { menit: Math.ceil((a.terkunci_sampai - Date.now()) / MENIT) }) : null;

async function kirimVerifikasi({ env, asal }, id, email) {
  const db = env.DB;
  if (!(await pakaiBatas(db, "verif:" + id, 1, 600))) return false; // baru dikirim < 10 menit lalu
  const token = acakHex();
  await db.prepare("UPDATE akun SET verif_hash = ?, verif_exp = ? WHERE id = ?").bind(await sha(token), Date.now() + 7 * HARI, id).run();
  return kirimEmail(env, {
    to: email,
    subject: "Verify your INYATIGA account email",
    text:
      `Hi,\n\nClick the link below to verify your INYATIGA account email (valid for 7 days):\n${asal}/verifikasi?e=${encodeURIComponent(email)}&t=${token}` +
      "\n\nIf you didn't sign up for INYATIGA, you can ignore this email.\n\nINYATIGA",
  });
}

export async function verifikasi(db, e, t) {
  const email = emailBersih(e);
  if (!email || !HEX64.test(String(t || ""))) return false;
  const r = await db
    .prepare("UPDATE akun SET verified = 1, verif_hash = NULL, verif_exp = 0 WHERE email = ? AND verif_hash = ? AND verif_exp > ? RETURNING id")
    .bind(email, await sha(t), Date.now())
    .first();
  return !!r;
}

async function daftar(d, k) {
  const db = k.env.DB;
  const email = emailBersih(d.email);
  const nama = teks(d.nama, 100);
  if (!email) return gagal("email_tidak_valid");
  if (!HEX64.test(String(d.pass || ""))) return gagal("password_tidak_valid");
  if (nama.length < 2) return gagal("nama_kosong");
  if (!waSah(d.wa)) return gagal("wa_tidak_valid");
  if (!(await pakaiBatas(db, "daftar:" + k.ip, 10, 86400)) || !(await pakaiBatas(db, "daftar:semua", 200, 86400)))
    return gagal("terlalu_banyak");
  const salt = acakHex();
  const now = Date.now();
  const id = await db
    .prepare(
      `INSERT INTO akun (email, nama, wa, promo, daftar_at, login_at, salt, hash) VALUES (?1, ?2, ?3, ?4, ?5, ?5, ?6, ?7)
       ON CONFLICT (email) DO NOTHING RETURNING id`
    )
    .bind(email, nama, digit(d.wa), d.promo ? 1 : 0, now, salt, await sha(salt + d.pass))
    .first("id");
  if (!id) return gagal("email_terdaftar");
  k.ctx.waitUntil(kirimVerifikasi(k, id, email));
  return buatSesi(db, id);
}

async function masuk(d, k) {
  const db = k.env.DB;
  const email = emailBersih(d.email);
  if (!email || !HEX64.test(String(d.pass || ""))) return gagal("login_salah");
  if (await batasPenuh(db, "login:" + k.ip, 30)) return gagal("terkunci", { menit: 10 });
  const a = await db.prepare("SELECT * FROM akun WHERE email = ?").bind(email).first();
  const kunci = a && terkunci(a);
  if (kunci) return kunci;
  const cocok = samaHash(await sha((a ? a.salt : "x".repeat(64)) + d.pass), a ? a.hash : "0".repeat(64));
  if (!a || !cocok) {
    await pakaiBatas(db, "login:" + k.ip, 30, 600);
    return a ? catatGagal(db, a.id, "login_salah") : gagal("login_salah");
  }
  await db.prepare("UPDATE akun SET gagal = 0, terkunci_sampai = 0, login_at = ? WHERE id = ?").bind(Date.now(), a.id).run();
  return buatSesi(db, a.id);
}

// Selalu menjawab ok supaya email terdaftar tidak bisa ditebak; pekerjaan sebenarnya di latar.
async function lupa(d, k) {
  const email = emailBersih(d.email);
  if (email && (await pakaiBatas(k.env.DB, "lupa:" + k.ip, 10, 3600))) k.ctx.waitUntil(kirimKodeReset(k.env, email));
  return { ok: true };
}
async function kirimKodeReset(env, email) {
  const db = env.DB;
  const a = await db.prepare("SELECT id, salt FROM akun WHERE email = ?").bind(email).first();
  if (!a || !(await pakaiBatas(db, "reset:" + a.id, 1, 120))) return;
  const kode = String(100000 + acakAngka(900000));
  await db.prepare("UPDATE akun SET reset_hash = ?, reset_exp = ? WHERE id = ?").bind(await sha(a.salt + kode), Date.now() + 15 * MENIT, a.id).run();
  await kirimEmail(env, {
    to: email,
    subject: "Your INYATIGA password reset code",
    text: `Your INYATIGA password reset code: ${kode}\n\nValid for 15 minutes. If you didn't request this, you can ignore this email.`,
  });
}

async function reset(d, k) {
  const db = k.env.DB;
  const email = emailBersih(d.email);
  if (!email || !HEX64.test(String(d.pass || "")) || !/^\d{6}$/.test(String(d.kode || ""))) return gagal("kode_salah");
  if (await batasPenuh(db, "login:" + k.ip, 30)) return gagal("terkunci", { menit: 10 });
  const a = await db.prepare("SELECT * FROM akun WHERE email = ?").bind(email).first();
  const kunci = a && terkunci(a);
  if (kunci) return kunci;
  if (!a || !a.reset_hash || a.reset_exp < Date.now() || !samaHash(await sha(a.salt + d.kode), a.reset_hash)) {
    await pakaiBatas(db, "login:" + k.ip, 30, 600);
    return a ? catatGagal(db, a.id, "kode_salah") : gagal("kode_salah");
  }
  const salt = acakHex();
  // kode dari email = bukti pemilik email; semua sesi lama dicabut. Syarat reset_hash membuat kode hanya sekali pakai.
  const [r] = await db.batch([
    db
      .prepare("UPDATE akun SET salt = ?, hash = ?, gagal = 0, terkunci_sampai = 0, reset_hash = NULL, reset_exp = 0, verified = 1, login_at = ? WHERE id = ? AND reset_hash = ?")
      .bind(salt, await sha(salt + d.pass), Date.now(), a.id, a.reset_hash),
    db.prepare("DELETE FROM sesi WHERE akun_id = ?").bind(a.id),
  ]);
  return r.meta.changes ? buatSesi(db, a.id) : gagal("kode_salah");
}

function lokasiBersih(l) {
  const satu = (x) => (x && typeof x === "object" ? { id: teks(x.id, 20), name: teks(x.name, 80) } : null);
  const o = l && typeof l === "object" ? { prov: satu(l.prov), kota: satu(l.kota), kec: satu(l.kec) } : {};
  return o.prov && o.kota && o.kec ? JSON.stringify(o) : null;
}

async function simpanAlamat(db, a, d) {
  const alamat = teks(d.alamat, 400);
  const pos = digit(d.kodePos);
  if (alamat.length < 5 || pos.length !== 5) return gagal("alamat_tidak_valid");
  const nama = teks(d.nama, 100);
  await db
    .prepare("UPDATE akun SET alamat = ?, kecamatan = ?, kota = ?, provinsi = ?, kode_pos = ?, lokasi_json = ?, nama = ?, wa = ? WHERE id = ?")
    .bind(
      alamat, teks(d.kecamatan, 80), teks(d.kota, 80), teks(d.provinsi, 80), pos, lokasiBersih(d.lokasi),
      nama.length >= 2 ? nama : a.nama, waSah(d.wa) ? digit(d.wa) : a.wa, a.id
    )
    .run();
  return { ok: true, profil: profil(await ambil(db, a.id)) };
}

export async function aksiAkun(d, k) {
  const db = k.env.DB;
  const terbuka = { daftar, masuk, lupa, reset };
  if (Object.hasOwn(terbuka, d.action)) return terbuka[d.action](d, k);
  // aksi di bawah wajib punya sesi login
  const a = await cariSesi(db, d.sesi);
  if (!a) return gagal("sesi");
  switch (d.action) {
    case "profil":
      return { ok: true, profil: profil(a) };
    case "pesanan_saya":
      return pesananSaya(db, a);
    case "keluar":
      await db.prepare("DELETE FROM sesi WHERE hash = ?").bind(await sha(d.sesi)).run();
      return { ok: true };
    case "simpan_alamat":
      return simpanAlamat(db, a, d);
    case "hapus_alamat":
      await db.prepare("UPDATE akun SET alamat = '', kecamatan = '', kota = '', provinsi = '', kode_pos = '', lokasi_json = NULL WHERE id = ?").bind(a.id).run();
      return { ok: true };
    case "promo":
      await db.prepare("UPDATE akun SET promo = ? WHERE id = ?").bind(d.promo ? 1 : 0, a.id).run();
      return { ok: true };
    case "kirim_verifikasi":
      if (a.verified) return { ok: true, sudah: true };
      return { ok: true, terkirim: await kirimVerifikasi(k, a.id, a.email) };
    default:
      return gagal("aksi");
  }
}
