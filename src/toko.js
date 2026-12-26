// Katalog, pengaturan toko, dan stok dari server. Dipakai App.jsx dan SyaratKetentuan.jsx.
import { PRODUCTS, TOKO_AWAL } from "./katalog.js";

export const API_URL = import.meta.env.VITE_API_URL || "https://inyatiga-api.kursi.workers.dev/";
const KUNCI = "inyatiga_katalog";

// Dipakai hanya bila server tidak terjangkau dan browser ini belum pernah memuat katalog
export const KATALOG_AWAL = { produk: PRODUCTS.filter((p) => !p.hidden), toko: TOKO_AWAL, stok: null };

const sah = (k) => !!k && Array.isArray(k.produk) && !!k.toko?.bank && Array.isArray(k.toko.reguler) && !!k.toko.instan;

// Katalog terakhir di browser ini, supaya kunjungan berikutnya langsung tampil. Stok tidak ikut disimpan.
export function katalogTersimpan() {
  try {
    const k = JSON.parse(window.localStorage.getItem(KUNCI));
    return sah(k) ? { ...k, stok: null } : null;
  } catch (_) {
    return null;
  }
}

export async function muatKatalog() {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`${API_URL}?action=katalog`, { signal: ctrl.signal });
    const j = await res.json();
    if (!j?.ok || !sah(j)) return null;
    const { produk, toko, stok } = j;
    try {
      window.localStorage.setItem(KUNCI, JSON.stringify({ produk, toko }));
    } catch (_) {}
    return { produk, toko, stok };
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
