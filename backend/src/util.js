const enc = new TextEncoder();

export const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
export const sha = async (t) => hex(await crypto.subtle.digest("SHA-256", enc.encode(String(t))));
export const acakHex = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
export const acakAngka = (maks) => crypto.getRandomValues(new Uint32Array(1))[0] % maks;
export const HEX64 = /^[0-9a-f]{64}$/;

// Perbandingan waktu-tetap untuk dua hash hex.
export function samaHash(a, b) {
  const x = enc.encode(String(a));
  const y = enc.encode(String(b));
  if (x.byteLength !== y.byteLength) return false;
  return crypto.subtle.timingSafeEqual(x, y);
}

export const log = (message, data = {}) => console.log(JSON.stringify({ message, ...data }));
export const logGalat = (message, e, data = {}) =>
  console.error(JSON.stringify({ message, error: e instanceof Error ? e.message : String(e), ...data }));

export function json(obj, status = 200, headers = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
      ...headers,
    },
  });
}

// Baca JSON dengan batas ukuran, tanpa memercayai Content-Length.
export async function bacaJson(request, maks = 20000) {
  if (!request.body) return null;
  const r = request.body.getReader();
  const dec = new TextDecoder();
  let n = 0;
  let t = "";
  for (;;) {
    const { done, value } = await r.read();
    if (done) break;
    n += value.byteLength;
    if (n > maks) {
      await r.cancel();
      return null;
    }
    t += dec.decode(value, { stream: true });
  }
  try {
    const d = JSON.parse(t + dec.decode());
    return d && typeof d === "object" && !Array.isArray(d) ? d : null;
  } catch {
    return null;
  }
}

// Teks satu baris: buang karakter kontrol, rapikan, potong.
export const teks = (v, maks) =>
  String(v ?? "")
    .replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, " ")
    .trim()
    .slice(0, maks);
export const digit = (v) => String(v ?? "").replace(/\D/g, "");
export function normWa(v) {
  const d = digit(v);
  return d.startsWith("62") ? "0" + d.slice(2) : d.startsWith("8") ? "0" + d : d;
}
export const waSah = (v) => {
  const n = digit(v).length;
  return n >= 9 && n <= 16;
};
export function emailBersih(v) {
  const e = String(v ?? "").trim().toLowerCase();
  return e.length <= 120 && /^[^\s@,;<>"'=+\-][^\s@,;<>"']{0,63}@[^\s@,;<>"']+\.[a-z]{2,}$/.test(e) ? e : "";
}
export const rp = (x) => "Rp" + Math.round(Number(x) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

// Tanggal di WITA (UTC+8, tanpa DST): "YYYYMMDD"
export const tglWita = (ms = Date.now()) => new Date(ms + 8 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "");

// Alamat IP disimpan sebagai hash pendek; IPv6 dikelompokkan per /64.
export async function kunciIp(request) {
  let ip = request.headers.get("CF-Connecting-IP") || "?";
  if (ip.includes(":")) {
    const [a, b = ""] = ip.split("::");
    const kiri = a ? a.split(":") : [];
    const kanan = b ? b.split(":") : [];
    const nol = ip.includes("::") ? Array(Math.max(0, 8 - kiri.length - kanan.length)).fill("0") : [];
    ip = [...kiri, ...nol, ...kanan].slice(0, 4).join(":");
  }
  return (await sha("ip:" + ip)).slice(0, 20);
}

// Hitung satu percobaan. true = masih dalam batas.
export async function pakaiBatas(db, kunci, maks, detik) {
  const now = Date.now();
  const n = await db
    .prepare(
      `INSERT INTO batas (kunci, n, exp) VALUES (?1, 1, ?2)
       ON CONFLICT (kunci) DO UPDATE SET
         n = CASE WHEN exp <= ?3 THEN 1 ELSE n + 1 END,
         exp = CASE WHEN exp <= ?3 THEN ?2 ELSE exp END
       RETURNING n`
    )
    .bind(kunci, now + detik * 1000, now)
    .first("n");
  return n <= maks;
}
// Cek tanpa menambah hitungan. true = batas sudah tercapai.
export async function batasPenuh(db, kunci, maks) {
  const n = await db.prepare("SELECT n FROM batas WHERE kunci = ? AND exp > ?").bind(kunci, Date.now()).first("n");
  return (n || 0) >= maks;
}
