import { PICKUP_OPTION } from "../../src/katalog.js";
import { log, logGalat, rp } from "./util.js";

const WA_TOKO = "0811-5512-003";

// true bila Resend menerima email. Gagal kirim tidak pernah menggagalkan order/akun.
export async function kirimEmail(env, { to, subject, text, kunci }) {
  if (!env.RESEND_API_KEY) {
    log("email dilewati: RESEND_API_KEY belum diisi", { subject });
    return false;
  }
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
        ...(kunci ? { "Idempotency-Key": kunci } : {}),
      },
      body: JSON.stringify({ from: env.EMAIL_DARI, to: [to], subject, text }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) log("email ditolak Resend", { status: r.status, detail: (await r.text()).slice(0, 300) });
    else await r.body?.cancel();
    return r.ok;
  } catch (e) {
    logGalat("email gagal", e);
    return false;
  }
}

export function emailOrder(o, BANK) {
  const ambil = o.kurir === PICKUP_OPTION.label;
  return [
    `Hi ${o.nama},`,
    "",
    "Thank you, we have received your INYATIGA order.",
    "",
    `Order number: ${o.no}`,
    "",
    "Items:",
    o.pesanan,
    "",
    `Subtotal: ${rp(o.subtotal)}`,
    ...(o.diskon > 0 ? [`Voucher ${o.voucher}: -${rp(o.diskon)}`] : []),
    ambil ? "Delivery: Store Pickup (no shipping fee)" : `Shipping (${o.kurir}): ${o.ongkir === 0 ? "FREE" : rp(o.ongkir)}`,
    `Unique payment code: ${rp(o.kode_unik)}`,
    `TOTAL TO PAY: ${rp(o.total)}`,
    "(Please pay this EXACT amount, including the unique code in the last 2 digits, so we can verify your payment.)",
    "",
    ambil
      ? `Our admin will send the pickup address and time via WhatsApp ${WA_TOKO}.`
      : `Ship to: ${o.alamat}, ${o.kecamatan}, ${o.kota}, ${o.provinsi} ${o.kode_pos}`,
    "",
    o.metode === "QRIS"
      ? "Payment: QRIS (scan the code on the order confirmation page)."
      : `Payment: bank transfer to ${BANK.bank} ${BANK.no} a.n. ${BANK.nama}.`,
    `After paying, send your proof of payment + order number to WhatsApp ${WA_TOKO} so we can process your order right away.`,
    "",
    "Cheers,",
    "INYATIGA",
  ].join("\n");
}

// Kabar ke pemilik toko, bahasa Indonesia
export function emailOrderBaru(o, asal) {
  return [
    `Ada order baru ${o.no}`,
    "",
    o.pesanan,
    "",
    `Total: ${rp(o.total)} (${o.metode}, kode unik ${o.kode_unik})`,
    `Pembeli: ${o.nama}, ${o.wa}`,
    `Pengiriman: ${o.kurir}${o.kurir === PICKUP_OPTION.label ? "" : ` ke ${o.kecamatan}, ${o.kota}`}`,
    ...(o.catatan ? ["", `Perhatian: ${o.catatan}`] : []),
    "",
    `Buka panel admin: ${asal}/admin`,
  ].join("\n");
}

export function emailDikirim(o) {
  return [
    `Hi ${o.nama},`,
    "",
    `Good news! Your INYATIGA order ${o.no} is on its way.`,
    "",
    o.pesanan,
    "",
    `Courier: ${o.kurir}`,
    ...(o.resi ? [`Tracking number: ${o.resi}`] : []),
    `Ship to: ${o.alamat}, ${o.kecamatan}, ${o.kota}, ${o.provinsi} ${o.kode_pos}`,
    "",
    `Any questions? WhatsApp us at ${WA_TOKO}.`,
    "",
    "Cheers,",
    "INYATIGA",
  ].join("\n");
}
