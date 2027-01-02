/* =====================================================================
   KATALOG, ONGKIR, DAN HITUNGAN BIAYA
   Dipakai BERSAMA oleh website (src/) dan server (backend/src/).

   Produk, harga, ongkir, dan rekening yang BERLAKU ada di database dan
   diubah lewat panel admin. Angka di file ini hanya nilai awal: dipakai
   website saat data dari server belum/tidak termuat. Server selalu
   menghitung ulang memakai data di database.
   ===================================================================== */

const BANK = { bank: "BCA", no: "0273002003", nama: "Nicola Aryandi Putra" };

/* =====================================================================
   ONGKIR
   Asal pengiriman: Samarinda, Kalimantan Timur.

   PENTING: angka di bawah adalah TARIF ESTIMASI per kg berdasarkan zona
   (bukan tarif resmi real-time). Kalibrasi dengan menu "Cek Tarif" di
   jne.co.id / jet.co.id untuk beberapa kota tujuan, lalu ubah angkanya.
   Tarif resmi real-time butuh API key (RajaOngkir / Biteship), lihat
   fungsi getShippingOptions() sebagai titik penggantinya.
   ===================================================================== */
export const ZONE_NAMA = [
  "Samarinda", "Kaltim lainnya", "Kalimantan lainnya", "Sulawesi",
  "Jawa", "Bali & Nusa Tenggara", "Sumatera", "Maluku & Papua",
];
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

// Berat bungkus (gram), ditambahkan ke berat produk
export const PACKING_GRAM = 100;

// Ambil di Toko: tanpa ongkir, tidak butuh alamat pengiriman.
// Alamat pengambilan dikonfirmasi admin lewat WhatsApp.
const PICKUP_ID = "Pickup";
const PICKUP_LABEL = "Store Pickup";
export const PICKUP_OPTION = {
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

const INSTANT_LABEL = "Instant Courier";

// Pengaturan toko awal; versi yang berlaku ada di database (panel admin > Pengaturan).
export const TOKO_AWAL = {
  bank: BANK,
  gratisMin: 0, // gratis ongkir bila belanja setelah diskon LEBIH dari ini; 0 = semua pesanan
  reguler: REGULAR_COURIERS.map((c) => ({ ...c, aktif: true })),
  instan: {
    aktif: true,
    lainnya: INSTANT_DEFAULT,
    kecamatan: INSTANT_BY_KECAMATAN,
    batasSubsidi: INSTANT_SUBSIDY_THRESHOLD,
    subsidi: INSTANT_SUBSIDY,
  },
};
export const LABEL_TERPAKAI = [PICKUP_LABEL, INSTANT_LABEL];

export function getShippingOptions({ prov, kota, kec, billableKg }, toko = TOKO_AWAL) {
  const zone = zoneOf(prov, kota);
  const regular = toko.reguler.filter((c) => c.aktif).map((c) => {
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

  const { instan } = toko;
  if (!instan.aktif) return regular;
  const instantOk = INSTANT_CITIES.some((c) => (kota || "").toUpperCase().includes(c));
  const instantBase = instan.kecamatan[(kec || "").toUpperCase().trim()] ?? instan.lainnya;
  const subsidy = instantBase > instan.batasSubsidi ? Math.min(instan.subsidi, instantBase) : 0;
  const instant = {
    id: "Instant",
    label: INSTANT_LABEL,
    est: "Today",
    base: instantBase,
    subsidy,
    fee: instantBase - subsidy,
    available: instantOk,
    note: instantOk ? "" : "Only available within Samarinda City",
  };

  return [...regular, instant];
}

/* ---------------- Produk ---------------- */
// Tambahkan field `img: "/nama-file.jpg"` jika ingin menampilkan foto produk asli dari folder public/
// Slug untuk URL halaman produk: /produk/<slug>
export const slugify = (t) =>
  t
    .toLowerCase()
    .replace(/&/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);

export const PRODUCTS = [
  {
    id: 1,
    weight: 150, // gram
    name: 'Six-Panel Nylon Crinkle Cap "ROAD & TRAIL"',
    cat: "Headwear",
    price: 200000,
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
    weight: 220, // gram
    hidden: true, // disembunyikan dulu; hapus baris ini untuk menampilkan lagi
    name: 'Running Tee "LONG WAY HOME"',
    cat: "Apparel",
    price: 165000,
    sizes: ["S", "M", "L", "XL"],
    desc: "Breathable running tee with a graphic print. Relaxed fit, comfortable for daily wear and long runs.",
  },
  {
    id: 3,
    weight: 300, // gram
    hidden: true, // disembunyikan dulu; hapus baris ini untuk menampilkan lagi
    name: "Trail Shorts 2-in-1",
    cat: "Apparel",
    price: 245000,
    sizes: ["S", "M", "L", "XL"],
    desc: "Running shorts with an inner tight and utility pockets. Lightweight, abrasion-resistant fabric.",
  },
  {
    id: 4,
    weight: 250, // gram
    hidden: true, // disembunyikan dulu; hapus baris ini untuk menampilkan lagi
    name: "Utility Totebag",
    cat: "Accessories",
    price: 95000,
    sizes: ["One Size"],
    desc: "Heavy canvas tote with an inner pocket. Fits running shoes, a bottle, and daily essentials.",
  },
  {
    id: 5,
    weight: 300, // gram
    hidden: true, // disembunyikan dulu; hapus baris ini untuk menampilkan lagi
    name: "Raglan Long Sleeve Jersey",
    cat: "Apparel",
    price: 275000,
    sizes: ["S", "M", "L", "XL"],
    desc: "Raglan long sleeve jersey with back ventilation. Ideal for morning runs and trails.",
  },
  {
    id: 6,
    weight: 80, // gram
    hidden: true, // disembunyikan dulu; hapus baris ini untuk menampilkan lagi
    name: "Ziplock Gear Pouch",
    cat: "Accessories",
    price: 55000,
    sizes: ["One Size"],
    desc: "Clear waterproof pouch for your phone, keys, and energy gels on the run.",
  },
].map((p) => ({ ...p, slug: slugify(p.name), images: p.images || [] }));

/* ---------------- Biaya ---------------- */

// diskon = potongan voucher dari subtotal produk. Gratis ongkir dinilai dari belanja SETELAH diskon.
export function hitungBiaya({ subtotal, diskon = 0, courier, kodeUnik, gratisMin = TOKO_AWAL.gratisMin }) {
  const net = Math.max(0, subtotal - diskon);
  const free = !!courier && net > gratisMin;
  const ongkir = courier ? (free ? 0 : courier.fee) : 0;
  const subsidy = courier ? (free ? courier.base : courier.subsidy) : 0;
  const kode = subtotal > 0 ? kodeUnik : 0;
  return { free, net, ongkir, subsidy, kode, total: net + ongkir + kode };
}
