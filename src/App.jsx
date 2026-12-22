import { useState, useMemo, useEffect, useRef } from "react";
import { buildDynamicQris, qrSvg } from "./qris.js";

const rp = (n) => "Rp" + n.toLocaleString("id-ID");
const WA = "628115512003";
const WA_TAMPIL = "0811-5512-003";
const waHref = (teks) =>
  `https://wa.me/${WA}${teks ? `?text=${encodeURIComponent(teks)}` : ""}`;

// Menu Bantuan di footer: tiap topik membuka WhatsApp dengan template pesan.
// Bagian dalam [kurung siku] diisi pembeli sebelum mengirim.
const BANTUAN = [
  {
    id: "produk",
    judul: "Product, size & stock questions",
    info: "Materials, size guide, or availability.",
    teks: [
      "Hi INYATIGA 👋",
      "I have a question about a product.",
      "",
      "Product: [product name]",
      "Size I'm looking for: [S / M / L / XL]",
      "Question: [write your question]",
      "",
      "Thank you!",
    ].join("\n"),
  },
  {
    id: "status",
    judul: "Check order status",
    info: "Processed, packed, or shipped?",
    teks: [
      "Hi INYATIGA 👋",
      "I'd like to check the status of my order.",
      "",
      "Order No.: [#INY-YYYYMMDD-XXX]",
      "Name on order: [full name]",
      "WhatsApp number used for the order: [0812xxxxxxx]",
      "",
      "Please let me know the status. Thank you!",
    ].join("\n"),
  },
  {
    id: "bayar",
    judul: "Payment confirmation",
    info: "Send your proof of payment so we can process your order.",
    teks: [
      "Hi INYATIGA 👋",
      "I have completed my payment.",
      "",
      "Order No.: [#INY-YYYYMMDD-XXX]",
      "Amount paid (including unique code): [Rp...]",
      "Method: [QRIS / BCA transfer]",
      "Sender name: [name on bank account / e-wallet]",
      "",
      "Proof of payment is attached in this chat. Thank you!",
    ].join("\n"),
  },
  {
    id: "ubah",
    judul: "Change address or order",
    info: "Wrong address, change size, or cancel an order.",
    teks: [
      "Hi INYATIGA 👋",
      "I'd like to change my order.",
      "",
      "Order No.: [#INY-YYYYMMDD-XXX]",
      "What to change: [address / size / quantity / cancel order]",
      "Change: [write the details]",
      "",
      "Thank you!",
    ].join("\n"),
  },
  {
    id: "retur",
    judul: "Size exchange, returns & complaints",
    info: "Wrong item, damaged, or wrong size.",
    teks: [
      "Hi INYATIGA 👋",
      "I'd like to request an exchange / file a complaint.",
      "",
      "Order No.: [#INY-YYYYMMDD-XXX]",
      "Product & size: [product name, size]",
      "Issue: [describe the problem]",
      "",
      "Photos / video of the item are attached in this chat. Thank you!",
    ].join("\n"),
  },
  {
    id: "lain",
    judul: "Other questions",
    info: "Collaborations, vouchers, or anything else.",
    teks: [
      "Hi INYATIGA 👋",
      "I'd like to ask:",
      "",
      "[write your question here]",
      "",
      "Thank you!",
    ].join("\n"),
  },
];
const BANK = { bank: "BCA", no: "0273002003", nama: "Nicola Aryandi Putra" };

/* =====================================================================
   WILAYAH INDONESIA (Provinsi -> Kota/Kabupaten -> Kecamatan)
   Data disimpan sendiri di public/wilayah/ (Kepmendagri No 300.2.2-2430
   Tahun 2025, 38 provinsi, 514 kab/kota, 7.285 kecamatan), jadi tidak
   bergantung pada API pihak lain. Jika file gagal dimuat (mis. koneksi
   putus), Provinsi memakai daftar cadangan dan Kota/Kecamatan berubah
   menjadi isian teks supaya checkout tetap jalan.
   ===================================================================== */
const WILAYAH_API = "/wilayah";
const wilayahCache = {};

async function fetchWilayah(path) {
  if (wilayahCache[path]) return wilayahCache[path];
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000); // jangan menggantung selamanya
  try {
    const res = await fetch(`${WILAYAH_API}/${path}.json`, { signal: ctrl.signal });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    wilayahCache[path] = data;
    return data;
  } finally {
    clearTimeout(timer);
  }
}

function useWilayah(path) {
  const [state, setState] = useState({ data: [], loading: false, error: false });
  useEffect(() => {
    if (!path) {
      setState({ data: [], loading: false, error: false });
      return undefined;
    }
    let cancelled = false;
    setState({ data: [], loading: true, error: false });
    fetchWilayah(path)
      .then((data) => {
        if (!cancelled) setState({ data, loading: false, error: false });
      })
      .catch(() => {
        if (!cancelled) setState({ data: [], loading: false, error: true });
      });
    return () => {
      cancelled = true;
    };
  }, [path]);
  return state;
}

// Daftar cadangan 38 provinsi (dipakai hanya jika API wilayah gagal dimuat)
const FALLBACK_PROVINCES = [
  "ACEH", "SUMATERA UTARA", "SUMATERA BARAT", "RIAU", "JAMBI", "SUMATERA SELATAN",
  "BENGKULU", "LAMPUNG", "KEPULAUAN BANGKA BELITUNG", "KEPULAUAN RIAU",
  "DKI JAKARTA", "JAWA BARAT", "JAWA TENGAH", "DI YOGYAKARTA", "JAWA TIMUR", "BANTEN",
  "BALI", "NUSA TENGGARA BARAT", "NUSA TENGGARA TIMUR",
  "KALIMANTAN BARAT", "KALIMANTAN TENGAH", "KALIMANTAN SELATAN", "KALIMANTAN TIMUR", "KALIMANTAN UTARA",
  "SULAWESI UTARA", "SULAWESI TENGAH", "SULAWESI SELATAN", "SULAWESI TENGGARA", "GORONTALO", "SULAWESI BARAT",
  "MALUKU", "MALUKU UTARA",
  "PAPUA", "PAPUA BARAT", "PAPUA SELATAN", "PAPUA TENGAH", "PAPUA PEGUNUNGAN", "PAPUA BARAT DAYA",
].map((name) => ({ id: "", name }));

const optKey = (o) => o.id || o.name;
const toTitle = (s = "") =>
  s
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .replace(/\bDki\b/g, "DKI")
    .replace(/\bDi\b/g, "DI");

/* =====================================================================
   ONGKIR
   Asal pengiriman: Samarinda, Kalimantan Timur.

   PENTING: angka di bawah adalah TARIF ESTIMASI per kg berdasarkan zona
   (bukan tarif resmi real-time). Kalibrasi dengan menu "Cek Tarif" di
   jne.co.id / jet.co.id untuk beberapa kota tujuan, lalu ubah angkanya.
   Tarif resmi real-time butuh API key (RajaOngkir / Biteship), lihat
   fungsi getShippingOptions() sebagai titik penggantinya.
   ===================================================================== */
const ZONE_ETA = [
  "1–2 days", "2–3 days", "3–5 days", "3–5 days",
  "3–6 days", "4–7 days", "4–7 days", "7–14 days",
];
const REGULAR_COURIERS = [
  // tarif per kg untuk zona 1..8
  { id: "JNE", label: "JNE Regular", perKg: [9000, 14000, 24000, 32000, 36000, 42000, 44000, 85000] },
  { id: "J&T", label: "J&T Express", perKg: [9000, 13000, 25000, 33000, 34000, 43000, 45000, 90000] },
];

// Zona 1: sekota Samarinda | 2: Kaltim lainnya | 3: Kalimantan lainnya | 4: Sulawesi
// Zona 5: Jawa | 6: Bali & Nusa Tenggara | 7: Sumatera | 8: Maluku & Papua
function zoneOf(provName = "", kotaName = "") {
  const p = provName.toUpperCase();
  const k = kotaName.toUpperCase();
  if (p.includes("KALIMANTAN TIMUR")) return k.includes("SAMARINDA") ? 1 : 2;
  if (p.includes("KALIMANTAN")) return 3;
  if (p.includes("SULAWESI") || p.includes("GORONTALO")) return 4;
  if (["JAWA", "JAKARTA", "BANTEN", "YOGYAKARTA"].some((x) => p.includes(x))) return 5;
  if (p.includes("BALI") || p.includes("NUSA TENGGARA")) return 6;
  if (p.includes("MALUKU") || p.includes("PAPUA")) return 8;
  return 7; // Sumatera & sisanya
}

// Kurir Instan: hanya area Kota Samarinda, tarif estimasi per kecamatan.
// Sesuaikan dengan titik pickup-mu. Kecamatan yang tidak terdaftar memakai INSTANT_DEFAULT.
const INSTANT_CITIES = ["SAMARINDA"];
const INSTANT_DEFAULT = 30000;
const INSTANT_BY_KECAMATAN = {
  "SAMARINDA ULU": 20000,
  "SAMARINDA ILIR": 20000,
  "SAMARINDA KOTA": 20000,
  "SUNGAI PINANG": 22000,
  "SAMARINDA SEBERANG": 25000,
  "SUNGAI KUNJANG": 28000,
  "SAMARINDA UTARA": 32000,
  SAMBUTAN: 42000,
  "LOA JANAN ILIR": 45000,
  PALARAN: 50000,
};
const INSTANT_SUBSIDY_THRESHOLD = 35000; // subsidi berlaku bila tarif lebih dari ini
const INSTANT_SUBSIDY = 15000; // potongan untuk pembeli

// Berat estimasi per produk (gram) + bungkus. Ubah sesuai timbangan asli.
const WEIGHT_GRAM = { 1: 150, 2: 220, 3: 300, 4: 250, 5: 300, 6: 80 };
const PACKING_GRAM = 100;

// Ambil di Toko: tanpa ongkir, tidak butuh alamat pengiriman.
// Alamat pengambilan dikonfirmasi admin lewat WhatsApp.
const PICKUP_ID = "Pickup";
const PICKUP_LABEL = "Store Pickup";
const PICKUP_OPTION = {
  id: PICKUP_ID,
  label: PICKUP_LABEL,
  est: "Admin will confirm the pickup address",
  base: 0,
  subsidy: 0,
  fee: 0,
  available: true,
  note: "",
  pickup: true,
};

function getShippingOptions({ prov, kota, kec, billableKg }) {
  const zone = zoneOf(prov, kota);
  const regular = REGULAR_COURIERS.map((c) => {
    const base = c.perKg[zone - 1] * billableKg;
    return {
      id: c.id,
      label: c.label,
      est: ZONE_ETA[zone - 1],
      base,
      subsidy: 0,
      fee: base,
      available: true,
      note: "",
    };
  });

  const instantOk = INSTANT_CITIES.some((c) => (kota || "").toUpperCase().includes(c));
  const instantBase = INSTANT_BY_KECAMATAN[(kec || "").toUpperCase().trim()] ?? INSTANT_DEFAULT;
  const subsidy = instantBase > INSTANT_SUBSIDY_THRESHOLD ? INSTANT_SUBSIDY : 0;
  const instant = {
    id: "Instant",
    label: "Instant Courier",
    est: "Today",
    base: instantBase,
    subsidy,
    fee: instantBase - subsidy,
    available: instantOk,
    note: instantOk ? "" : "Only available within Samarinda City",
  };

  return [...regular, instant];
}

const EMPTY_LOC = { prov: null, kota: null, kec: null };

// Tambahkan field `img: "/nama-file.jpg"` jika ingin menampilkan foto produk asli dari folder public/
const PRODUCTS = [
  {
    id: 1,
    name: 'Six-Panel Nylon Crinkle Cap "ROAD & TRAIL"',
    cat: "Headwear",
    price: 185000,
    sizes: ["All Size"],
    desc: "Six-panel crinkle nylon cap. Lightweight, quick-drying, with an adjustable strap. Made for both road and trail running.",
    images: [
      "/produk/rnt-hat-front.png",
      "/produk/rnt-hat-side.png",
      "/produk/rnt-hat-back.png",
      "/produk/rnt-hat-inside.png",
      "/produk/rnt-hat-onfit-1.jpg",
      "/produk/rnt-hat-onfit-2.jpg",
      "/produk/rnt-hat-onfit-3.jpg",
    ],
    hover: "/produk/rnt-hat-onfit-1.jpg", // foto on-fit saat kursor di atas kartu katalog
  },
  {
    id: 2,
    hidden: true, // disembunyikan dulu; hapus baris ini untuk menampilkan lagi
    name: 'Running Tee "LONG WAY HOME"',
    cat: "Apparel",
    price: 165000,
    sizes: ["S", "M", "L", "XL"],
    desc: "Breathable running tee with a graphic print. Relaxed fit, comfortable for daily wear and long runs.",
  },
  {
    id: 3,
    hidden: true, // disembunyikan dulu; hapus baris ini untuk menampilkan lagi
    name: "Trail Shorts 2-in-1",
    cat: "Apparel",
    price: 245000,
    sizes: ["S", "M", "L", "XL"],
    desc: "Running shorts with an inner tight and utility pockets. Lightweight, abrasion-resistant fabric.",
  },
  {
    id: 4,
    hidden: true, // disembunyikan dulu; hapus baris ini untuk menampilkan lagi
    name: "Utility Totebag",
    cat: "Accessories",
    price: 95000,
    sizes: ["One Size"],
    desc: "Heavy canvas tote with an inner pocket. Fits running shoes, a bottle, and daily essentials.",
  },
  {
    id: 5,
    hidden: true, // disembunyikan dulu; hapus baris ini untuk menampilkan lagi
    name: "Raglan Long Sleeve Jersey",
    cat: "Apparel",
    price: 275000,
    sizes: ["S", "M", "L", "XL"],
    desc: "Raglan long sleeve jersey with back ventilation. Ideal for morning runs and trails.",
  },
  {
    id: 6,
    hidden: true, // disembunyikan dulu; hapus baris ini untuk menampilkan lagi
    name: "Ziplock Gear Pouch",
    cat: "Accessories",
    price: 55000,
    sizes: ["One Size"],
    desc: "Clear waterproof pouch for your phone, keys, and energy gels on the run.",
  },
];

// Slug untuk URL halaman produk: /produk/<slug>
const slugify = (t) =>
  t
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
// FOTO PRODUK: taruh file di folder public/produk/, lalu isi `images`, contoh:
//   images: ["/produk/cap-1.png", "/produk/cap-2.png", "/produk/cap-3.png"]
// Foto pertama tampil di katalog; semua foto tampil sebagai slide di halaman produk.
// Disarankan PNG/WebP tanpa latar (transparan), rasio 4:5 atau persegi.
PRODUCTS.forEach((p) => {
  p.slug = p.slug || slugify(p.name);
  p.images = p.images || [];
});

// Produk yang tampil di toko (produk dengan `hidden: true` tidak dijual sementara)
const VISIBLE = PRODUCTS.filter((p) => !p.hidden);
// Menu kategori hanya untuk kategori yang punya produk tampil
const CATS = ["All", ...["Headwear", "Apparel", "Accessories"].filter((c) =>
  VISIBLE.some((p) => p.cat === c)
)];

// Routing sederhana tanpa library: "/" = katalog, "/produk/<slug>" = halaman produk
function parseRoute() {
  const m = window.location.pathname.match(/^\/produk\/([a-z0-9-]+)\/?$/);
  return m ? { page: "produk", slug: m[1] } : { page: "home" };
}

// Palet INYATIGA: putih (latar), hitam (teks), merah bekantan (aksen), kuning (blok/tombol)
const BTN_PRIMARY =
  "bg-[#fce746] text-black border border-black hover:bg-black hover:text-[#fce746]";
const BTN_OUTLINE = "border border-black hover:bg-black hover:text-white";

/* =====================================================================
   REKAP ORDER KE GOOGLE SHEETS (via Google Apps Script Web App)
   Isi ORDER_WEBHOOK_URL dengan URL Web App (berakhiran /exec).
   Selama masih kosong, pengiriman ke Sheets nonaktif dan checkout
   tetap berjalan normal. ORDER_TOKEN harus sama dengan TOKEN di Code.gs.
   ===================================================================== */
const ORDER_WEBHOOK_URL =
  "https://script.google.com/macros/s/AKfycbztIvSvwPnts41FGWzksXVD5LcXICiYISqTpNSctKpjwFEraSgW5DZ6eZHLV0IkZPm7/exec";
const ORDER_TOKEN = "25a3ea1e8215a5be0740fa6f";

function sendOrderToSheet(o) {
  if (!ORDER_WEBHOOK_URL) return;
  const payload = {
    token: ORDER_TOKEN,
    no: o.no,
    nama: o.form.nama,
    wa: o.form.wa,
    alamat: o.form.alamat,
    kecamatan: o.alamatLengkap.kecamatan,
    kota: o.alamatLengkap.kota,
    provinsi: o.alamatLengkap.provinsi,
    kodePos: o.form.kodePos,
    items: o.items.map((i) => `${i.name} (${i.size}) x${i.qty}`).join("\n"),
    itemsData: o.items.map((i) => ({ id: i.id, size: i.size, qty: i.qty })),
    sesi: o.sesi || "",
    email: o.form.email || "",
    jumlahItem: o.items.reduce((s, i) => s + i.qty, 0),
    subtotal: o.subtotal,
    kurir: o.courier,
    ongkirTarif: o.ongkirBase,
    subsidi: o.subsidy,
    kodeUnik: o.kodeUnik || 0,
    voucher: o.voucher || "",
    diskon: o.diskon || 0,
    ongkir: o.ongkir,
    total: o.total,
    metode: o.pay === "qris" ? "QRIS" : `Transfer ${BANK.bank}`,
    beratKg: Math.round((o.beratGram / 1000) * 100) / 100,
  };
  try {
    // text/plain + no-cors = tanpa preflight; kirim dan lupakan (tidak menghalangi checkout)
    fetch(ORDER_WEBHOOK_URL, {
      method: "POST",
      mode: "no-cors",
      keepalive: true,
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
    }).catch(() => {});
  } catch (_) {
    /* abaikan: pesanan tetap bisa dikonfirmasi via WhatsApp */
  }
}

/* =====================================================================
   STOK PRODUK (dari sheet "Stok" di Google Sheets, lewat Web App yang sama)
   Peta stok: { "idProduk|ukuran": sisa }. Jika stok gagal dimuat atau
   produk/ukuran belum diisi di sheet, dianggap tidak dibatasi.
   ===================================================================== */
const STOCK_LOW = 3; // tampilkan "Sisa N" bila sisa <= angka ini
const stockKey = (id, size) => `${id}|${size}`;

async function fetchStock() {
  if (!ORDER_WEBHOOK_URL) return null;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const res = await fetch(`${ORDER_WEBHOOK_URL}?action=stok&t=${Date.now()}`, {
      signal: ctrl.signal,
    });
    const j = await res.json();
    return j && j.ok && j.stok && typeof j.stok === "object" ? j.stok : null;
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/* =====================================================================
   AKUN PELANGGAN (daftar / masuk) — tersimpan di sheet "Akun" lewat Web App yang sama.
   Password TIDAK dikirim polos: browser membuat hash PBKDF2 (150.000 putaran, salt = email)
   dan hanya hash itu yang dikirim; server menyimpannya lagi dalam bentuk hash ber-salt.
   ===================================================================== */
const SESI_KEY = "inyatiga_sesi";
const lsGet = (k) => {
  try {
    return window.localStorage.getItem(k);
  } catch (_) {
    return null;
  }
};
const lsSet = (k, v) => {
  try {
    if (v == null) window.localStorage.removeItem(k);
    else window.localStorage.setItem(k, v);
  } catch (_) {}
};

async function hashPassword(email, pass) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: enc.encode("inyatiga:" + email.trim().toLowerCase()),
      iterations: 150000,
    },
    key,
    256
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function apiAkun(action, data = {}) {
  if (!ORDER_WEBHOOK_URL) return { ok: false, error: "nonaktif" };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(ORDER_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, ...data }),
      signal: ctrl.signal,
    });
    const j = await res.json();
    return j && typeof j === "object" ? j : { ok: false, error: "respons" };
  } catch (_) {
    return { ok: false, error: "jaringan" };
  } finally {
    clearTimeout(timer);
  }
}

function pesanAkun(r) {
  switch (r && r.error) {
    case "email_terdaftar":
      return "This email is already registered. Please sign in.";
    case "login_salah":
      return "Incorrect email or password.";
    case "terkunci":
      return `Too many attempts. Try again in ${r.menit || 15} minutes.`;
    case "kode_salah":
      return "The code is incorrect or has expired.";
    case "terlalu_banyak":
      return "Sign-ups are full right now. Please try again tomorrow.";
    case "email_tidak_valid":
      return "Invalid email format.";
    case "wa_tidak_valid":
      return "Invalid WhatsApp number.";
    case "jaringan":
    case "respons":
      return "Can't reach the server. Check your connection and try again.";
    case "nonaktif":
      return "Accounts are not available yet.";
    default:
      return "Something went wrong. Please try again.";
  }
}

/* =====================================================================
   GRATIS ONGKIR & KODE UNIK PEMBAYARAN
   - Subtotal produk di atas FREE_ONGKIR_MIN => ongkir Rp0 untuk semua provinsi
     (tarif kurir tetap dicatat sebagai subsidi yang ditanggung INYATIGA).
   - Kode unik 1-99 ditambahkan ke total supaya mutasi rekening mudah dicocokkan.
   ===================================================================== */
const FREE_ONGKIR_MIN = 560000;

function acakKodeUnik() {
  try {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return (a[0] % 99) + 1;
  } catch (_) {
    return Math.floor(Math.random() * 99) + 1;
  }
}

// diskon = potongan voucher dari subtotal produk. Gratis ongkir dinilai dari belanja SETELAH diskon.
function hitungBiaya({ subtotal, diskon = 0, courier, kodeUnik }) {
  const net = Math.max(0, subtotal - diskon);
  const free = !!courier && net > FREE_ONGKIR_MIN;
  const ongkir = courier ? (free ? 0 : courier.fee) : 0;
  const subsidy = courier ? (free ? courier.base : courier.subsidy) : 0;
  const kode = subtotal > 0 ? kodeUnik : 0;
  return { free, net, ongkir, subsidy, kode, total: net + ongkir + kode };
}

// Cek voucher ke server (GET, hasilnya dibaca langsung)
async function cekVoucherApi(kode, subtotal, wa) {
  if (!ORDER_WEBHOOK_URL) return { ok: false, pesan: "Vouchers are not available yet." };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const q = new URLSearchParams({
      action: "voucher",
      kode,
      subtotal: String(subtotal),
      wa: wa || "",
      t: String(Date.now()),
    });
    const res = await fetch(`${ORDER_WEBHOOK_URL}?${q}`, { signal: ctrl.signal });
    const j = await res.json();
    return j && typeof j === "object"
      ? j
      : { ok: false, pesan: "The voucher can't be checked right now." };
  } catch (_) {
    return { ok: false, error: "jaringan", pesan: "Can't connect. Please try again." };
  } finally {
    clearTimeout(timer);
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

// Generator nomor order unik format #INY-YYYYMMDD-XXX
const generateOrderNumber = (prefix = "INY") => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  const randomDigits = Math.floor(100 + Math.random() * 900);
  return `#${prefix}-${year}${month}${day}-${randomDigits}`;
};

function Img({ p, big, src }) {
  const ratio = big ? "aspect-square" : "aspect-[4/5]";
  const url = src || p.img || (p.images && p.images[0]);
  if (url) {
    return (
      <div className={`relative w-full ${ratio} overflow-hidden bg-white`}>
        <img
          src={url}
          alt={p.name || "INYATIGA"}
          loading="lazy"
          className="w-full h-full object-contain"
        />
      </div>
    );
  }
  // Placeholder sampai foto produk tersedia
  return (
    <div
      className={`relative w-full ${ratio} flex items-center justify-center bg-neutral-50 overflow-hidden`}
    >
      <img
        src="/logo-bekantan.svg"
        alt=""
        aria-hidden="true"
        className="w-1/2 opacity-[0.08] grayscale"
      />
      {big && (
        <span className="absolute bottom-3 left-3 font-mono text-[10px] tracking-widest text-neutral-400">
          PHOTO COMING SOON
        </span>
      )}
    </div>
  );
}

// Galeri foto halaman produk: geser (swipe) di HP, panah & thumbnail di layar lebar
function Galeri({ p }) {
  const imgs = p.images && p.images.length ? p.images : p.img ? [p.img] : [];
  const [i, setI] = useState(0);
  const ref = useRef(null);
  useEffect(() => {
    setI(0);
    if (ref.current) ref.current.scrollLeft = 0;
  }, [p.id]);
  if (imgs.length === 0) return <Img p={p} big />;
  const ke = (n) => {
    const k = (n + imgs.length) % imgs.length;
    const el = ref.current;
    if (el) el.scrollTo({ left: k * el.clientWidth, behavior: "smooth" });
    setI(k);
  };
  return (
    <div>
      <div className="relative">
        <div
          ref={ref}
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.clientWidth) setI(Math.round(el.scrollLeft / el.clientWidth));
          }}
          className="flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {imgs.map((src, k) => (
            <div key={src + k} className="w-full shrink-0 snap-center">
              <Img p={p} big src={src} />
            </div>
          ))}
        </div>
        {imgs.length > 1 && (
          <>
            <button
              onClick={() => ke(i - 1)}
              aria-label="Previous photo"
              className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 items-center justify-center text-2xl hover:text-[#fb452f]"
            >
              ‹
            </button>
            <button
              onClick={() => ke(i + 1)}
              aria-label="Next photo"
              className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 items-center justify-center text-2xl hover:text-[#fb452f]"
            >
              ›
            </button>
            <div className="absolute bottom-3 right-3 font-mono text-[11px] tracking-widest text-neutral-500">
              {i + 1} / {imgs.length}
            </div>
          </>
        )}
      </div>
      {imgs.length > 1 && (
        <div className="flex gap-2 mt-3 overflow-x-auto">
          {imgs.map((src, k) => (
            <button
              key={src + k}
              onClick={() => ke(k)}
              aria-label={`Photo ${k + 1}`}
              className={`w-16 shrink-0 border ${
                k === i ? "border-black" : "border-transparent opacity-60 hover:opacity-100"
              }`}
            >
              <Img p={p} src={src} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// QRIS asli INYATIGA SHOP (statis: pembeli mengetik nominal sendiri)
// Gambar statis dipakai sebagai cadangan; QR utama dibuat dinamis (nominal sudah terisi).
const QRIS_IMG = "/qris-inyatiga.png";
const QRIS_NAMA = "INYATIGA SHOP";

// QRIS dinamis: nominal order sudah tertanam di QR, pembeli tidak perlu mengetik.
function QrisDinamis({ amount }) {
  const qr = useMemo(() => {
    try {
      const payload = buildDynamicQris(amount);
      return payload ? qrSvg(payload) : null;
    } catch {
      return null;
    }
  }, [amount]);

  if (!qr) {
    return (
      <img
        src={QRIS_IMG}
        alt={`QRIS ${QRIS_NAMA}`}
        className="mx-auto w-full max-w-[320px] h-auto bg-white"
      />
    );
  }

  // Simpan QR sebagai PNG supaya bisa dibayar dari HP yang sama (scan dari galeri).
  const simpan = () => {
    try {
      const scale = 10;
      const c = document.createElement("canvas");
      c.width = c.height = qr.size * scale;
      const g = c.getContext("2d");
      g.fillStyle = "#fff";
      g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = "#000";
      const re = /M(\d+) (\d+)h1v1h-1z/g;
      let m;
      while ((m = re.exec(qr.path))) g.fillRect(+m[1] * scale, +m[2] * scale, scale, scale);
      c.toBlob((b) => {
        if (!b) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(b);
        a.download = `QRIS-INYATIGA-Rp${amount}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      }, "image/png");
    } catch {
      /* abaikan */
    }
  };

  return (
    <div>
      <svg
        viewBox={`0 0 ${qr.size} ${qr.size}`}
        role="img"
        aria-label={`QRIS ${QRIS_NAMA}, amount ${rp(amount)}`}
        className="mx-auto w-full max-w-[320px] h-auto bg-white"
        shapeRendering="crispEdges"
      >
        <rect width={qr.size} height={qr.size} fill="#fff" />
        <path d={qr.path} fill="#000" />
      </svg>
      <button
        type="button"
        onClick={simpan}
        className="inline-block mt-2 text-xs underline underline-offset-4 hover:text-[#d63a25]"
      >
        Save this QR as an image (to pay from the same phone)
      </button>
    </div>
  );
}

function KodeUnikNote({ kode }) {
  if (!kode) return null;
  const dua = String(kode).padStart(2, "0");
  return (
    <div className="mt-3 border border-black bg-[#fce746] p-3 text-left text-xs leading-relaxed text-black">
      <b>UNIQUE CODE REQUIRED.</b> This amount includes the unique code <b>{dua}</b> in the last 2 digits. Pay the <b>EXACT</b> amount shown above (don't round it) so we can verify your payment and process your order quickly.
    </div>
  );
}

// Keterangan stok kecil di bawah ukuran
function StockNote({ sisa, habis }) {
  if (habis)
    return (
      <div className="font-mono text-[11px] tracking-widest text-[#d63a25] mt-3">
        SOLD OUT
      </div>
    );
  if (sisa <= STOCK_LOW)
    return (
      <div className="font-mono text-[11px] tracking-widest text-[#d63a25] mt-3">
        ONLY {sisa} LEFT
      </div>
    );
  return null;
}

function Btn({ className = "", ...p }) {
  return (
    <button
      {...p}
      className={`px-5 py-3 text-sm font-bold tracking-wide transition active:scale-[.98] disabled:opacity-40 ${className}`}
    />
  );
}

const CART_KEY = "inyatiga_cart";
const itemKeranjang = (p, size, qty) => ({
  key: p.id + "-" + size,
  id: p.id,
  name: p.name,
  price: p.price,
  size,
  qty,
  cat: p.cat,
  img: p.img || (p.images && p.images[0]),
  slug: p.slug,
  weight: WEIGHT_GRAM[p.id] ?? 250,
});

function App() {
  const [cat, setCat] = useState("All");
  // Keranjang tersimpan di browser agar tidak hilang saat halaman dimuat ulang
  const [cart, setCart] = useState(() => {
    try {
      const raw = JSON.parse(lsGet(CART_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw
        .map((i) => {
          const p = VISIBLE.find((x) => x.id === i.id);
          if (!p || !p.sizes.includes(i.size)) return null;
          const qty = Math.max(1, Math.min(99, Math.floor(Number(i.qty) || 1)));
          return itemKeranjang(p, i.size, qty);
        })
        .filter(Boolean);
    } catch (_) {
      return [];
    }
  });
  useEffect(() => {
    lsSet(
      CART_KEY,
      cart.length
        ? JSON.stringify(cart.map(({ id, size, qty }) => ({ id, size, qty })))
        : null
    );
  }, [cart]);
  const [cartOpen, setCartOpen] = useState(false);
  const [route, setRoute] = useState(parseRoute);
  useEffect(() => {
    const onPop = () => setRoute(parseRoute());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const produk =
    route.page === "produk" ? VISIBLE.find((p) => p.slug === route.slug) || null : null;
  useEffect(() => {
    document.title = produk
      ? `${produk.name} | INYATIGA`
      : "INYATIGA | Road & Trail Running Gear";
  }, [route.page, route.slug]);
  const go = (path) => {
    if (window.location.pathname !== path) window.history.pushState(null, "", path);
    setRoute(parseRoute());
    window.scrollTo(0, 0);
  };
  const bukaProduk = (p) => {
    setCartOpen(false);
    go(`/produk/${p.slug}`);
  };
  const bukaKategori = (c) => {
    setCat(c);
    go("/");
  };
  const [sizes, setSizes] = useState({});
  const [checkout, setCheckout] = useState(false);
  const [toast, setToast] = useState("");
  const [form, setForm] = useState({
    nama: "",
    wa: "",
    email: "",
    alamat: "",
    kodePos: "",
  });
  // Akun pelanggan
  const [user, setUser] = useState(null);
  const [sesi, setSesi] = useState(() => lsGet(SESI_KEY));
  const [akunOpen, setAkunOpen] = useState(false);
  const [akunMode, setAkunMode] = useState("masuk"); // masuk | daftar | lupa | reset | profil
  const [af, setAf] = useState({
    nama: "",
    email: "",
    wa: "",
    pass: "",
    pass2: "",
    kode: "",
    promo: false,
  });
  const [aerr, setAerr] = useState("");
  const [ainfo, setAinfo] = useState("");
  const [abusy, setAbusy] = useState(false);
  const [saveAddr, setSaveAddr] = useState(true);
  const [kodeUnik, setKodeUnik] = useState(acakKodeUnik);
  const [vInput, setVInput] = useState("");
  const [voucher, setVoucher] = useState(null); // {kode, diskon, deskripsi}
  const [vMsg, setVMsg] = useState("");
  const [vBusy, setVBusy] = useState(false);
  useEffect(() => {
    if (checkout) setKodeUnik(acakKodeUnik()); // kode baru tiap checkout dibuka
    if (!checkout) {
      setVMsg("");
    }
  }, [checkout]);
  const [loc, setLoc] = useState(EMPTY_LOC);
  const [courier, setCourier] = useState("JNE");
  const [pay, setPay] = useState("qris");
  const [errs, setErrs] = useState({});
  const [order, setOrder] = useState(null);
  const [copied, setCopied] = useState(false);
  const [stock, setStock] = useState(null);
  const [checking, setChecking] = useState(false);

  const refreshStock = async () => {
    const s = await fetchStock();
    if (s) setStock(s);
    return s;
  };
  useEffect(() => {
    refreshStock();
    const t = setInterval(refreshStock, 60000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (cartOpen || checkout) refreshStock();
  }, [cartOpen, checkout]);

  // Pulihkan sesi login yang tersimpan di browser
  useEffect(() => {
    if (!sesi) return;
    let batal = false;
    apiAkun("profil", { sesi }).then((r) => {
      if (batal) return;
      if (r.ok && r.profil) {
        setUser(r.profil);
        applyProfile(r.profil);
      } else if (r.error === "sesi") {
        setSesi(null);
        lsSet(SESI_KEY, null);
      }
    });
    return () => {
      batal = true;
    };
  }, []);

  // Sisa stok satu ukuran; Infinity = tidak dibatasi / belum diketahui
  const left = (id, size) => {
    const v = stock ? stock[stockKey(id, size)] : undefined;
    return typeof v === "number" ? v : Infinity;
  };
  const soldOut = (p, size) => left(p.id, size) <= 0;
  const allOut = (p) => p.sizes.every((s) => soldOut(p, s));

  const list = useMemo(
    () => VISIBLE.filter((p) => cat === "All" || p.cat === cat),
    [cat]
  );
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = cart.reduce((s, i) => s + i.qty * i.price, 0);
  const sizeOf = (p) => {
    const pick = sizes[p.id];
    if (pick && !soldOut(p, pick)) return pick;
    return p.sizes.find((s) => !soldOut(p, s)) || pick || p.sizes[0];
  };

  // --- Wilayah (dropdown bertingkat) ---
  const provs = useWilayah("provinces");
  const kotas = useWilayah(loc.prov?.id ? `regencies/${loc.prov.id}` : null);
  const kecs = useWilayah(loc.kota?.id ? `districts/${loc.kota.id}` : null);
  const provManual = provs.error;
  const kotaManual = provManual || kotas.error;
  const kecManual = kotaManual || kecs.error;
  const provList = provManual ? FALLBACK_PROVINCES : provs.data;

  const pick = (list, v) => list.find((o) => optKey(o) === v) || null;
  // Alamat tersimpan dari versi data lama: cocokkan ulang berdasarkan nama
  const samaNama = (a, b) => (a || "").toUpperCase().trim() === (b || "").toUpperCase().trim();
  useEffect(() => {
    if (!loc.prov || !provs.data.length || pick(provs.data, optKey(loc.prov))) return;
    const m = provs.data.find((o) => samaNama(o.name, loc.prov.name));
    if (m) setLoc((l) => ({ ...l, prov: m }));
  }, [provs.data]);
  useEffect(() => {
    if (!loc.kota || !kotas.data.length || pick(kotas.data, optKey(loc.kota))) return;
    const m = kotas.data.find((o) => samaNama(o.name, loc.kota.name));
    setLoc((l) => ({ ...l, kota: m || null, kec: m ? l.kec : null }));
  }, [kotas.data]);
  useEffect(() => {
    if (!loc.kec || !kecs.data.length || pick(kecs.data, optKey(loc.kec))) return;
    const m = kecs.data.find((o) => samaNama(o.name, loc.kec.name));
    setLoc((l) => ({ ...l, kec: m || null }));
  }, [kecs.data]);
  const onProv = (e) =>
    setLoc({ prov: pick(provList, e.target.value), kota: null, kec: null });
  const onKota = (e) =>
    setLoc((l) => ({ ...l, kota: pick(kotas.data, e.target.value), kec: null }));
  const onKec = (e) =>
    setLoc((l) => ({ ...l, kec: pick(kecs.data, e.target.value) }));

  // --- Ongkir dinamis sesuai alamat ---
  const totalWeight =
    cart.reduce((s, i) => s + (i.weight || 250) * i.qty, 0) +
    (cart.length ? PACKING_GRAM : 0);
  const billableKg = Math.max(1, Math.ceil(totalWeight / 1000));
  const addressReady = !!(
    loc.prov &&
    loc.kota?.name?.trim() &&
    loc.kec?.name?.trim()
  );
  const options = useMemo(
    () => [
      ...(addressReady
        ? getShippingOptions({
            prov: loc.prov.name,
            kota: loc.kota.name,
            kec: loc.kec.name,
            billableKg,
          })
        : []),
      PICKUP_OPTION,
    ],
    [addressReady, loc, billableKg]
  );
  // "Ambil di Toko" hanya terpilih bila dipilih sendiri oleh pembeli
  const selectedCourier =
    options.find((o) => o.id === courier && o.available) ||
    (addressReady ? options.find((o) => o.available && !o.pickup) : null) ||
    null;
  const isPickup = !!selectedCourier?.pickup;
  const siapBayar = !!selectedCourier; // alamat lengkap + kurir, atau Ambil di Toko
  const diskon = voucher ? voucher.diskon : 0;
  const biaya = hitungBiaya({ subtotal, diskon, courier: selectedCourier, kodeUnik });
  const ongkir = biaya.ongkir;
  const total = biaya.total;
  const sisaGratis = FREE_ONGKIR_MIN - (subtotal - diskon);

  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(""), 1800);
  };

  const add = (p) => {
    const size = sizeOf(p),
      key = p.id + "-" + size;
    const sisa = left(p.id, size);
    if (sisa <= 0) return flash("Sorry, this item is sold out");
    const inCart = cart.find((i) => i.key === key)?.qty || 0;
    if (inCart + 1 > sisa) return flash(`Only ${sisa} left in stock`);
    setCart((c) =>
      c.find((i) => i.key === key)
        ? c.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i))
        : [...c, itemKeranjang(p, size, 1)]
    );
    flash("Added to cart");
  };

  const chg = (key, d) => {
    if (d > 0) {
      const it = cart.find((i) => i.key === key);
      if (it && it.qty + d > left(it.id, it.size))
        return flash(`Only ${left(it.id, it.size)} left in stock`);
    }
    setCart((c) =>
      c
        .map((i) => (i.key === key ? { ...i, qty: i.qty + d } : i))
        .filter((i) => i.qty > 0)
    );
  };

  const del = (key) => setCart((c) => c.filter((i) => i.key !== key));

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(BANK.no);
    } catch (e) {
      const t = document.createElement("textarea");
      t.value = BANK.no;
      document.body.appendChild(t);
      t.select();
      try {
        document.execCommand("copy");
      } catch (_) {}
      t.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const confirm = async () => {
    if (checking || vBusy || !cart.length) return;
    const e = {};
    if (!form.nama.trim()) e.nama = "Name is required";
    if (!/^(\+?62|0)8\d{7,12}$/.test(form.wa.replace(/[\s-]/g, "")))
      e.wa = "Invalid WhatsApp number (e.g. 0812xxxxxxx)";
    if (!isPickup) {
      if (form.alamat.trim().length < 10)
        e.alamat = "Shipping address is required (street, number, RT/RW)";
      if (!loc.prov) e.prov = "Select a province";
      if (!loc.kota?.name?.trim()) e.kota = "Select a city/regency";
      if (!loc.kec?.name?.trim()) e.kec = "Select a district";
      if (!/^\d{5}$/.test(form.kodePos.trim()))
        e.kodePos = "Postal code must be 5 digits";
    }
    if (form.email.trim() && !EMAIL_RE.test(form.email.trim()))
      e.email = "Invalid email format";
    if (!selectedCourier)
      e.kurir = "Complete your address and choose a courier, or choose Store Pickup";
    setErrs(e);
    if (Object.keys(e).length) return;

    // Cek stok terbaru tepat sebelum order dibuat
    setChecking(true);
    const fresh = await refreshStock();
    setChecking(false);
    if (fresh) {
      const kurang = cart.filter((i) => {
        const v = fresh[stockKey(i.id, i.size)];
        return typeof v === "number" && i.qty > v;
      });
      if (kurang.length) {
        const pesan = kurang
          .map((i) => {
            const v = fresh[stockKey(i.id, i.size)];
            return `${i.name} (${i.size}): ${v <= 0 ? "sold out" : "only " + v}`;
          })
          .join("; ");
        setErrs({ stok: `Stock has changed: ${pesan}. Please update your cart.` });
        return;
      }
    }

    // Cek ulang voucher tepat sebelum order dibuat
    if (voucher) {
      setChecking(true);
      const rv = await cekVoucherApi(voucher.kode, subtotal, form.wa);
      setChecking(false);
      if (rv.ok && rv.diskon !== voucher.diskon) {
        setVoucher({ ...voucher, diskon: rv.diskon });
        setErrs({ voucher: "Your voucher discount has changed. Check the total and confirm again." });
        return;
      }
      if (!rv.ok && rv.error !== "jaringan") {
        setVoucher(null);
        setVMsg(`Voucher ${voucher.kode} removed: ${rv.pesan}`);
        setErrs({ voucher: "This voucher is no longer valid. Check the total and confirm again." });
        return;
      }
    }

    const no = generateOrderNumber("INY");
    const newOrder = {
      no,
      items: cart,
      subtotal,
      ongkir,
      ongkirBase: selectedCourier.base,
      subsidy: biaya.subsidy,
      gratisOngkir: biaya.free,
      voucher: voucher ? voucher.kode : "",
      diskon: voucher ? voucher.diskon : 0,
      kodeUnik: biaya.kode,
      total,
      courier: selectedCourier.label,
      pay,
      pickup: isPickup,
      form: isPickup
        ? {
            ...form,
            alamat: form.alamat.trim() || "STORE PICKUP",
            kodePos: /^\d{5}$/.test(form.kodePos.trim()) ? form.kodePos.trim() : "",
          }
        : form,
      alamatLengkap: {
        provinsi: loc.prov ? toTitle(loc.prov.name) : "-",
        kota: loc.kota?.name ? toTitle(loc.kota.name) : "-",
        kecamatan: loc.kec?.name ? toTitle(loc.kec.name) : "-",
      },
      beratGram: totalWeight,
      sesi: user ? sesi : "",
    };
    setOrder(newOrder);
    sendOrderToSheet(newOrder);
    if (user && saveAddr && !isPickup && addressReady) {
      apiAkun("simpan_alamat", {
        sesi,
        nama: form.nama.trim(),
        wa: form.wa,
        alamat: form.alamat.trim(),
        kecamatan: toTitle(loc.kec.name),
        kota: toTitle(loc.kota.name),
        provinsi: toTitle(loc.prov.name),
        kodePos: form.kodePos.trim(),
        lokasi: { prov: loc.prov, kota: loc.kota, kec: loc.kec },
      }).then((r) => {
        if (r.ok && r.profil) setUser(r.profil);
      });
    }
    setCart([]);
    setVoucher(null);
    setVMsg("");
  };

  const waLink = (o) => {
    const tanggal = new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    const daftarItem = o.items
      .map((i, idx) => {
        const itemTotal = i.price * i.qty;
        return `${idx + 1}. ${i.name} (${i.size})\n   ${i.qty}x @ ${rp(i.price)} = ${rp(itemTotal)}`;
      })
      .join("\n");

    const metodeBayar =
      o.pay === "qris"
        ? `QRIS to ${QRIS_NAMA}`
        : `Bank transfer ${BANK.bank} (${BANK.no} a.n. ${BANK.nama})`;

    const pesan = [
      "Hi *INYATIGA* team, I'd like to confirm my order:",
      "",
      `*Order No.:* ${o.no}`,
      `*Date:* ${tanggal}`,
      "",
      "*RECIPIENT DETAILS*",
      `Name: ${o.form.nama}`,
      `WhatsApp: ${o.form.wa}`,
      ...(o.pickup
        ? [
            "Delivery: *STORE PICKUP*",
            "Please share the pickup address and time.",
          ]
        : [
            `Address: ${o.form.alamat}`,
            `District: ${o.alamatLengkap.kecamatan}`,
            `City/Regency: ${o.alamatLengkap.kota}`,
            `Province: ${o.alamatLengkap.provinsi}`,
            `Postal code: ${o.form.kodePos}`,
          ]),
      "",
      "*ORDER DETAILS*",
      daftarItem,
      "",
      "*PAYMENT SUMMARY*",
      `Product subtotal: ${rp(o.subtotal)}`,
      ...(o.pickup
        ? [`Delivery: ${o.courier} (no shipping fee)`]
        : [
            `Weight (est.): ${(o.beratGram / 1000).toFixed(2)} kg`,
            `Courier (${o.courier}): ${rp(o.ongkirBase)}`,
          ]),
      ...(o.subsidy > 0
        ? [`${o.gratisOngkir ? "FREE SHIPPING" : "Shipping subsidy"}: -${rp(o.subsidy)}`]
        : []),
      `Shipping paid: ${rp(o.ongkir)}`,
      ...(o.diskon > 0 ? [`Voucher ${o.voucher}: -${rp(o.diskon)}`] : []),
      ...(o.kodeUnik > 0 ? [`Unique code: +${rp(o.kodeUnik)}`] : []),
      `*TOTAL TO PAY: ${rp(o.total)}* (includes the unique code; please pay this exact amount)`,
      "",
      `Payment method: ${metodeBayar}`,
      "Status: Awaiting verification (proof of payment attached)",
      "",
      "Thank you!",
    ].join("\n");

    return `https://wa.me/${WA}?text=${encodeURIComponent(pesan)}`;
  };

  // --- Voucher ---
  const pasangVoucher = async () => {
    const kode = vInput.trim().toUpperCase();
    if (!kode) return setVMsg("Enter a voucher code.");
    setVBusy(true);
    setVMsg("");
    const r = await cekVoucherApi(kode, subtotal, form.wa);
    setVBusy(false);
    if (r.ok) {
      setVoucher({ kode: r.kode, diskon: r.diskon, deskripsi: r.deskripsi || "" });
      setVInput("");
    } else {
      setVMsg(r.pesan || "Invalid voucher code.");
    }
  };
  const lepasVoucher = () => {
    setVoucher(null);
    setVMsg("");
  };

  // Belanja berubah (hapus/ubah jumlah): hitung ulang voucher yang terpasang
  useEffect(() => {
    if (!voucher) return undefined;
    if (subtotal === 0) {
      setVoucher(null);
      return undefined;
    }
    let batal = false;
    setVBusy(true);
    cekVoucherApi(voucher.kode, subtotal, form.wa).then((r) => {
      if (batal) return;
      setVBusy(false);
      if (r.ok) setVoucher((v) => (v ? { ...v, diskon: r.diskon } : v));
      else if (r.error !== "jaringan") {
        setVoucher(null);
        setVMsg(`Voucher ${voucher.kode} removed: ${r.pesan}`);
      }
    });
    return () => {
      batal = true;
    };
  }, [subtotal]);

  // --- Akun ---
  const applyProfile = (p, overwrite = false) => {
    if (!p) return;
    setForm((f) => ({
      nama: overwrite || !f.nama ? p.nama || f.nama : f.nama,
      wa: overwrite || !f.wa ? p.wa || f.wa : f.wa,
      email: p.email,
      alamat: overwrite || !f.alamat ? p.alamat || f.alamat : f.alamat,
      kodePos: overwrite || !f.kodePos ? p.kodePos || f.kodePos : f.kodePos,
    }));
    if (p.lokasi && p.lokasi.prov && (overwrite || !loc.prov)) setLoc(p.lokasi);
  };

  const loggedIn = (r) => {
    setSesi(r.sesi);
    lsSet(SESI_KEY, r.sesi);
    setUser(r.profil);
    applyProfile(r.profil);
    setAf({ nama: "", email: "", wa: "", pass: "", pass2: "", kode: "", promo: false });
    setAerr("");
    setAinfo("");
    setAkunMode("profil");
    if (checkout) {
      setAkunOpen(false); // sedang checkout: langsung kembali, data sudah terisi
      flash("Signed in");
    }
  };

  const openAkun = (mode) => {
    setAerr("");
    setAinfo("");
    setAkunMode(user ? "profil" : mode || "masuk");
    setAkunOpen(true);
  };

  const logout = async () => {
    if (sesi) apiAkun("keluar", { sesi });
    setUser(null);
    setSesi(null);
    lsSet(SESI_KEY, null);
    setForm((f) => ({ ...f, email: "" }));
    setAkunOpen(false);
    flash("You've signed out");
  };

  const submitAkun = async () => {
    setAerr("");
    setAinfo("");
    const email = af.email.trim().toLowerCase();
    if (akunMode !== "profil" && !EMAIL_RE.test(email))
      return setAerr("Invalid email format.");
    if (akunMode === "daftar") {
      if (af.nama.trim().length < 2) return setAerr("Name is required.");
      if (!/^(\+?62|0)8\d{7,12}$/.test(af.wa.replace(/[\s-]/g, "")))
        return setAerr("Invalid WhatsApp number (e.g. 0812xxxxxxx).");
    }
    if (akunMode === "daftar" || akunMode === "reset") {
      if (af.pass.length < 8) return setAerr("Password must be at least 8 characters.");
      if (af.pass !== af.pass2) return setAerr("Passwords don't match.");
    }
    if (akunMode === "masuk" && !af.pass) return setAerr("Enter your password.");
    if (akunMode === "reset" && !/^\d{6}$/.test(af.kode.trim()))
      return setAerr("The code has 6 digits.");

    setAbusy(true);
    try {
      if (akunMode === "lupa") {
        const r = await apiAkun("lupa", { email });
        if (r.ok) {
          setAkunMode("reset");
          setAinfo("If the email is registered, a 6-digit code has been sent. Check your spam folder too.");
        } else setAerr(pesanAkun(r));
        return;
      }
      let pass;
      try {
        pass = await hashPassword(email, af.pass);
      } catch (_) {
        return setAerr("Your browser doesn't support secure sign-up. Please try another browser.");
      }
      let r;
      if (akunMode === "daftar")
        r = await apiAkun("daftar", {
          email,
          pass,
          nama: af.nama.trim(),
          wa: af.wa,
          promo: !!af.promo,
        });
      else if (akunMode === "reset")
        r = await apiAkun("reset", { email, pass, kode: af.kode.trim() });
      else r = await apiAkun("masuk", { email, pass });
      if (r.ok) loggedIn(r);
      else setAerr(pesanAkun(r));
    } finally {
      setAbusy(false);
    }
  };

  const kirimVerifikasi = async () => {
    const r = await apiAkun("kirim_verifikasi", { sesi });
    if (r.ok && r.sudah) {
      setUser((u) => ({ ...u, verified: true }));
      flash("Email already verified");
    } else if (r.ok && r.terkirim) flash("Verification link sent to your email");
    else if (r.ok) flash("A link was just sent. Check your inbox/spam, or try again in 10 minutes.");
    else flash(pesanAkun(r));
  };

  const togglePromo = async (v) => {
    setUser((u) => ({ ...u, promo: v }));
    apiAkun("promo", { sesi, promo: v });
  };

  const hapusAlamat = async () => {
    const r = await apiAkun("hapus_alamat", { sesi });
    if (r.ok) {
      setUser((u) => ({ ...u, alamat: "", kecamatan: "", kota: "", provinsi: "", kodePos: "", lokasi: null }));
      flash("Saved address removed");
    } else flash(pesanAkun(r));
  };

  const closeAll = () => {
    setCheckout(false);
    setOrder(null);
  };

  const inp =
    "w-full border border-neutral-300 bg-white px-3 py-3 text-sm focus:outline-none focus:border-black";

  const ikonAkun = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
    </svg>
  );
  const ikonCart = (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M6 7h12l-1 13H7L6 7z" />
      <path d="M9 7a3 3 0 016 0" />
    </svg>
  );
  const navKategori = (cls) =>
    CATS.map((c) => (
      <button
        key={c}
        onClick={() => bukaKategori(c)}
        className={`${cls} uppercase border-b-2 ${
          route.page === "home" && cat === c
            ? "border-[#fb452f] font-bold"
            : "border-transparent hover:border-black"
        }`}
      >
        {c}
      </button>
    ));
  const kartuProduk = (p) => (
    <a
      key={p.id}
      href={`/produk/${p.slug}`}
      onClick={(e) => {
        e.preventDefault();
        bukaProduk(p);
      }}
      className="group block"
    >
      <div className="relative">
        <Img p={p} />
        {p.hover && (
          <img
            src={p.hover}
            alt=""
            aria-hidden="true"
            loading="lazy"
            className="absolute inset-0 w-full h-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          />
        )}
        <span className={`absolute top-3 left-3 font-mono text-[10px] md:text-[11px] tracking-widest text-neutral-400 uppercase transition-opacity ${p.hover ? "group-hover:opacity-0" : ""}`}>
          {p.cat}
        </span>
        {allOut(p) && (
          <span className="absolute bottom-3 left-3 border border-black bg-white px-2 py-1 font-mono text-[10px] md:text-[11px] tracking-widest">
            SOLD OUT
          </span>
        )}
      </div>
      <div className="mt-4 text-[12px] md:text-[13px] font-bold uppercase tracking-wide leading-snug group-hover:underline underline-offset-4">
        {p.name}
      </div>
      <div className="mt-1.5 text-sm">{rp(p.price)}</div>
    </a>
  );

  return (
    <div className="min-h-screen bg-white text-black font-sans">
      <div className="bg-[#fce746] text-black text-[10px] md:text-[11px] font-bold tracking-[0.2em] text-center px-4 py-2 uppercase">
        Free shipping across Indonesia on orders over {rp(FREE_ONGKIR_MIN)}
      </div>
      <header
        className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-neutral-200"
        style={{ paddingTop: "env(safe-area-inset-top,0px)" }}
      >
        <div className="max-w-7xl mx-auto px-4 md:px-8 h-16 md:h-20 flex items-center justify-between gap-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              bukaKategori("All");
            }}
            className="flex items-center gap-3 shrink-0"
            aria-label="INYATIGA, go to home"
          >
            <img src="/logo-bekantan.svg" alt="" className="h-10 md:h-14 w-auto" />
            <img
              src="/logo-wordmark.svg"
              alt="INYATIGA"
              className="h-[22px] md:h-7 w-auto"
            />
          </a>
          <nav className="hidden md:flex items-center gap-8 text-[12px] tracking-[0.18em] uppercase">
            {navKategori("py-1")}
            <a href="#kontak" className="py-1 border-b-2 border-transparent hover:border-black">
              Help
            </a>
          </nav>
          <div className="flex items-center gap-1 md:gap-3 text-[12px] tracking-[0.12em] uppercase">
            <button
              onClick={() => openAkun("masuk")}
              className="flex items-center gap-2 p-2 uppercase hover:text-[#d63a25]"
              aria-label="Account"
            >
              {ikonAkun}
              <span className="hidden lg:inline max-w-[120px] truncate">
                {user ? `Hi, ${(user.nama || "").split(" ")[0]}` : "Sign in"}
              </span>
            </button>
            <button
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-2 p-2 font-bold uppercase hover:text-[#d63a25]"
              aria-label={`Cart, ${count} items`}
            >
              {ikonCart}
              <span>
                <span className="hidden sm:inline">Cart </span>({count})
              </span>
            </button>
          </div>
        </div>
        <nav className="md:hidden flex gap-6 overflow-x-auto px-4 pb-2 text-[11px] tracking-[0.18em] uppercase [scrollbar-width:none]">
          {navKategori("py-1 shrink-0")}
        </nav>
      </header>

      {route.page === "home" && (
        <main id="katalog" className="max-w-7xl mx-auto px-4 md:px-8 pt-8 md:pt-12 pb-20">
          <h1 className="text-[12px] md:text-sm tracking-[0.2em] uppercase mb-8">
            {cat === "All" ? "All Products" : cat}{" "}
            <span className="font-mono text-neutral-400">{list.length}</span>
          </h1>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-8 gap-y-12 md:gap-y-16">
            {list.map(kartuProduk)}
          </div>
        </main>
      )}

      {route.page === "produk" &&
        (produk ? (
          <main className="max-w-7xl mx-auto px-4 md:px-8 pt-6 pb-20">
            <nav className="font-mono text-[10px] md:text-[11px] tracking-widest uppercase text-neutral-500 mb-6">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  bukaKategori("All");
                }}
                className="hover:text-black"
              >
                Home
              </a>
              <span className="mx-2">/</span>
              <button onClick={() => bukaKategori(produk.cat)} className="uppercase hover:text-black">
                {produk.cat}
              </button>
            </nav>
            <div className="grid md:grid-cols-[1.3fr_1fr] gap-8 md:gap-16 items-start">
              <Galeri p={produk} />
              <div className="md:sticky md:top-28">
                <h1 className="text-base md:text-xl font-bold uppercase tracking-wide leading-snug">
                  {produk.name}
                </h1>
                <div className="mt-3 text-lg">{rp(produk.price)}</div>

                <div className="mt-8 flex justify-between items-baseline text-[11px] tracking-[0.18em] uppercase">
                  <span className="font-bold">Size</span>
                  <span className="font-mono text-neutral-500">{sizeOf(produk)}</span>
                </div>
                <div
                  className={`grid gap-2 mt-3 ${
                    produk.sizes.length > 1 ? "grid-cols-4" : "grid-cols-1"
                  }`}
                >
                  {produk.sizes.map((s) => (
                    <button
                      key={s}
                      disabled={soldOut(produk, s)}
                      title={soldOut(produk, s) ? "Sold out" : undefined}
                      onClick={() => setSizes({ ...sizes, [produk.id]: s })}
                      className={`h-11 text-xs tracking-widest uppercase border ${
                        soldOut(produk, s)
                          ? "border-neutral-200 text-neutral-300 line-through cursor-not-allowed"
                          : sizeOf(produk) === s
                          ? "border-black border-2 font-bold"
                          : "border-neutral-300 hover:border-black"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <StockNote sisa={left(produk.id, sizeOf(produk))} habis={allOut(produk)} />
                <Btn
                  onClick={() => add(produk)}
                  disabled={allOut(produk)}
                  className={`w-full mt-6 py-4 uppercase tracking-[0.2em] ${BTN_PRIMARY}`}
                >
                  {allOut(produk) ? "Sold out" : "Add to cart"}
                </Btn>
                {count > 0 && (
                  <button
                    onClick={() => setCartOpen(true)}
                    className={`w-full mt-3 py-3 text-[11px] tracking-[0.2em] uppercase ${BTN_OUTLINE}`}
                  >
                    View cart ({count})
                  </button>
                )}

                <p className="mt-10 pt-6 border-t border-neutral-200 text-sm leading-relaxed text-neutral-800">
                  {produk.desc}
                </p>
                <ul className="mt-6 space-y-2 font-mono text-[10px] md:text-[11px] tracking-widest uppercase text-neutral-500">
                  <li>Free shipping over {rp(FREE_ONGKIR_MIN)}</li>
                  <li>Pay via QRIS or BCA transfer</li>
                  <li>
                    <a href="/syarat-ketentuan#pengembalian" className="underline hover:text-black">
                      7-day returns &amp; exchanges
                    </a>
                  </li>
                </ul>
                <a
                  href={waHref(
                    `Hi INYATIGA 👋\nI have a question about a product.\n\nProduct: ${produk.name}\nSize I'm looking for: [S / M / L / XL]\nQuestion: [write your question]\n\nThank you!`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-6 text-xs underline underline-offset-4 hover:text-[#d63a25]"
                >
                  Ask about size / stock on WhatsApp
                </a>
              </div>
            </div>

            {VISIBLE.length > 1 && (
            <section className="mt-24">
              <h2 className="text-[12px] md:text-sm tracking-[0.2em] uppercase mb-8">
                More products
              </h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-8 gap-y-12">
                {VISIBLE.filter((p) => p.id !== produk.id)
                  .slice(0, 4)
                  .map(kartuProduk)}
              </div>
            </section>
            )}
          </main>
        ) : (
          <main className="max-w-7xl mx-auto px-4 md:px-8 py-24 text-center">
            <div className="font-mono text-[11px] tracking-widest text-neutral-500">404</div>
            <h1 className="mt-2 text-lg font-bold uppercase tracking-wide">Product not found</h1>
            <Btn onClick={() => bukaKategori("All")} className={`mt-6 uppercase tracking-[0.2em] ${BTN_PRIMARY}`}>
              View all products
            </Btn>
          </main>
        ))}

      <footer className="border-t border-neutral-200">
        <section
          id="kontak"
          className="max-w-7xl mx-auto px-4 md:px-8 py-14 grid md:grid-cols-[1fr_1.6fr] gap-10 scroll-mt-28"
        >
          <div>
            <div className="font-mono text-[11px] tracking-widest text-neutral-500 uppercase">
              Help
            </div>
            <h2 className="text-base font-bold uppercase tracking-[0.15em] mt-2">Contact Us</h2>
            <p className="text-sm text-neutral-700 mt-3 max-w-md leading-relaxed">
              Questions about an order or a product? Reach us on WhatsApp. Pick a topic and a message template is filled in for you. Just complete the parts [in brackets] and send.
            </p>
            <p className="text-sm mt-3">
              <b>Opening hours:</b> daily, 08:00–22:00 WITA (GMT+8). Replies may be slower outside these hours.
            </p>
            <a
              href={waHref("Hi INYATIGA 👋")}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat WhatsApp INYATIGA"
              className="inline-flex items-center gap-3 mt-6 bg-[#25D366] text-black font-bold px-5 py-3 text-sm hover:brightness-95 transition"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
              </svg>
              <span>Chat WhatsApp {WA_TAMPIL}</span>
            </a>
            <a
              href="https://www.instagram.com/inyatiga/"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram INYATIGA"
              className="flex items-center gap-2 mt-5 text-sm hover:text-[#d63a25]"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
              </svg>
              <span>@inyatiga</span>
            </a>
          </div>
          <div className="grid sm:grid-cols-2 gap-3 self-start">
            {BANTUAN.map((b) => (
              <div key={b.id} className="border border-neutral-200 p-4 flex flex-col">
                <div className="text-[12px] font-bold uppercase tracking-wide">{b.judul}</div>
                <div className="text-xs text-neutral-500 mt-1">{b.info}</div>
                <details className="mt-3 text-xs text-neutral-600">
                  <summary className="cursor-pointer underline">Preview message</summary>
                  <pre className="whitespace-pre-wrap font-sans mt-2 p-2 bg-neutral-50 leading-relaxed">
                    {b.teks}
                  </pre>
                </details>
                <a
                  href={waHref(b.teks)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 self-start text-[11px] font-bold tracking-[0.15em] uppercase underline underline-offset-4 hover:text-[#d63a25]"
                >
                  Send on WhatsApp →
                </a>
              </div>
            ))}
          </div>
        </section>
        <div className="bg-[#fce746] text-black">
          <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <img src="/logo-bekantan.svg" alt="" className="h-10 w-auto" />
              <img src="/logo-wordmark.svg" alt="INYATIGA" className="h-[22px] w-auto" />
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <a href="/syarat-ketentuan" className="underline underline-offset-4">
                Terms &amp; Conditions
              </a>
              <a href="/syarat-ketentuan#privasi" className="underline underline-offset-4">
                Privacy Policy
              </a>
              <a href="/syarat-ketentuan#pengembalian" className="underline underline-offset-4">
                Returns &amp; Exchanges
              </a>
            </div>
            <div>© 2026 INYATIGA. Crafted gear for outdoor lives.</div>
          </div>
        </div>
      </footer>

      {/* Cart drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50"
          onClick={() => setCartOpen(false)}
        />
      )}
      <aside
        className={`fixed top-0 right-0 z-50 h-full w-full max-w-md bg-white flex flex-col transition-transform duration-300 ${
          cartOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-neutral-300">
          <h3 className="text-[12px] font-bold tracking-[0.2em] uppercase">Cart ({count})</h3>
          <button
            onClick={() => setCartOpen(false)}
            className="text-2xl leading-none"
            aria-label="Close"
          >
            ×
          </button>
        </div>
        <div className="flex-1 overflow-auto p-4 space-y-4">
          {cart.length === 0 && (
            <p className="text-sm text-neutral-500 text-center mt-16">
              Your cart is empty.
            </p>
          )}
          {cart.map((i) => (
            <div key={i.key} className="flex gap-3">
              <div className="w-20 shrink-0">
                <Img
                  p={{ name: i.name, cat: i.cat, img: i.img }}
                />
              </div>
              <div className="flex-1 min-w-0">
                <button
                  onClick={() => {
                    const p = PRODUCTS.find((x) => x.id === i.id);
                    if (p) bukaProduk(p);
                  }}
                  className="text-left text-[12px] font-bold uppercase tracking-wide leading-snug hover:underline"
                >
                  {i.name}
                </button>
                <div className="text-xs text-neutral-500 mt-0.5">
                  Size: {i.size}
                </div>
                <div className="text-sm mt-1">{rp(i.price)}</div>
                {i.qty > left(i.id, i.size) && (
                  <div className="text-xs text-red-700 font-bold mt-1">
                    {left(i.id, i.size) <= 0
                      ? "Sold out. Remove from cart"
                      : `Only ${left(i.id, i.size)} left. Reduce the quantity.`}
                  </div>
                )}
                <div className="flex items-center justify-between mt-2">
                  <div className="flex items-center border border-neutral-400">
                    <button
                      onClick={() => chg(i.key, -1)}
                      className="w-8 h-8 font-bold"
                    >
                      −
                    </button>
                    <span className="w-8 text-center text-sm">{i.qty}</span>
                    <button
                      onClick={() => chg(i.key, 1)}
                      disabled={i.qty >= left(i.id, i.size)}
                      className="w-8 h-8 font-bold disabled:opacity-30"
                    >
                      +
                    </button>
                  </div>
                  <button
                    onClick={() => del(i.key)}
                    className="text-xs underline text-neutral-600"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        <div
          className="p-4 border-t border-neutral-300"
          style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom,0px))" }}
        >
          {subtotal > 0 && (
            <div
              className={`text-xs font-bold mb-3 p-2 ${
                subtotal > FREE_ONGKIR_MIN
                  ? "bg-[#fce746] text-black border border-black"
                  : "bg-neutral-100 text-neutral-700"
              }`}
            >
              {subtotal > FREE_ONGKIR_MIN
                ? "Free shipping across Indonesia!"
                : `Free shipping across Indonesia on orders over ${rp(FREE_ONGKIR_MIN)}. Add over ${rp(sisaGratis)} more to qualify.`}
            </div>
          )}
          <div className="flex justify-between font-bold mb-3">
            <span>Subtotal</span>
            <span>{rp(subtotal)}</span>
          </div>
          <Btn
            disabled={!cart.length}
            onClick={() => {
              setCartOpen(false);
              setCheckout(true);
            }}
            className={`w-full ${BTN_PRIMARY}`}
          >
            CHECKOUT
          </Btn>
        </div>
      </aside>

      {/* Akun pelanggan */}
      {akunOpen && (
        <div
          className="fixed inset-0 z-[70] bg-black/60 overflow-auto p-4"
          onClick={() => setAkunOpen(false)}
        >
          <div
            className="bg-white max-w-3xl mx-auto mt-6 md:mt-16 p-5 md:p-8 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setAkunOpen(false)}
              className="absolute top-3 right-4 text-2xl leading-none"
              aria-label="Close"
            >
              ×
            </button>

            {akunMode === "profil" && user ? (
              <div>
                <div className="text-xs tracking-[0.3em] text-neutral-500">MY ACCOUNT</div>
                <h2 className="text-2xl font-black mt-1">{user.nama}</h2>
                <div className="text-sm text-neutral-600 mt-1">
                  {user.email}{" "}
                  {user.verified ? (
                    <span className="text-[#d63a25] font-bold">· verified</span>
                  ) : (
                    <span className="text-[#8a5a00] font-bold">· not verified</span>
                  )}
                </div>
                {!user.verified && (
                  <div className="mt-2 text-xs border border-black bg-[#fce746] p-2">
                    Check your inbox (or spam folder) for the verification link.{" "}
                    <button onClick={kirimVerifikasi} className="underline font-bold">
                      Resend link
                    </button>
                  </div>
                )}
                <div className="text-sm text-neutral-600">{user.wa}</div>

                <h3 className="text-xs font-bold tracking-widest mt-6 mb-2">
                  SAVED SHIPPING ADDRESS
                </h3>
                {user.alamat ? (
                  <div className="border border-neutral-300 bg-white p-3 text-sm leading-relaxed">
                    {user.alamat}, {user.kecamatan}, {user.kota}, {user.provinsi}{" "}
                    {user.kodePos}
                    <div className="mt-2">
                      <button onClick={hapusAlamat} className="text-xs underline text-neutral-600">
                        Remove saved address
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-neutral-500 border border-dashed border-neutral-400 p-3">
                    No saved address yet. Your address will be saved at checkout (tick "Save this address to my account").
                  </p>
                )}

                <label className="flex items-start gap-2 mt-5 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={!!user.promo}
                    onChange={(e) => togglePromo(e.target.checked)}
                  />
                  <span>
                    Send me INYATIGA promos &amp; new product news by email/WhatsApp
                  </span>
                </label>

                <div className="flex gap-3 mt-6">
                  <Btn
                    onClick={() => setAkunOpen(false)}
                    className={`${BTN_PRIMARY}`}
                  >
                    CONTINUE SHOPPING
                  </Btn>
                  <Btn onClick={logout} className="border border-black">
                    SIGN OUT
                  </Btn>
                </div>
              </div>
            ) : akunMode === "masuk" ? (
              <div className="grid md:grid-cols-2 gap-8">
                <div>
                  <h2 className="text-xl font-black tracking-tight">RETURNING CUSTOMERS</h2>
                  <p className="text-sm text-neutral-600 mt-1">
                    Sign in to check out faster with your saved address.
                  </p>
                  <div className="space-y-3 mt-4">
                    <input
                      className={inp}
                      type="email"
                      autoComplete="email"
                      placeholder="Email"
                      value={af.email}
                      onChange={(e) => setAf({ ...af, email: e.target.value })}
                    />
                    <input
                      className={inp}
                      type="password"
                      autoComplete="current-password"
                      placeholder="Password"
                      value={af.pass}
                      onChange={(e) => setAf({ ...af, pass: e.target.value })}
                      onKeyDown={(e) => e.key === "Enter" && submitAkun()}
                    />
                  </div>
                  {aerr && <p className="text-sm text-red-700 mt-3">{aerr}</p>}
                  <Btn
                    onClick={submitAkun}
                    disabled={abusy}
                    className={`w-full mt-4 ${BTN_PRIMARY}`}
                  >
                    {abusy ? "PROCESSING…" : "SIGN IN"}
                  </Btn>
                  <button
                    onClick={() => {
                      setAerr("");
                      setAkunMode("lupa");
                    }}
                    className="text-sm underline mt-3"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="md:border-l md:border-neutral-300 md:pl-8">
                  <h2 className="text-xl font-black tracking-tight">NEW CUSTOMERS</h2>
                  <p className="text-sm text-neutral-700 mt-1">
                    Sign up to save your shipping details for a quick checkout in the future.
                  </p>
                  <p className="text-sm text-neutral-500 mt-2">
                    Sign up free with your email. Your shipping address is saved, so next time checkout is just a click.
                  </p>
                  <Btn
                    onClick={() => {
                      setAerr("");
                      setAkunMode("daftar");
                    }}
                    className="w-full mt-4 border border-black"
                  >
                    CREATE ACCOUNT
                  </Btn>
                </div>
              </div>
            ) : akunMode === "daftar" ? (
              <div className="max-w-md">
                <h2 className="text-xl font-black tracking-tight">NEW CUSTOMERS</h2>
                <p className="text-sm text-neutral-600 mt-1">
                  Sign up to save your shipping details for a quick checkout in the future.
                </p>
                <div className="space-y-3 mt-4">
                  <input
                    className={inp}
                    autoComplete="name"
                    placeholder="Full name"
                    value={af.nama}
                    onChange={(e) => setAf({ ...af, nama: e.target.value })}
                  />
                  <input
                    className={inp}
                    type="email"
                    autoComplete="email"
                    placeholder="Email"
                    value={af.email}
                    onChange={(e) => setAf({ ...af, email: e.target.value })}
                  />
                  <input
                    className={inp}
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="WhatsApp number"
                    value={af.wa}
                    onChange={(e) => setAf({ ...af, wa: e.target.value })}
                  />
                  <input
                    className={inp}
                    type="password"
                    autoComplete="new-password"
                    placeholder="Password (min. 8 characters)"
                    value={af.pass}
                    onChange={(e) => setAf({ ...af, pass: e.target.value })}
                  />
                  <input
                    className={inp}
                    type="password"
                    autoComplete="new-password"
                    placeholder="Repeat password"
                    value={af.pass2}
                    onChange={(e) => setAf({ ...af, pass2: e.target.value })}
                    onKeyDown={(e) => e.key === "Enter" && submitAkun()}
                  />
                </div>
                <label className="flex items-start gap-2 mt-4 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={af.promo}
                    onChange={(e) => setAf({ ...af, promo: e.target.checked })}
                  />
                  <span>
                    (Optional) I'd like to receive INYATIGA promos &amp; new product news by email/WhatsApp. Unsubscribe anytime.
                  </span>
                </label>
                <p className="text-xs text-neutral-500 mt-3">
                  By signing up, you agree to the{" "}
                  <a
                    href="/syarat-ketentuan"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-bold"
                  >
                    Terms &amp; Conditions
                  </a>{" "}
                  and the{" "}
                  <a
                    href="/syarat-ketentuan#privasi"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-bold"
                  >
                    Privacy Policy
                  </a>{" "}
                  of INYATIGA. Your password is stored hashed, so we can't read it.
                </p>
                {aerr && <p className="text-sm text-red-700 mt-3">{aerr}</p>}
                <Btn
                  onClick={submitAkun}
                  disabled={abusy}
                  className={`w-full mt-4 ${BTN_PRIMARY}`}
                >
                  {abusy ? "PROCESSING…" : "SIGN UP"}
                </Btn>
                <button
                  onClick={() => {
                    setAerr("");
                    setAkunMode("masuk");
                  }}
                  className="text-sm underline mt-3"
                >
                  Already have an account? Sign in
                </button>
              </div>
            ) : (
              <div className="max-w-md">
                <h2 className="text-xl font-black tracking-tight">
                  {akunMode === "lupa" ? "FORGOT PASSWORD" : "SET A NEW PASSWORD"}
                </h2>
                <p className="text-sm text-neutral-600 mt-1">
                  {akunMode === "lupa"
                    ? "Enter your account email and we'll send you a 6-digit code."
                    : "Enter the code from your email and your new password."}
                </p>
                {ainfo && <p className="text-sm text-[#d63a25] font-bold mt-3">{ainfo}</p>}
                <div className="space-y-3 mt-4">
                  <input
                    className={inp}
                    type="email"
                    autoComplete="email"
                    placeholder="Email"
                    value={af.email}
                    onChange={(e) => setAf({ ...af, email: e.target.value })}
                  />
                  {akunMode === "reset" && (
                    <>
                      <input
                        className={inp}
                        inputMode="numeric"
                        maxLength={6}
                        placeholder="6-digit code"
                        value={af.kode}
                        onChange={(e) =>
                          setAf({ ...af, kode: e.target.value.replace(/\D/g, "").slice(0, 6) })
                        }
                      />
                      <input
                        className={inp}
                        type="password"
                        autoComplete="new-password"
                        placeholder="New password (min. 8 characters)"
                        value={af.pass}
                        onChange={(e) => setAf({ ...af, pass: e.target.value })}
                      />
                      <input
                        className={inp}
                        type="password"
                        autoComplete="new-password"
                        placeholder="Repeat new password"
                        value={af.pass2}
                        onChange={(e) => setAf({ ...af, pass2: e.target.value })}
                      />
                    </>
                  )}
                </div>
                {aerr && <p className="text-sm text-red-700 mt-3">{aerr}</p>}
                <Btn
                  onClick={submitAkun}
                  disabled={abusy}
                  className={`w-full mt-4 ${BTN_PRIMARY}`}
                >
                  {abusy ? "PROCESSING…" : akunMode === "lupa" ? "SEND CODE" : "SAVE PASSWORD"}
                </Btn>
                <button
                  onClick={() => {
                    setAerr("");
                    setAinfo("");
                    setAkunMode("masuk");
                  }}
                  className="text-sm underline mt-3"
                >
                  Back to sign in
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Checkout */}
      {checkout && (
        <div className="fixed inset-0 z-[60] bg-white overflow-auto">
          <div className="max-w-2xl mx-auto px-4 py-6">
            {!order ? (
              <>
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-black tracking-tight">
                    Checkout
                  </h2>
                  <button onClick={closeAll} className="text-sm underline">
                    Back
                  </button>
                </div>
                {user ? (
                  <div className="mb-5 border border-neutral-300 bg-white p-3 text-sm flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Signed in as <b>{user.email}</b>
                    </span>
                    {user.alamat && (
                      <button
                        onClick={() => applyProfile(user, true)}
                        className="underline font-bold"
                      >
                        Use saved address
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="mb-5 border border-dashed border-neutral-400 p-3 text-sm">
                    <b>Have an account?</b>{" "}
                    <button onClick={() => openAkun("masuk")} className="underline">
                      Sign in
                    </button>{" "}
                    to fill in your details automatically. <b>New customer?</b>{" "}
                    <button onClick={() => openAkun("daftar")} className="underline">
                      Sign up
                    </button>{" "}
                    to save your address for next time.
                  </div>
                )}
                <h3 className="text-xs font-bold tracking-widest mb-3">
                  YOUR ORDER ({count})
                </h3>
                <div className="border border-neutral-300 bg-white divide-y divide-neutral-200">
                  {cart.length === 0 && (
                    <div className="p-4 text-sm text-neutral-500 text-center">
                      Your cart is empty.{" "}
                      <button onClick={closeAll} className="underline font-bold">
                        Continue shopping
                      </button>
                    </div>
                  )}
                  {cart.map((i) => (
                    <div key={i.key} className="flex gap-3 p-3">
                      <div className="w-16 shrink-0">
                        <Img
                          p={{ name: i.name, cat: i.cat, img: i.img }}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold leading-snug">{i.name}</div>
                        <div className="text-xs text-neutral-500 mt-0.5">
                          Size: {i.size} · {rp(i.price)}
                        </div>
                        {i.qty > left(i.id, i.size) && (
                          <div className="text-xs text-red-700 font-bold mt-1">
                            {left(i.id, i.size) <= 0
                              ? "Sold out. Remove it from your order."
                              : `Only ${left(i.id, i.size)} left. Reduce the quantity.`}
                          </div>
                        )}
                        <div className="flex items-center justify-between mt-2">
                          <div className="flex items-center border border-neutral-400">
                            <button
                              onClick={() => chg(i.key, -1)}
                              className="w-8 h-8 font-bold"
                              aria-label="Decrease"
                            >
                              −
                            </button>
                            <span className="w-8 text-center text-sm">{i.qty}</span>
                            <button
                              onClick={() => chg(i.key, 1)}
                              disabled={i.qty >= left(i.id, i.size)}
                              className="w-8 h-8 font-bold disabled:opacity-30"
                              aria-label="Increase"
                            >
                              +
                            </button>
                          </div>
                          <button
                            onClick={() => del(i.key)}
                            className="text-xs underline text-neutral-600"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                      <div className="text-sm font-bold whitespace-nowrap">
                        {rp(i.price * i.qty)}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-3 border border-neutral-300 bg-white p-3">
                  <div className="text-xs font-bold tracking-widest mb-2">VOUCHER CODE</div>
                  {voucher ? (
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <div>
                        <b>{voucher.kode}</b> applied. You save <b>{rp(voucher.diskon)}</b>
                        {voucher.deskripsi && (
                          <div className="text-xs text-neutral-500">{voucher.deskripsi}</div>
                        )}
                      </div>
                      <button onClick={lepasVoucher} className="text-xs underline shrink-0">
                        Remove
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        className={`${inp} min-w-0 uppercase`}
                        placeholder="Enter voucher code"
                        autoCapitalize="characters"
                        value={vInput}
                        onChange={(e) => {
                          setVInput(e.target.value.toUpperCase());
                          setVMsg("");
                        }}
                        onKeyDown={(e) => e.key === "Enter" && pasangVoucher()}
                      />
                      <Btn
                        onClick={pasangVoucher}
                        disabled={vBusy || !cart.length}
                        className={`${BTN_PRIMARY} shrink-0`}
                      >
                        {vBusy ? "…" : "APPLY"}
                      </Btn>
                    </div>
                  )}
                  {vMsg && <p className="text-xs text-red-700 mt-2">{vMsg}</p>}
                  {errs.voucher && (
                    <p className="text-xs text-red-700 mt-2 font-bold">{errs.voucher}</p>
                  )}
                </div>

                <h3 className="text-xs font-bold tracking-widest mt-8 mb-3">
                  CONTACT DETAILS
                </h3>
                <div className="space-y-3">
                  <div>
                    <input
                      className={inp}
                      placeholder="Full name"
                      value={form.nama}
                      onChange={(e) =>
                        setForm({ ...form, nama: e.target.value })
                      }
                    />
                    {errs.nama && (
                      <p className="text-xs text-red-700 mt-1">{errs.nama}</p>
                    )}
                  </div>
                  <div>
                    <input
                      className={inp}
                      inputMode="tel"
                      placeholder="WhatsApp number"
                      value={form.wa}
                      onChange={(e) =>
                        setForm({ ...form, wa: e.target.value })
                      }
                    />
                    {errs.wa && (
                      <p className="text-xs text-red-700 mt-1">{errs.wa}</p>
                    )}
                  </div>
                  <div>
                    <input
                      className={inp}
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder={
                        user
                          ? "Email"
                          : "Email (optional, for order confirmation)"
                      }
                      value={user ? user.email : form.email}
                      readOnly={!!user}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                    {errs.email && (
                      <p className="text-xs text-red-700 mt-1">{errs.email}</p>
                    )}
                  </div>
                </div>

                <h3 className="text-xs font-bold tracking-widest mt-8 mb-3">
                  SHIPPING ADDRESS
                </h3>
                {provManual && (
                  <p className="text-xs text-neutral-600 bg-neutral-100 p-3 mb-3">
                    The region list couldn't load (check your connection). Select a province, then type the city and district manually.
                  </p>
                )}
                <div className="space-y-3">
                  <div>
                    <textarea
                      rows="3"
                      className={inp}
                      placeholder="Shipping address (street, house number, RT/RW, landmark)"
                      value={form.alamat}
                      onChange={(e) =>
                        setForm({ ...form, alamat: e.target.value })
                      }
                    />
                    {errs.alamat && (
                      <p className="text-xs text-red-700 mt-1">{errs.alamat}</p>
                    )}
                  </div>

                  <div>
                    <select
                      className={inp}
                      value={loc.prov ? optKey(loc.prov) : ""}
                      onChange={onProv}
                      disabled={provs.loading}
                      aria-label="Province"
                    >
                      <option value="">
                        {provs.loading ? "Loading provinces..." : "Select province"}
                      </option>
                      {provList.map((o) => (
                        <option key={optKey(o)} value={optKey(o)}>
                          {toTitle(o.name)}
                        </option>
                      ))}
                    </select>
                    {errs.prov && (
                      <p className="text-xs text-red-700 mt-1">{errs.prov}</p>
                    )}
                  </div>

                  <div>
                    {kotaManual ? (
                      <input
                        className={inp}
                        placeholder="City / Regency"
                        disabled={!loc.prov}
                        value={loc.kota?.name || ""}
                        onChange={(e) =>
                          setLoc((l) => ({
                            ...l,
                            kota: { id: "", name: e.target.value },
                          }))
                        }
                      />
                    ) : (
                      <select
                        className={`${inp} disabled:bg-neutral-100 disabled:text-neutral-400`}
                        value={loc.kota ? optKey(loc.kota) : ""}
                        onChange={onKota}
                        disabled={!loc.prov || kotas.loading}
                        aria-label="City or Regency"
                      >
                        <option value="">
                          {!loc.prov
                            ? "Select a province first"
                            : kotas.loading
                              ? "Loading cities..."
                              : "Select city / regency"}
                        </option>
                        {kotas.data.map((o) => (
                          <option key={optKey(o)} value={optKey(o)}>
                            {toTitle(o.name)}
                          </option>
                        ))}
                      </select>
                    )}
                    {errs.kota && (
                      <p className="text-xs text-red-700 mt-1">{errs.kota}</p>
                    )}
                  </div>

                  <div>
                    {kecManual ? (
                      <input
                        className={inp}
                        placeholder="District"
                        disabled={!loc.kota?.name?.trim()}
                        value={loc.kec?.name || ""}
                        onChange={(e) =>
                          setLoc((l) => ({
                            ...l,
                            kec: { id: "", name: e.target.value },
                          }))
                        }
                      />
                    ) : (
                      <select
                        className={`${inp} disabled:bg-neutral-100 disabled:text-neutral-400`}
                        value={loc.kec ? optKey(loc.kec) : ""}
                        onChange={onKec}
                        disabled={!loc.kota || kecs.loading}
                        aria-label="District"
                      >
                        <option value="">
                          {!loc.kota
                            ? "Select a city first"
                            : kecs.loading
                              ? "Loading districts..."
                              : "Select district"}
                        </option>
                        {kecs.data.map((o) => (
                          <option key={optKey(o)} value={optKey(o)}>
                            {toTitle(o.name)}
                          </option>
                        ))}
                      </select>
                    )}
                    {errs.kec && (
                      <p className="text-xs text-red-700 mt-1">{errs.kec}</p>
                    )}
                  </div>

                  <div>
                    <input
                      className={inp}
                      inputMode="numeric"
                      maxLength={5}
                      placeholder="Postal code (5 digits)"
                      value={form.kodePos}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          kodePos: e.target.value.replace(/\D/g, "").slice(0, 5),
                        })
                      }
                    />
                    {errs.kodePos && (
                      <p className="text-xs text-red-700 mt-1">{errs.kodePos}</p>
                    )}
                  </div>
                </div>

                {user && (
                  <label className="flex items-start gap-2 mt-4 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={saveAddr}
                      onChange={(e) => setSaveAddr(e.target.checked)}
                    />
                    <span>Save this address to my account for next time</span>
                  </label>
                )}
                <h3 className="text-xs font-bold tracking-widest mt-8 mb-3">
                  SHIPPING METHOD
                </h3>
                <div className="space-y-2">
                    {!addressReady ? (
                      <p className="text-sm text-neutral-500 border border-dashed border-neutral-400 p-4">
                        Select your province, city, and district to see shipping rates to your address.
                      </p>
                    ) : (
                      <p className="text-xs text-neutral-500">
                        Package weight ± {(totalWeight / 1000).toFixed(2)} kg (billed as{" "}
                        {billableKg} kg). Rates are estimates; if the courier's official rate differs, our admin will confirm via WhatsApp.
                      </p>
                    )}
                    {options.map((c) => (
                      <label
                        key={c.id}
                        className={`flex items-center justify-between gap-3 border p-3 ${
                          !c.available
                            ? "border-neutral-200 opacity-50 cursor-not-allowed"
                            : selectedCourier?.id === c.id
                              ? "border-black bg-white cursor-pointer"
                              : "border-neutral-300 cursor-pointer"
                        }`}
                      >
                        <span className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="kurir"
                            disabled={!c.available}
                            checked={selectedCourier?.id === c.id}
                            onChange={() => setCourier(c.id)}
                          />
                          <span className="text-sm">
                            <b>{c.label}</b>
                            <br />
                            <span className="text-xs text-neutral-500">
                              {!c.available
                                ? c.note
                                : c.pickup
                                  ? c.est
                                  : `Est. ${c.est}`}
                            </span>
                          </span>
                        </span>
                        {c.available && c.pickup && (
                          <span className="text-sm font-bold text-right">
                            Rp0
                            <span className="block text-[11px] font-bold text-[#d63a25]">
                              NO SHIPPING FEE
                            </span>
                          </span>
                        )}
                        {c.available && !c.pickup && (
                          <span className="text-sm font-bold text-right">
                            {(c.subsidy > 0 || biaya.free) && (
                              <span className="block text-xs font-normal text-neutral-400 line-through">
                                {rp(c.base)}
                              </span>
                            )}
                            {biaya.free ? "Rp0" : rp(c.fee)}
                            {biaya.free ? (
                              <span className="block text-[11px] font-bold text-[#d63a25]">
                                FREE SHIPPING
                              </span>
                            ) : (
                              c.subsidy > 0 && (
                                <span className="block text-[11px] font-bold text-[#d63a25]">
                                  Subsidy {rp(c.subsidy)}
                                </span>
                              )
                            )}
                          </span>
                        )}
                      </label>
                    ))}
                    {isPickup && (
                      <p className="text-xs border border-black bg-[#fce746] p-3">
                        A shipping address isn't required for Store Pickup. Once your order is confirmed, our admin will send the pickup address and time via WhatsApp.
                      </p>
                    )}
                </div>
                {errs.kurir && (
                  <p className="text-xs text-red-700 mt-1">{errs.kurir}</p>
                )}

                <h3 className="text-xs font-bold tracking-widest mt-8 mb-3">
                  PAYMENT METHOD
                </h3>
                <div className="space-y-2">
                  {[
                    ["qris", "QRIS (Instant Scan)"],
                    ["bank", "Manual bank transfer"],
                  ].map(([k, l]) => (
                    <label
                      key={k}
                      className={`flex items-center gap-3 border p-3 cursor-pointer ${
                        pay === k
                          ? "border-black bg-white"
                          : "border-neutral-300"
                      }`}
                    >
                      <input
                        type="radio"
                        name="bayar"
                        checked={pay === k}
                        onChange={() => setPay(k)}
                      />
                      <span className="text-sm font-bold">{l}</span>
                    </label>
                  ))}
                </div>

                {pay === "qris" && (
                  <div className="mt-4 bg-white border border-neutral-300 p-5 text-center">
                    {siapBayar ? (
                      <QrisDinamis amount={total} />
                    ) : (
                      <div className="mx-auto w-full max-w-[320px] aspect-square flex items-center justify-center border border-dashed border-neutral-300 text-xs text-neutral-500 px-6">
                        Your QR code appears here once your total is ready.
                      </div>
                    )}
                    <div className="mt-3 text-sm font-bold">
                      Scan to pay {QRIS_NAMA}
                    </div>
                    <div className="text-2xl font-black mt-1">
                      {siapBayar ? rp(total) : "—"}
                    </div>
                    {siapBayar && <KodeUnikNote kode={biaya.kode} />}
                    {!siapBayar && (
                      <p className="text-xs text-neutral-500">
                        Complete your address and choose a courier (or Store Pickup) to see the total.
                      </p>
                    )}
                    <ol className="text-xs text-neutral-600 mt-3 text-left list-decimal pl-5 space-y-1">
                      <li>
                        Open an e-wallet or mobile banking app that supports QRIS.
                      </li>
                      <li>
                        Scan the QR code above (or upload the saved image) and check that the merchant name is <b>{QRIS_NAMA}</b>.
                      </li>
                      <li>
                        The amount is filled in automatically. Check that it matches the total above (<b>{rp(total)}</b>). If your app asks you to type the amount, enter it exactly.
                      </li>
                      <li>
                        Save your proof of payment, then send it on WhatsApp after confirming your order.
                      </li>
                    </ol>

                  </div>
                )}
                {pay === "bank" && (
                  <div className="mt-4 bg-white border border-neutral-300 p-5">
                    <div className="text-xs text-neutral-500">Bank</div>
                    <div className="font-bold">{BANK.bank}</div>
                    <div className="text-xs text-neutral-500 mt-3">
                      Account number
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-2xl font-black tracking-wider">
                        {BANK.no}
                      </div>
                      <button
                        type="button"
                        onClick={copy}
                        className={`px-3 py-2 text-xs font-bold border ${
                          copied
                            ? "bg-black text-white border-black"
                            : "border-neutral-400"
                        }`}
                      >
                        {copied ? "Copied!" : "Copy account number"}
                      </button>
                    </div>
                    <div className="text-xs text-neutral-500 mt-3">
                      Account name
                    </div>
                    <div className="font-bold">{BANK.nama}</div>
                    <div className="mt-4 pt-3 border-t border-neutral-200 text-sm">
                      Transfer total:{" "}
                      <b>{siapBayar ? rp(total) : "— (complete your address first)"}</b>
                    </div>
                    {siapBayar && <KodeUnikNote kode={biaya.kode} />}
                  </div>
                )}

                <div className="mt-8 border-t border-neutral-300 pt-4 text-sm space-y-1">
                  {cart.map((i) => (
                    <div key={i.key} className="flex justify-between gap-3">
                      <span>
                        {i.name} ({i.size}) ×{i.qty}
                      </span>
                      <span>{rp(i.price * i.qty)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2">
                    <span>Subtotal</span>
                    <span>{rp(subtotal)}</span>
                  </div>
                  {voucher && (
                    <div className="flex justify-between text-[#d63a25] font-bold">
                      <span>Voucher {voucher.kode}</span>
                      <span>−{rp(voucher.diskon)}</span>
                    </div>
                  )}
                  {selectedCourier ? (
                    <>
                      <div className="flex justify-between">
                        <span>Shipping ({selectedCourier.label})</span>
                        <span>{rp(selectedCourier.base)}</span>
                      </div>
                      {biaya.subsidy > 0 && (
                        <div className="flex justify-between text-[#d63a25] font-bold">
                          <span>{biaya.free ? "Free shipping" : "Shipping subsidy"}</span>
                          <span>−{rp(biaya.subsidy)}</span>
                        </div>
                      )}
                      {biaya.kode > 0 && (
                        <div className="flex justify-between">
                          <span>Unique payment code</span>
                          <span>+{rp(biaya.kode)}</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex justify-between text-neutral-500">
                      <span>Shipping</span>
                      <span>Select an address first</span>
                    </div>
                  )}
                  <div className="flex justify-between font-black text-lg pt-1">
                    <span>Total</span>
                    <span>{rp(total)}</span>
                  </div>
                </div>
                <p className="text-xs text-neutral-500 mt-4">
                  By clicking Confirm Order, you agree to the{" "}
                  <a
                    href="/syarat-ketentuan"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-bold text-neutral-700"
                  >
                    Terms &amp; Conditions
                  </a>{" "}
                  of INYATIGA, including paying the exact amount with the unique code.
                </p>
                {errs.stok && (
                  <p className="text-sm text-red-700 mt-4 font-bold">{errs.stok}</p>
                )}
                <Btn
                  onClick={confirm}
                  disabled={checking || vBusy || !cart.length}
                  className={`w-full mt-6 ${BTN_PRIMARY}`}
                >
                  {checking
                    ? "CHECKING…"
                    : vBusy
                      ? "APPLYING VOUCHER…"
                      : "CONFIRM ORDER"}
                </Btn>
              </>
            ) : (
              <div className="py-6">
                <div className="text-xs tracking-[0.3em] text-neutral-500">
                  ORDER RECEIVED
                </div>
                <h2 className="text-3xl font-black mt-1">{order.no}</h2>
                <p className="text-sm text-neutral-600 mt-2">
                  Thank you, {order.form.nama}! Complete your payment and send the proof on WhatsApp so we can process your order.
                  {(user?.email || order.form.email) &&
                    ` Order details were also sent to ${user?.email || order.form.email}.`}
                </p>
                <div className="bg-white border border-neutral-300 p-4 mt-5 text-sm space-y-1">
                  {order.items.map((i) => (
                    <div key={i.key} className="flex justify-between gap-3">
                      <span>
                        {i.name} ({i.size}) ×{i.qty}
                      </span>
                      <span>{rp(i.price * i.qty)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2 border-t border-neutral-200">
                    <span>Shipping ({order.courier})</span>
                    <span>{rp(order.ongkirBase)}</span>
                  </div>
                  {order.subsidy > 0 && (
                    <div className="flex justify-between text-[#d63a25] font-bold">
                      <span>{order.gratisOngkir ? "Free shipping" : "Shipping subsidy"}</span>
                      <span>−{rp(order.subsidy)}</span>
                    </div>
                  )}
                  {order.diskon > 0 && (
                    <div className="flex justify-between text-[#d63a25] font-bold">
                      <span>Voucher {order.voucher}</span>
                      <span>−{rp(order.diskon)}</span>
                    </div>
                  )}
                  {order.kodeUnik > 0 && (
                    <div className="flex justify-between">
                      <span>Unique payment code</span>
                      <span>+{rp(order.kodeUnik)}</span>
                    </div>
                  )}
                  <div className="text-xs text-neutral-500 pt-1">
                    {order.pickup ? (
                      <>
                        <b className="text-black">Store Pickup.</b> Our admin will confirm the pickup address and time via WhatsApp.
                      </>
                    ) : (
                      <>
                        Ship to: {order.form.alamat}, {order.alamatLengkap.kecamatan},{" "}
                        {order.alamatLengkap.kota}, {order.alamatLengkap.provinsi}{" "}
                        {order.form.kodePos}
                      </>
                    )}
                  </div>
                  <div className="flex justify-between font-black text-lg">
                    <span>Total to pay</span>
                    <span>{rp(order.total)}</span>
                  </div>
                  <KodeUnikNote kode={order.kodeUnik} />
                  <div className="text-xs text-neutral-500 pt-1">
                    Method:{" "}
                    {order.pay === "qris"
                      ? "QRIS"
                      : `Transfer ${BANK.bank} ${BANK.no} a.n. ${BANK.nama}`}
                  </div>
                </div>
                <a
                  href={waLink(order)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-center mt-6 px-5 py-3 text-sm font-bold bg-[#25D366] text-black"
                >
                  SEND PROOF OF PAYMENT ON WHATSAPP
                </a>
                <button
                  type="button"
                  onClick={closeAll}
                  className="block mx-auto mt-4 text-sm underline"
                >
                  Back to shop
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[70] bg-black text-white text-sm px-4 py-2">{toast}</div>
      )}
    </div>
  );
}

export default App;
// Dipakai halaman Syarat & Ketentuan agar angka & kontak selalu sama dengan toko
export {
  WA,
  WA_TAMPIL,
  waHref,
  BANK,
  FREE_ONGKIR_MIN,
  INSTANT_SUBSIDY,
  INSTANT_SUBSIDY_THRESHOLD,
};
