// Pilihan bahasa toko: Inggris (awal) atau Indonesia. Pilihan pembeli disimpan di browsernya.
// Pakai tr("English", "Indonesia") di dalam komponen/fungsi, jangan di tingkat modul,
// supaya teksnya ikut berganti. Teks yang datang dari server lewat trData().
import { useSyncExternalStore } from "react";

const KUNCI = "inyatiga_bahasa";
const pendengar = new Set();
let bahasa = "en";
try {
  const pilihan = window.localStorage.getItem(KUNCI);
  if (pilihan === "id") bahasa = "id";
  // Link beli dari DM Instagram: tampil Indonesia, kecuali pembeli sudah memilih bahasa sendiri
  else if (!pilihan && window.location.pathname.startsWith("/beli/")) {
    bahasa = "id";
    window.localStorage.setItem(KUNCI, "id");
  }
} catch (_) {}
document.documentElement.lang = bahasa;

export const tr = (en, id) => (bahasa === "id" ? id : en);

export function gantiBahasa(b) {
  if (b === bahasa) return;
  bahasa = b;
  document.documentElement.lang = b;
  try {
    window.localStorage.setItem(KUNCI, b);
  } catch (_) {}
  pendengar.forEach((f) => f());
}

export const useBahasa = () =>
  useSyncExternalStore(
    (f) => {
      pendengar.add(f);
      return () => pendengar.delete(f);
    },
    () => bahasa
  );

// Data dari server/katalog selalu berbahasa Inggris dan dikirim balik apa adanya;
// hanya tampilannya yang diterjemahkan. Yang tidak ada di sini tampil seperti aslinya.
const DATA = {
  All: "Semua",
  Headwear: "Topi",
  Apparel: "Pakaian",
  Accessories: "Aksesori",
  "All Size": "Semua Ukuran",
  "One Size": "Satu Ukuran",
  "Store Pickup": "Ambil di Toko",
  "Instant Courier": "Kurir Instan",
  "Admin will confirm the pickup address": "Admin akan mengonfirmasi alamat pengambilan",
  "Only available within Samarinda City": "Hanya tersedia di Kota Samarinda",
  Today: "Hari ini",
  "Invalid voucher code.": "Kode voucher tidak valid.",
  "This voucher is not active yet.": "Voucher ini belum aktif.",
  "This voucher has expired.": "Voucher ini sudah kedaluwarsa.",
  "This voucher has been fully redeemed.": "Kuota voucher ini sudah habis.",
  "You have already used this voucher.": "Kamu sudah pernah memakai voucher ini.",
  "This voucher does not apply to your cart.": "Voucher ini tidak berlaku untuk isi keranjangmu.",
  "Something went wrong. Please try again.": "Terjadi kesalahan. Silakan coba lagi.",
  "Six-panel crinkle nylon cap. Lightweight, quick-drying, with an adjustable strap. Made for both road and trail running.":
    "Topi six-panel berbahan nilon crinkle. Ringan, cepat kering, dengan tali belakang yang bisa diatur. Dibuat untuk lari di jalan raya maupun trail.",
  "Breathable running tee with a graphic print. Relaxed fit, comfortable for daily wear and long runs.":
    "Kaos lari yang sejuk dengan sablon grafis. Potongan longgar, nyaman untuk harian dan lari jarak jauh.",
  "Running shorts with an inner tight and utility pockets. Lightweight, abrasion-resistant fabric.":
    "Celana lari pendek dengan lapisan dalam ketat dan saku serbaguna. Bahannya ringan dan tahan gesekan.",
  "Heavy canvas tote with an inner pocket. Fits running shoes, a bottle, and daily essentials.":
    "Tas tote kanvas tebal dengan saku dalam. Muat sepatu lari, botol, dan perlengkapan harian.",
  "Raglan long sleeve jersey with back ventilation. Ideal for morning runs and trails.":
    "Jersey raglan lengan panjang dengan ventilasi punggung. Cocok untuk lari pagi dan trail.",
  "Clear waterproof pouch for your phone, keys, and energy gels on the run.":
    "Pouch bening tahan air untuk HP, kunci, dan gel energi saat berlari.",
};
export function trData(s) {
  if (bahasa === "en" || !s) return s;
  if (DATA[s]) return DATA[s];
  return s
    .replace(/^(\d+–\d+) days$/, "$1 hari")
    .replace(/^This voucher requires a minimum spend of (.+)\.$/, "Voucher ini berlaku untuk belanja minimal $1.");
}
