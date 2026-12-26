import { batasPenuh, normWa, pakaiBatas, rp } from "./util.js";

export function kodeVoucher(v) {
  const k = String(v ?? "").trim().toUpperCase();
  return /^[A-Z0-9_-]{3,20}$/.test(k) ? k : "";
}

export function hitungDiskon(v, subtotal) {
  let raw = v.jenis === "Persen" ? (subtotal * v.nilai) / 100 : v.nilai;
  if (v.jenis === "Persen" && v.maks_diskon > 0) raw = Math.min(raw, v.maks_diskon);
  return Math.max(0, Math.floor(Math.min(raw, subtotal) / 100) * 100);
}

const tolak = (pesan, error = "voucher") => ({ ok: false, error, pesan });

// {ok:true, kode, diskon, deskripsi} atau {ok:false, error, pesan}
export async function cekVoucher(db, ip, { kode: raw, subtotal, wa }) {
  const kode = kodeVoucher(raw);
  if (!kode) return tolak("Invalid voucher code.");
  // batasi tebak-tebakan kode
  if (await batasPenuh(db, "vgagal:" + ip, 20)) return tolak("Too many attempts. Please try again in a few minutes.", "coba_lagi");
  const w = normWa(wa);
  const v = await db
    .prepare(
      `SELECT v.*,
        (SELECT COUNT(*) FROM pesanan p WHERE p.voucher = v.kode AND p.status <> 'Batal') AS terpakai,
        (SELECT COUNT(*) FROM pesanan p WHERE p.voucher = v.kode AND p.status <> 'Batal' AND p.wa_norm = ?2) AS terpakai_wa
       FROM voucher v WHERE v.kode = ?1`
    )
    .bind(kode, w)
    .first();
  if (!v || !v.aktif) {
    await pakaiBatas(db, "vgagal:" + ip, 20, 600);
    return tolak("Invalid voucher code.");
  }
  const now = Date.now();
  if (v.mulai && v.mulai > now) return tolak("This voucher is not active yet.");
  if (v.berakhir && v.berakhir <= now) return tolak("This voucher has expired.");
  if (subtotal < v.min_belanja) return tolak(`This voucher requires a minimum spend of ${rp(v.min_belanja)}.`, "min_belanja");
  if (v.kuota > 0 && v.terpakai >= v.kuota) return tolak("This voucher has been fully redeemed.");
  if (v.maks_per_wa > 0 && w && v.terpakai_wa >= v.maks_per_wa) return tolak("You have already used this voucher.");
  const diskon = hitungDiskon(v, subtotal);
  if (diskon <= 0) return tolak("This voucher does not apply to your cart.");
  return { ok: true, kode, diskon, deskripsi: v.deskripsi };
}
