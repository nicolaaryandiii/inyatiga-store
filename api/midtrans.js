/* Pembayaran Midtrans Snap, MODE UJI COBA (Sandbox) SAJA.
   Hanya aktif di deployment Preview Vercel yang punya MIDTRANS_SERVER_KEY (kunci Sandbox).
   Di production selalu mati: tidak ada uang sungguhan dan tidak ada pesanan yang dicatat.
   GET            -> { aktif }
   GET ?no=INY-.. -> status transaksi dari Midtrans
   POST           -> buat transaksi, balas { url } halaman bayar Midtrans */
import { randomInt } from "node:crypto";
import { PACKING_GRAM, PICKUP_OPTION, PRODUCTS, getShippingOptions, hitungBiaya } from "../src/katalog.js";

const SNAP = "https://app.sandbox.midtrans.com/snap/v1/transactions";
const STATUS = "https://api.sandbox.midtrans.com/v2";
const aktif = () => process.env.VERCEL_ENV === "preview" && !!process.env.MIDTRANS_SERVER_KEY;
const kepala = () => ({
  Accept: "application/json",
  "Content-Type": "application/json",
  Authorization: "Basic " + Buffer.from(process.env.MIDTRANS_SERVER_KEY.trim() + ":").toString("base64"),
});
const balas = (o, status = 200) => Response.json(o, { status, headers: { "Cache-Control": "no-store" } });
const teks = (v, n) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, n);

export async function GET(req) {
  const no = new URL(req.url).searchParams.get("no");
  if (!no) return balas({ aktif: aktif() });
  if (!aktif()) return balas({ ok: false, error: "mati" }, 404);
  if (!/^INY-\d{8}-\d{6}$/.test(no)) return balas({ ok: false, error: "data" }, 400);
  try {
    const j = await (await fetch(`${STATUS}/${no}/status`, { headers: kepala(), signal: AbortSignal.timeout(10000) })).json();
    if (!j.transaction_status) return balas({ ok: false, error: "midtrans" }, 502);
    return balas({ ok: true, status: j.transaction_status, metode: j.payment_type });
  } catch {
    return balas({ ok: false, error: "midtrans" }, 502);
  }
}

export async function POST(req) {
  if (!aktif()) return balas({ ok: false, error: "mati" }, 404);
  const d = await req.json().catch(() => null);
  if (!d || !Array.isArray(d.itemsData) || !d.itemsData.length || d.itemsData.length > 30) return balas({ ok: false, error: "data" }, 400);

  // Harga dan ongkir dihitung di sini; angka dari browser hanya dibandingkan
  const items = [];
  for (const i of d.itemsData) {
    const p = PRODUCTS.find((x) => x.id === i?.id && !x.hidden);
    if (!p || !p.sizes.includes(i.size) || !Number.isInteger(i.qty) || i.qty < 1 || i.qty > 99) return balas({ ok: false, error: "produk" }, 400);
    items.push({ p, size: i.size, qty: i.qty });
  }
  const berat = items.reduce((s, i) => s + i.p.weight * i.qty, 0) + PACKING_GRAM;
  const kurir =
    d.kurir === PICKUP_OPTION.label
      ? PICKUP_OPTION
      : getShippingOptions({
          prov: teks(d.provinsi, 80),
          kota: teks(d.kota, 80),
          kec: teks(d.kecamatan, 80),
          billableKg: Math.max(1, Math.ceil(berat / 1000)),
        }).find((o) => o.label === d.kurir && o.available);
  if (!kurir) return balas({ ok: false, error: "kurir" }, 400);
  const subtotal = items.reduce((s, i) => s + i.p.price * i.qty, 0);
  const b = hitungBiaya({ subtotal, courier: kurir, kodeUnik: 0 });
  if (b.total !== d.total) return balas({ ok: false, error: "harga" }, 409);

  const tgl = new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10).replace(/-/g, "");
  const no = `INY-${tgl}-${randomInt(100000, 1000000)}`;
  const pembeli = { first_name: teks(d.nama, 100), phone: teks(d.wa, 19), ...(d.email ? { email: teks(d.email, 100) } : {}) };
  const isi = {
    transaction_details: { order_id: no, gross_amount: b.total },
    item_details: [
      ...items.map((i) => ({ id: String(i.p.id), name: i.p.name.slice(0, 50), price: i.p.price, quantity: i.qty })),
      ...(b.ongkir ? [{ id: "ONGKIR", name: `Ongkir ${kurir.label}`.slice(0, 50), price: b.ongkir, quantity: 1 }] : []),
    ],
    customer_details: {
      ...pembeli,
      ...(kurir.pickup
        ? {}
        : { shipping_address: { first_name: pembeli.first_name, phone: pembeli.phone, address: teks(d.alamat, 200), city: teks(d.kota, 80), postal_code: teks(d.kodePos, 10), country_code: "IDN" } }),
    },
    callbacks: { finish: new URL(req.url).origin + "/" },
  };
  try {
    const r = await fetch(SNAP, { method: "POST", headers: kepala(), body: JSON.stringify(isi), signal: AbortSignal.timeout(15000) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.redirect_url) {
      console.error("midtrans", r.status, JSON.stringify(j.error_messages || ""));
      return balas({ ok: false, error: "midtrans" }, 502);
    }
    return balas({ ok: true, no, total: b.total, url: j.redirect_url });
  } catch (e) {
    console.error("midtrans", e?.message);
    return balas({ ok: false, error: "midtrans" }, 502);
  }
}
