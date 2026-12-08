import { useState, useMemo, useEffect } from "react";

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
    judul: "Tanya produk, ukuran & stok",
    info: "Detail bahan, panduan ukuran, atau ketersediaan.",
    teks: [
      "Halo INYATIGA 👋",
      "Saya mau tanya soal produk.",
      "",
      "Produk: [nama produk]",
      "Ukuran yang dicari: [S / M / L / XL]",
      "Pertanyaan: [tulis pertanyaanmu]",
      "",
      "Terima kasih!",
    ].join("\n"),
  },
  {
    id: "status",
    judul: "Cek status pesanan",
    info: "Sudah diproses, dikemas, atau dikirim?",
    teks: [
      "Halo INYATIGA 👋",
      "Saya mau menanyakan status pesanan.",
      "",
      "No. Pesanan: [#INY-YYYYMMDD-XXX]",
      "Nama pemesan: [nama lengkap]",
      "No. WhatsApp saat order: [0812xxxxxxx]",
      "",
      "Mohon info statusnya ya. Terima kasih!",
    ].join("\n"),
  },
  {
    id: "bayar",
    judul: "Konfirmasi pembayaran",
    info: "Kirim bukti bayar agar pesanan segera diproses.",
    teks: [
      "Halo INYATIGA 👋",
      "Saya sudah melakukan pembayaran.",
      "",
      "No. Pesanan: [#INY-YYYYMMDD-XXX]",
      "Nominal dibayar (termasuk kode unik): [Rp...]",
      "Metode: [QRIS / Transfer BCA]",
      "Atas nama pengirim: [nama di rekening / e-wallet]",
      "",
      "Bukti pembayaran saya lampirkan di chat ini. Terima kasih!",
    ].join("\n"),
  },
  {
    id: "ubah",
    judul: "Ubah alamat atau isi pesanan",
    info: "Salah alamat, ganti ukuran, atau batalkan pesanan.",
    teks: [
      "Halo INYATIGA 👋",
      "Saya mau mengubah pesanan.",
      "",
      "No. Pesanan: [#INY-YYYYMMDD-XXX]",
      "Yang ingin diubah: [alamat / ukuran / jumlah / batalkan pesanan]",
      "Perubahan: [tulis detailnya]",
      "",
      "Terima kasih!",
    ].join("\n"),
  },
  {
    id: "retur",
    judul: "Tukar ukuran, retur & komplain",
    info: "Barang tidak sesuai, rusak, atau salah ukuran.",
    teks: [
      "Halo INYATIGA 👋",
      "Saya mau mengajukan penukaran / komplain.",
      "",
      "No. Pesanan: [#INY-YYYYMMDD-XXX]",
      "Produk & ukuran: [nama produk, ukuran]",
      "Kendala: [jelaskan masalahnya]",
      "",
      "Foto / video barang saya lampirkan di chat ini. Terima kasih!",
    ].join("\n"),
  },
  {
    id: "lain",
    judul: "Pertanyaan lainnya",
    info: "Kerja sama, voucher, atau hal lain.",
    teks: [
      "Halo INYATIGA 👋",
      "Saya mau bertanya:",
      "",
      "[tulis pertanyaanmu di sini]",
      "",
      "Terima kasih!",
    ].join("\n"),
  },
];
const BANK = { bank: "BCA", no: "0273002003", nama: "Nicola Aryandi Putra" };

/* =====================================================================
   WILAYAH INDONESIA (Provinsi -> Kota/Kabupaten -> Kecamatan)
   Data diambil dari API wilayah publik (static JSON, tanpa API key).
   Jika API gagal dimuat, Provinsi memakai daftar cadangan di bawah dan
   Kota/Kecamatan berubah menjadi isian teks supaya checkout tetap jalan.
   ===================================================================== */
const WILAYAH_API = "https://emsifa.github.io/api-wilayah-indonesia/api";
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
  "1–2 hari", "2–3 hari", "3–5 hari", "3–5 hari",
  "3–6 hari", "4–7 hari", "4–7 hari", "7–14 hari",
];
const REGULAR_COURIERS = [
  // tarif per kg untuk zona 1..8
  { id: "JNE", label: "JNE Reguler", perKg: [9000, 14000, 24000, 32000, 36000, 42000, 44000, 85000] },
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
    label: "Kurir Instan",
    est: "Hari ini",
    base: instantBase,
    subsidy,
    fee: instantBase - subsidy,
    available: instantOk,
    note: instantOk ? "" : "Hanya tersedia untuk area Kota Samarinda",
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
    tone: "#5b6340",
    desc: "Topi six-panel nylon crinkle, ringan, cepat kering, strap adjustable. Cocok untuk lari jalan raya maupun trail.",
  },
  {
    id: 2,
    name: 'Running Tee "LONG WAY HOME"',
    cat: "Apparel",
    price: 165000,
    sizes: ["S", "M", "L", "XL"],
    tone: "#d9d5c7",
    desc: "Kaos lari breathable dengan graphic print. Potongan relaxed, nyaman untuk harian maupun long run.",
  },
  {
    id: 3,
    name: "Trail Shorts 2-in-1",
    cat: "Apparel",
    price: 245000,
    sizes: ["S", "M", "L", "XL"],
    tone: "#2b2b2b",
    desc: "Celana lari dengan inner tight dan kantong utilitas. Bahan ringan, tahan gesekan.",
  },
  {
    id: 4,
    name: "Utility Totebag",
    cat: "Aksesoris",
    price: 95000,
    sizes: ["One Size"],
    tone: "#8a8d80",
    desc: "Totebag canvas tebal dengan kantong dalam. Muat sepatu lari, botol, dan perlengkapan harian.",
  },
  {
    id: 5,
    name: "Raglan Long Sleeve Jersey",
    cat: "Apparel",
    price: 275000,
    sizes: ["S", "M", "L", "XL"],
    tone: "#e6e2d3",
    desc: "Jersey lengan panjang potongan raglan, ventilasi di area punggung. Ideal untuk lari pagi dan trail.",
  },
  {
    id: 6,
    name: "Ziplock Gear Pouch",
    cat: "Aksesoris",
    price: 55000,
    sizes: ["One Size"],
    tone: "#4a4f3a",
    desc: "Pouch transparan tahan air untuk ponsel, kunci, dan gel energi saat berlari.",
  },
];

const CATS = ["Semua", "Headwear", "Apparel", "Aksesoris"];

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
      return "Email ini sudah terdaftar. Silakan masuk.";
    case "login_salah":
      return "Email atau password salah.";
    case "terkunci":
      return `Terlalu banyak percobaan. Coba lagi ${r.menit || 15} menit lagi.`;
    case "kode_salah":
      return "Kode salah atau sudah kedaluwarsa.";
    case "terlalu_banyak":
      return "Pendaftaran sedang penuh. Coba lagi besok.";
    case "email_tidak_valid":
      return "Format email tidak valid.";
    case "wa_tidak_valid":
      return "Nomor WhatsApp tidak valid.";
    case "jaringan":
    case "respons":
      return "Tidak bisa terhubung ke server. Periksa internet lalu coba lagi.";
    case "nonaktif":
      return "Fitur akun belum aktif.";
    default:
      return "Terjadi kesalahan. Coba lagi.";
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
  if (!ORDER_WEBHOOK_URL) return { ok: false, pesan: "Voucher belum aktif." };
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
      : { ok: false, pesan: "Voucher tidak bisa dicek sekarang." };
  } catch (_) {
    return { ok: false, error: "jaringan", pesan: "Tidak bisa terhubung. Coba lagi." };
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

function Img({ p, big }) {
  if (p.img) {
    return (
      <div
        className={`relative w-full ${big ? "aspect-square" : "aspect-[4/5]"} overflow-hidden bg-neutral-200`}
      >
        <img
          src={p.img}
          alt={p.name || "INYATIGA"}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const dark = ["#5b6340", "#2b2b2b", "#4a4f3a", "#8a8d80"].includes(p.tone);
  return (
    <div
      className={`relative w-full ${big ? "aspect-square" : "aspect-[4/5]"} flex items-end p-4 overflow-hidden`}
      style={{ background: p.tone, color: dark ? "#f6f4ee" : "#111" }}
    >
      <div
        className="absolute inset-0 opacity-20"
        style={{
          backgroundImage: "radial-gradient(currentColor 1.2px, transparent 1.2px)",
          backgroundSize: "12px 12px",
        }}
      />
      <div className="relative">
        <div className="text-[10px] tracking-[0.3em] opacity-70">
          {(p.cat || "INYATIGA").toUpperCase()}
        </div>
        <div className="text-2xl font-black tracking-tight leading-none">
          INYATIGA
        </div>
      </div>
    </div>
  );
}

function QR() {
  const n = 25,
    cells = [];
  const fin = (x, y) =>
    [[0, 0], [n - 7, 0], [0, n - 7]].some(
      ([a, b]) => x >= a && x < a + 7 && y >= b && y < b + 7
    );
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let on;
      if (fin(x, y)) {
        const [a, b] = [[0, 0], [n - 7, 0], [0, n - 7]].find(
          ([a, b]) => x >= a && x < a + 7 && y >= b && y < b + 7
        );
        const dx = x - a,
          dy = y - b;
        on =
          dx === 0 ||
          dx === 6 ||
          dy === 0 ||
          dy === 6 ||
          (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4);
      } else {
        on = ((x * 7 + y * 13 + x * y) % 5) < 2;
      }
      if (on) {
        cells.push(
          <rect key={x + "-" + y} x={x} y={y} width="1" height="1" />
        );
      }
    }
  }
  return (
    <svg
      viewBox={`-1 -1 ${n + 2} ${n + 2}`}
      className="w-48 h-48 bg-white"
      fill="#111"
    >
      {cells}
    </svg>
  );
}

// Peringatan kode unik pembayaran (wajib)
function KodeUnikNote({ kode }) {
  if (!kode) return null;
  const dua = String(kode).padStart(2, "0");
  return (
    <div className="mt-3 border-2 border-black bg-[#fff7cc] p-3 text-left text-xs leading-relaxed">
      <b>KODE UNIK WAJIB.</b> Nominal sudah termasuk kode unik <b>{dua}</b> di 2 digit
      terakhir. Bayar <b>TEPAT</b> sesuai nominal di atas (jangan dibulatkan) agar
      pembayaran bisa dicek otomatis dan pesananmu cepat diproses.
    </div>
  );
}

// Keterangan stok kecil di bawah ukuran
function StockNote({ sisa, habis }) {
  if (habis)
    return <div className="text-xs font-bold text-red-700 mt-2">Stok habis</div>;
  if (sisa <= STOCK_LOW)
    return (
      <div className="text-xs font-bold text-[#8a5a00] mt-2">
        Sisa {sisa} — hampir habis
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

function App() {
  const [cat, setCat] = useState("Semua");
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [detail, setDetail] = useState(null);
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
    () => PRODUCTS.filter((p) => cat === "Semua" || p.cat === cat),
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
    () =>
      addressReady
        ? getShippingOptions({
            prov: loc.prov.name,
            kota: loc.kota.name,
            kec: loc.kec.name,
            billableKg,
          })
        : [],
    [addressReady, loc, billableKg]
  );
  const selectedCourier =
    options.find((o) => o.id === courier && o.available) ||
    options.find((o) => o.available) ||
    null;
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
    if (sisa <= 0) return flash("Maaf, stok habis");
    const inCart = cart.find((i) => i.key === key)?.qty || 0;
    if (inCart + 1 > sisa) return flash(`Stok tinggal ${sisa}`);
    setCart((c) =>
      c.find((i) => i.key === key)
        ? c.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i))
        : [
            ...c,
            {
              key,
              id: p.id,
              name: p.name,
              price: p.price,
              size,
              qty: 1,
              tone: p.tone,
              cat: p.cat,
              img: p.img,
              weight: WEIGHT_GRAM[p.id] ?? 250,
            },
          ]
    );
    flash("Ditambahkan ke keranjang");
  };

  const chg = (key, d) => {
    if (d > 0) {
      const it = cart.find((i) => i.key === key);
      if (it && it.qty + d > left(it.id, it.size))
        return flash(`Stok tinggal ${left(it.id, it.size)}`);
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
    if (!form.nama.trim()) e.nama = "Nama wajib diisi";
    if (!/^(\+?62|0)8\d{7,12}$/.test(form.wa.replace(/[\s-]/g, "")))
      e.wa = "Nomor WhatsApp tidak valid (contoh: 0812xxxxxxx)";
    if (form.alamat.trim().length < 10)
      e.alamat = "Alamat pengiriman wajib diisi (jalan, nomor, RT/RW)";
    if (!loc.prov) e.prov = "Pilih provinsi";
    if (!loc.kota?.name?.trim()) e.kota = "Pilih kota/kabupaten";
    if (!loc.kec?.name?.trim()) e.kec = "Pilih kecamatan";
    if (!/^\d{5}$/.test(form.kodePos.trim()))
      e.kodePos = "Kode pos harus 5 digit angka";
    if (form.email.trim() && !EMAIL_RE.test(form.email.trim()))
      e.email = "Format email tidak valid";
    if (addressReady && !selectedCourier) e.kurir = "Pilih kurir pengiriman";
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
            return `${i.name} (${i.size}): ${v <= 0 ? "habis" : "sisa " + v}`;
          })
          .join("; ");
        setErrs({ stok: `Stok berubah — ${pesan}. Sesuaikan keranjang dulu.` });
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
        setErrs({ voucher: "Potongan voucher berubah. Periksa total lalu konfirmasi lagi." });
        return;
      }
      if (!rv.ok && rv.error !== "jaringan") {
        setVoucher(null);
        setVMsg(`Voucher ${voucher.kode} dilepas: ${rv.pesan}`);
        setErrs({ voucher: "Voucher tidak berlaku lagi. Periksa total lalu konfirmasi lagi." });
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
      form,
      alamatLengkap: {
        provinsi: toTitle(loc.prov.name),
        kota: toTitle(loc.kota.name),
        kecamatan: toTitle(loc.kec.name),
      },
      beratGram: totalWeight,
      sesi: user ? sesi : "",
    };
    setOrder(newOrder);
    sendOrderToSheet(newOrder);
    if (user && saveAddr) {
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
        ? "QRIS a.n. INYATIGA"
        : `Transfer Bank ${BANK.bank} (${BANK.no} a.n. ${BANK.nama})`;

    const pesan = [
      "Halo Admin *INYATIGA*, saya ingin konfirmasi pesanan:",
      "",
      `*No. Order:* ${o.no}`,
      `*Tanggal:* ${tanggal}`,
      "",
      "*DATA PENERIMA*",
      `Nama: ${o.form.nama}`,
      `No. WA: ${o.form.wa}`,
      `Alamat: ${o.form.alamat}`,
      `Kecamatan: ${o.alamatLengkap.kecamatan}`,
      `Kota/Kab: ${o.alamatLengkap.kota}`,
      `Provinsi: ${o.alamatLengkap.provinsi}`,
      `Kode Pos: ${o.form.kodePos}`,
      "",
      "*RINCIAN PESANAN*",
      daftarItem,
      "",
      "*RINGKASAN PEMBAYARAN*",
      `Subtotal Produk: ${rp(o.subtotal)}`,
      `Berat (estimasi): ${(o.beratGram / 1000).toFixed(2)} kg`,
      `Kurir (${o.courier}): ${rp(o.ongkirBase)}`,
      ...(o.subsidy > 0
        ? [`${o.gratisOngkir ? "GRATIS ONGKIR" : "Subsidi Ongkir"}: -${rp(o.subsidy)}`]
        : []),
      `Ongkir Dibayar: ${rp(o.ongkir)}`,
      ...(o.diskon > 0 ? [`Voucher ${o.voucher}: -${rp(o.diskon)}`] : []),
      ...(o.kodeUnik > 0 ? [`Kode Unik: +${rp(o.kodeUnik)}`] : []),
      `*TOTAL BAYAR: ${rp(o.total)}* (sudah termasuk kode unik, wajib transfer sesuai nominal)`,
      "",
      `Metode Bayar: ${metodeBayar}`,
      "Status: Menunggu verifikasi (Bukti transfer terlampir)",
      "",
      "Terima kasih!",
    ].join("\n");

    return `https://wa.me/${WA}?text=${encodeURIComponent(pesan)}`;
  };

  // --- Voucher ---
  const pasangVoucher = async () => {
    const kode = vInput.trim().toUpperCase();
    if (!kode) return setVMsg("Masukkan kode voucher.");
    setVBusy(true);
    setVMsg("");
    const r = await cekVoucherApi(kode, subtotal, form.wa);
    setVBusy(false);
    if (r.ok) {
      setVoucher({ kode: r.kode, diskon: r.diskon, deskripsi: r.deskripsi || "" });
      setVInput("");
    } else {
      setVMsg(r.pesan || "Kode voucher tidak valid.");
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
        setVMsg(`Voucher ${voucher.kode} dilepas: ${r.pesan}`);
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
      flash("Berhasil masuk");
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
    flash("Kamu sudah keluar");
  };

  const submitAkun = async () => {
    setAerr("");
    setAinfo("");
    const email = af.email.trim().toLowerCase();
    if (akunMode !== "profil" && !EMAIL_RE.test(email))
      return setAerr("Format email tidak valid.");
    if (akunMode === "daftar") {
      if (af.nama.trim().length < 2) return setAerr("Nama wajib diisi.");
      if (!/^(\+?62|0)8\d{7,12}$/.test(af.wa.replace(/[\s-]/g, "")))
        return setAerr("Nomor WhatsApp tidak valid (contoh: 0812xxxxxxx).");
    }
    if (akunMode === "daftar" || akunMode === "reset") {
      if (af.pass.length < 8) return setAerr("Password minimal 8 karakter.");
      if (af.pass !== af.pass2) return setAerr("Konfirmasi password tidak sama.");
    }
    if (akunMode === "masuk" && !af.pass) return setAerr("Isi password.");
    if (akunMode === "reset" && !/^\d{6}$/.test(af.kode.trim()))
      return setAerr("Kode terdiri dari 6 angka.");

    setAbusy(true);
    try {
      if (akunMode === "lupa") {
        const r = await apiAkun("lupa", { email });
        if (r.ok) {
          setAkunMode("reset");
          setAinfo("Jika email terdaftar, kode 6 digit sudah dikirim. Cek juga folder spam.");
        } else setAerr(pesanAkun(r));
        return;
      }
      let pass;
      try {
        pass = await hashPassword(email, af.pass);
      } catch (_) {
        return setAerr("Browser kamu tidak mendukung pembuatan akun aman. Coba browser lain.");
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
      flash("Email sudah terverifikasi");
    } else if (r.ok && r.terkirim) flash("Link verifikasi dikirim ke email kamu");
    else if (r.ok) flash("Link baru saja dikirim. Cek inbox/spam, coba lagi 10 menit lagi.");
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
      flash("Alamat tersimpan dihapus");
    } else flash(pesanAkun(r));
  };

  const closeAll = () => {
    setCheckout(false);
    setOrder(null);
  };

  const inp =
    "w-full border border-neutral-300 bg-white px-3 py-3 text-sm focus:outline-none focus:border-black";

  return (
    <div className="min-h-screen bg-[#f6f4ee] text-[#111] font-sans">
      <header
        className="sticky top-0 z-30 bg-[#f6f4ee]/95 backdrop-blur border-b border-neutral-300"
        style={{ paddingTop: "env(safe-area-inset-top,0px)" }}
      >
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <a href="#top" className="text-xl font-black tracking-[0.25em]">
            INYATIGA
          </a>
          <nav className="flex items-center gap-5 text-sm font-semibold">
            <a href="#katalog" className="hover:underline">
              Katalog
            </a>
            <a href="#tentang" className="hover:underline">
              Tentang Kami
            </a>
            <a href="#kontak" className="hover:underline hidden sm:inline">
              Bantuan
            </a>
            <button
              onClick={() => openAkun("masuk")}
              className="flex items-center gap-1.5 p-2 hover:underline"
              aria-label="Akun"
            >
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" />
              </svg>
              <span className="hidden sm:inline max-w-[120px] truncate">
                {user ? `Hi, ${(user.nama || "").split(" ")[0]}` : "Masuk / Daftar"}
              </span>
            </button>
            <button
              onClick={() => setCartOpen(true)}
              className="relative p-2"
              aria-label="Keranjang"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M6 7h12l-1 13H7L6 7z" />
                <path d="M9 7a3 3 0 016 0" />
              </svg>
              {count > 0 && (
                <span className="absolute -top-0.5 -right-0.5 bg-black text-white text-[10px] font-bold min-w-[18px] h-[18px] rounded-full flex items-center justify-center">
                  {count}
                </span>
              )}
            </button>
          </nav>
        </div>
      </header>

      <section id="top" className="bg-black text-[#f6f4ee]">
        <div className="max-w-6xl mx-auto px-4 py-20 md:py-32">
          <div className="text-xs tracking-[0.4em] text-[#a3a88a] mb-4">
            ROAD & TRAIL — KALIMANTAN
          </div>
          <h1 className="text-4xl md:text-7xl font-black leading-[1.02] tracking-tight max-w-3xl">
            Built for Road & Trail. Everyday Utility.
          </h1>
          <p className="mt-5 max-w-md text-neutral-400">
            Gear lari dan streetwear dengan karakter sendiri, dibuat untuk kamu
            yang terus bergerak.
          </p>
          <Btn
            onClick={() =>
              document
                .getElementById("katalog")
                .scrollIntoView({ behavior: "smooth" })
            }
            className="mt-8 bg-[#f6f4ee] text-black hover:bg-white"
          >
            LIHAT KOLEKSI
          </Btn>
        </div>
      </section>

      <main id="katalog" className="max-w-6xl mx-auto px-4 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <h2 className="text-2xl md:text-3xl font-black tracking-tight">
            Katalog
          </h2>
          <div className="flex flex-wrap gap-2">
            {CATS.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={`px-4 py-2 text-xs font-bold border ${
                  cat === c
                    ? "bg-black text-white border-black"
                    : "border-neutral-400 hover:border-black"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-4 gap-y-10">
          {list.map((p) => (
            <div key={p.id} className="flex flex-col">
              <button onClick={() => setDetail(p)} className="text-left">
                <Img p={p} />
              </button>
              <button
                onClick={() => setDetail(p)}
                className="text-left mt-3 text-sm font-bold leading-snug hover:underline"
              >
                {p.name}
              </button>
              <div className="text-sm text-neutral-600 mt-1">{rp(p.price)}</div>
              {p.sizes.length > 1 && (
                <div className="flex gap-1.5 mt-2 flex-wrap">
                  {p.sizes.map((s) => (
                    <button
                      key={s}
                      disabled={soldOut(p, s)}
                      title={soldOut(p, s) ? "Habis" : undefined}
                      onClick={() => setSizes({ ...sizes, [p.id]: s })}
                      className={`w-9 h-8 text-xs font-bold border ${
                        soldOut(p, s)
                          ? "border-neutral-300 text-neutral-400 line-through cursor-not-allowed bg-neutral-100"
                          : sizeOf(p) === s
                          ? "bg-black text-white border-black"
                          : "border-neutral-400"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <StockNote sisa={left(p.id, sizeOf(p))} habis={allOut(p)} />
              <Btn
                onClick={() => add(p)}
                disabled={allOut(p)}
                className="mt-3 bg-black text-white hover:bg-neutral-800"
              >
                {allOut(p) ? "STOK HABIS" : "TAMBAH KE KERANJANG"}
              </Btn>
            </div>
          ))}
        </div>
      </main>

      <section id="tentang" className="bg-[#e6e2d3]">
        <div className="max-w-6xl mx-auto px-4 py-16 grid md:grid-cols-2 gap-8">
          <h2 className="text-2xl md:text-3xl font-black tracking-tight">
            Tentang INYATIGA
          </h2>
          <p className="text-neutral-700 leading-relaxed">
            INYATIGA lahir dari kecintaan pada lari dan alam Kalimantan. Kami
            membuat headwear dan apparel dengan desain tegas, bahan fungsional,
            dan detail yang terinspirasi budaya lokal. Setiap rilisan dibuat
            dalam jumlah terbatas.
          </p>
        </div>
      </section>
      <footer className="bg-black text-neutral-400 text-xs text-center py-10">
        <section id="kontak" className="max-w-5xl mx-auto px-4 pb-10 mb-8 border-b border-neutral-800 text-left">
          <div className="text-xs tracking-[0.3em] text-neutral-500">BANTUAN</div>
          <h2 className="text-2xl font-black tracking-tight text-[#f6f4ee] mt-1">
            Kontak Kami
          </h2>
          <p className="text-sm text-neutral-400 mt-2 max-w-xl leading-relaxed">
            Ada pertanyaan soal pesanan atau produk? Hubungi kami lewat WhatsApp.
            Pilih topik di bawah, pesan template akan terisi otomatis di WhatsApp.
            Tinggal lengkapi bagian [dalam kurung], lalu kirim.
          </p>
          <p className="text-sm text-[#f6f4ee] mt-3">
            <b>Jam operasional:</b> setiap hari 08.00–22.00 WITA. Di luar jam
            tersebut balasan bisa lebih lambat.
          </p>
          <a
            href={waHref("Halo INYATIGA 👋")}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat WhatsApp INYATIGA"
            className="inline-flex items-center gap-3 mt-5 bg-[#25D366] text-black font-bold px-5 py-3 text-sm hover:brightness-95 transition"
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
            </svg>
            <span>Chat WhatsApp {WA_TAMPIL}</span>
          </a>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-6">
            {BANTUAN.map((b) => (
              <div key={b.id} className="border border-neutral-800 p-4 flex flex-col">
                <div className="text-sm font-bold text-[#f6f4ee]">{b.judul}</div>
                <div className="text-xs text-neutral-500 mt-1">{b.info}</div>
                <details className="mt-3 text-xs text-neutral-400">
                  <summary className="cursor-pointer underline">Lihat isi pesan</summary>
                  <pre className="whitespace-pre-wrap font-sans mt-2 p-2 bg-neutral-900 leading-relaxed">
                    {b.teks}
                  </pre>
                </details>
                <a
                  href={waHref(b.teks)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-4 inline-block self-start text-xs font-bold border border-neutral-500 text-[#f6f4ee] px-3 py-2 hover:bg-[#25D366] hover:text-black hover:border-[#25D366] transition"
                >
                  Kirim via WhatsApp
                </a>
              </div>
            ))}
          </div>
        </section>
        <a
          href="https://www.instagram.com/inyatiga/"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Instagram INYATIGA"
          className="inline-flex items-center gap-2 mb-4 text-neutral-300 hover:text-white transition"
        >
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
          </svg>
          <span className="text-sm font-semibold">@inyatiga</span>
        </a>
        <div className="mb-3">
          <a href="/syarat-ketentuan" className="underline hover:text-white">
            Syarat &amp; Ketentuan
          </a>
          <span className="mx-2">·</span>
          <a href="/syarat-ketentuan#privasi" className="underline hover:text-white">
            Kebijakan Privasi
          </a>
          <span className="mx-2">·</span>
          <a href="/syarat-ketentuan#pengembalian" className="underline hover:text-white">
            Retur &amp; Penukaran
          </a>
        </div>
        <div>© 2026 INYATIGA. Crafted gear for outdoor lives.</div>
      </footer>

      {/* Detail */}
      {detail && (
        <div
          className="fixed inset-0 z-40 bg-black/60 flex items-end md:items-center justify-center"
          onClick={() => setDetail(null)}
        >
          <div
            className="bg-[#f6f4ee] w-full max-w-3xl max-h-[92vh] overflow-auto grid md:grid-cols-2"
            onClick={(e) => e.stopPropagation()}
          >
            <Img p={detail} big />
            <div className="p-6 flex flex-col">
              <div className="flex justify-between items-start gap-3">
                <h3 className="text-lg font-black leading-snug">
                  {detail.name}
                </h3>
                <button
                  onClick={() => setDetail(null)}
                  className="text-2xl leading-none"
                  aria-label="Tutup"
                >
                  ×
                </button>
              </div>
              <div className="mt-2 font-bold">{rp(detail.price)}</div>
              <p className="mt-4 text-sm text-neutral-700 leading-relaxed">
                {detail.desc}
              </p>
              <div className="mt-4 text-xs font-bold tracking-wide">UKURAN</div>
              <div className="flex gap-1.5 mt-2 flex-wrap">
                {detail.sizes.map((s) => (
                  <button
                    key={s}
                    disabled={soldOut(detail, s)}
                    title={soldOut(detail, s) ? "Habis" : undefined}
                    onClick={() => setSizes({ ...sizes, [detail.id]: s })}
                    className={`min-w-[40px] h-9 px-2 text-xs font-bold border ${
                      soldOut(detail, s)
                        ? "border-neutral-300 text-neutral-400 line-through cursor-not-allowed bg-neutral-100"
                        : sizeOf(detail) === s
                        ? "bg-black text-white border-black"
                        : "border-neutral-400"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <StockNote
                sisa={left(detail.id, sizeOf(detail))}
                habis={allOut(detail)}
              />
              <Btn
                onClick={() => add(detail)}
                disabled={allOut(detail)}
                className="mt-6 bg-black text-white"
              >
                {allOut(detail) ? "STOK HABIS" : "TAMBAH KE KERANJANG"}
              </Btn>
            </div>
          </div>
        </div>
      )}

      {/* Cart drawer */}
      {cartOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50"
          onClick={() => setCartOpen(false)}
        />
      )}
      <aside
        className={`fixed top-0 right-0 z-50 h-full w-full max-w-md bg-[#f6f4ee] flex flex-col transition-transform duration-300 ${
          cartOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-neutral-300">
          <h3 className="font-black tracking-wide">KERANJANG ({count})</h3>
          <button
            onClick={() => setCartOpen(false)}
            className="text-2xl leading-none"
            aria-label="Tutup"
          >
            ×
          </button>
        </div>
        <div className="flex-1 overflow-auto p-4 space-y-4">
          {cart.length === 0 && (
            <p className="text-sm text-neutral-500 text-center mt-16">
              Keranjang masih kosong.
            </p>
          )}
          {cart.map((i) => (
            <div key={i.key} className="flex gap-3">
              <div className="w-20 shrink-0">
                <Img
                  p={{ name: i.name, tone: i.tone, cat: i.cat, img: i.img }}
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-bold leading-snug">{i.name}</div>
                <div className="text-xs text-neutral-500 mt-0.5">
                  Ukuran: {i.size}
                </div>
                <div className="text-sm mt-1">{rp(i.price)}</div>
                {i.qty > left(i.id, i.size) && (
                  <div className="text-xs text-red-700 font-bold mt-1">
                    {left(i.id, i.size) <= 0
                      ? "Stok habis — hapus dari keranjang"
                      : `Stok tinggal ${left(i.id, i.size)} — kurangi jumlah`}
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
                    Hapus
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
                  ? "bg-[#4a4f3a] text-white"
                  : "bg-[#e6e2d3] text-neutral-700"
              }`}
            >
              {subtotal > FREE_ONGKIR_MIN
                ? "Gratis ongkir ke seluruh Indonesia!"
                : `Belanja di atas ${rp(FREE_ONGKIR_MIN)} gratis ongkir ke seluruh Indonesia. Tambah lebih dari ${rp(sisaGratis)} lagi.`}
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
            className="w-full bg-black text-white"
          >
            LANJUT KE PEMBAYARAN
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
            className="bg-[#f6f4ee] max-w-3xl mx-auto mt-6 md:mt-16 p-5 md:p-8 relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setAkunOpen(false)}
              className="absolute top-3 right-4 text-2xl leading-none"
              aria-label="Tutup"
            >
              ×
            </button>

            {akunMode === "profil" && user ? (
              <div>
                <div className="text-xs tracking-[0.3em] text-neutral-500">AKUN SAYA</div>
                <h2 className="text-2xl font-black mt-1">{user.nama}</h2>
                <div className="text-sm text-neutral-600 mt-1">
                  {user.email}{" "}
                  {user.verified ? (
                    <span className="text-[#4a4f3a] font-bold">· terverifikasi</span>
                  ) : (
                    <span className="text-[#8a5a00] font-bold">· belum terverifikasi</span>
                  )}
                </div>
                {!user.verified && (
                  <div className="mt-2 text-xs border border-[#8a5a00] bg-[#fff7cc] p-2">
                    Cek inbox (atau folder spam) untuk link verifikasi email.{" "}
                    <button onClick={kirimVerifikasi} className="underline font-bold">
                      Kirim ulang link
                    </button>
                  </div>
                )}
                <div className="text-sm text-neutral-600">{user.wa}</div>

                <h3 className="text-xs font-bold tracking-widest mt-6 mb-2">
                  ALAMAT PENGIRIMAN TERSIMPAN
                </h3>
                {user.alamat ? (
                  <div className="border border-neutral-300 bg-white p-3 text-sm leading-relaxed">
                    {user.alamat}, {user.kecamatan}, {user.kota}, {user.provinsi}{" "}
                    {user.kodePos}
                    <div className="mt-2">
                      <button onClick={hapusAlamat} className="text-xs underline text-neutral-600">
                        Hapus alamat tersimpan
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-neutral-500 border border-dashed border-neutral-400 p-3">
                    Belum ada alamat tersimpan. Alamat akan tersimpan saat kamu checkout
                    (centang "Simpan alamat ini di akun saya").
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
                    Kirimi saya info promo &amp; produk baru INYATIGA lewat email/WhatsApp
                  </span>
                </label>

                <div className="flex gap-3 mt-6">
                  <Btn
                    onClick={() => setAkunOpen(false)}
                    className="bg-black text-white"
                  >
                    LANJUT BELANJA
                  </Btn>
                  <Btn onClick={logout} className="border border-black">
                    KELUAR
                  </Btn>
                </div>
              </div>
            ) : akunMode === "masuk" ? (
              <div className="grid md:grid-cols-2 gap-8">
                <div>
                  <h2 className="text-xl font-black tracking-tight">RETURNING CUSTOMERS</h2>
                  <p className="text-sm text-neutral-600 mt-1">
                    Masuk untuk checkout lebih cepat dengan alamat tersimpan.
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
                    className="w-full mt-4 bg-black text-white"
                  >
                    {abusy ? "MEMPROSES…" : "MASUK"}
                  </Btn>
                  <button
                    onClick={() => {
                      setAerr("");
                      setAkunMode("lupa");
                    }}
                    className="text-sm underline mt-3"
                  >
                    Lupa password?
                  </button>
                </div>
                <div className="md:border-l md:border-neutral-300 md:pl-8">
                  <h2 className="text-xl font-black tracking-tight">NEW CUSTOMERS</h2>
                  <p className="text-sm text-neutral-700 mt-1">
                    Sign up to save your shipping details for a quick checkout in the future.
                  </p>
                  <p className="text-sm text-neutral-500 mt-2">
                    Daftar gratis pakai email. Alamat pengirimanmu tersimpan, jadi
                    checkout berikutnya tinggal klik.
                  </p>
                  <Btn
                    onClick={() => {
                      setAerr("");
                      setAkunMode("daftar");
                    }}
                    className="w-full mt-4 border border-black"
                  >
                    BUAT AKUN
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
                    placeholder="Nama Lengkap"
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
                    placeholder="Nomor WhatsApp"
                    value={af.wa}
                    onChange={(e) => setAf({ ...af, wa: e.target.value })}
                  />
                  <input
                    className={inp}
                    type="password"
                    autoComplete="new-password"
                    placeholder="Password (min. 8 karakter)"
                    value={af.pass}
                    onChange={(e) => setAf({ ...af, pass: e.target.value })}
                  />
                  <input
                    className={inp}
                    type="password"
                    autoComplete="new-password"
                    placeholder="Ulangi password"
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
                    (Opsional) Saya bersedia menerima info promo &amp; produk baru INYATIGA
                    lewat email/WhatsApp. Bisa berhenti kapan saja.
                  </span>
                </label>
                <p className="text-xs text-neutral-500 mt-3">
                  Dengan mendaftar, kamu menyetujui{" "}
                  <a
                    href="/syarat-ketentuan"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-bold"
                  >
                    Syarat &amp; Ketentuan
                  </a>{" "}
                  serta{" "}
                  <a
                    href="/syarat-ketentuan#privasi"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-bold"
                  >
                    Kebijakan Privasi
                  </a>{" "}
                  INYATIGA. Password disimpan dalam bentuk terenkripsi (hash), tidak bisa
                  dibaca kami.
                </p>
                {aerr && <p className="text-sm text-red-700 mt-3">{aerr}</p>}
                <Btn
                  onClick={submitAkun}
                  disabled={abusy}
                  className="w-full mt-4 bg-black text-white"
                >
                  {abusy ? "MEMPROSES…" : "DAFTAR"}
                </Btn>
                <button
                  onClick={() => {
                    setAerr("");
                    setAkunMode("masuk");
                  }}
                  className="text-sm underline mt-3"
                >
                  Sudah punya akun? Masuk
                </button>
              </div>
            ) : (
              <div className="max-w-md">
                <h2 className="text-xl font-black tracking-tight">
                  {akunMode === "lupa" ? "LUPA PASSWORD" : "ATUR PASSWORD BARU"}
                </h2>
                <p className="text-sm text-neutral-600 mt-1">
                  {akunMode === "lupa"
                    ? "Masukkan email akunmu, kami kirim kode 6 digit."
                    : "Masukkan kode dari email dan password barumu."}
                </p>
                {ainfo && <p className="text-sm text-[#4a4f3a] font-bold mt-3">{ainfo}</p>}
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
                        placeholder="Kode 6 digit"
                        value={af.kode}
                        onChange={(e) =>
                          setAf({ ...af, kode: e.target.value.replace(/\D/g, "").slice(0, 6) })
                        }
                      />
                      <input
                        className={inp}
                        type="password"
                        autoComplete="new-password"
                        placeholder="Password baru (min. 8 karakter)"
                        value={af.pass}
                        onChange={(e) => setAf({ ...af, pass: e.target.value })}
                      />
                      <input
                        className={inp}
                        type="password"
                        autoComplete="new-password"
                        placeholder="Ulangi password baru"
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
                  className="w-full mt-4 bg-black text-white"
                >
                  {abusy ? "MEMPROSES…" : akunMode === "lupa" ? "KIRIM KODE" : "SIMPAN PASSWORD"}
                </Btn>
                <button
                  onClick={() => {
                    setAerr("");
                    setAinfo("");
                    setAkunMode("masuk");
                  }}
                  className="text-sm underline mt-3"
                >
                  Kembali ke Masuk
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Checkout */}
      {checkout && (
        <div className="fixed inset-0 z-[60] bg-[#f6f4ee] overflow-auto">
          <div className="max-w-2xl mx-auto px-4 py-6">
            {!order ? (
              <>
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-2xl font-black tracking-tight">
                    Checkout
                  </h2>
                  <button onClick={closeAll} className="text-sm underline">
                    Kembali
                  </button>
                </div>
                {user ? (
                  <div className="mb-5 border border-neutral-300 bg-white p-3 text-sm flex flex-wrap items-center justify-between gap-2">
                    <span>
                      Masuk sebagai <b>{user.email}</b>
                    </span>
                    {user.alamat && (
                      <button
                        onClick={() => applyProfile(user, true)}
                        className="underline font-bold"
                      >
                        Pakai alamat tersimpan
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="mb-5 border border-dashed border-neutral-400 p-3 text-sm">
                    <b>Sudah punya akun?</b>{" "}
                    <button onClick={() => openAkun("masuk")} className="underline">
                      Masuk
                    </button>{" "}
                    untuk mengisi data otomatis. <b>New customer?</b>{" "}
                    <button onClick={() => openAkun("daftar")} className="underline">
                      Daftar
                    </button>{" "}
                    agar alamat tersimpan untuk checkout berikutnya.
                  </div>
                )}
                <h3 className="text-xs font-bold tracking-widest mb-3">
                  PESANAN KAMU ({count})
                </h3>
                <div className="border border-neutral-300 bg-white divide-y divide-neutral-200">
                  {cart.length === 0 && (
                    <div className="p-4 text-sm text-neutral-500 text-center">
                      Keranjang kosong.{" "}
                      <button onClick={closeAll} className="underline font-bold">
                        Kembali belanja
                      </button>
                    </div>
                  )}
                  {cart.map((i) => (
                    <div key={i.key} className="flex gap-3 p-3">
                      <div className="w-16 shrink-0">
                        <Img
                          p={{ name: i.name, tone: i.tone, cat: i.cat, img: i.img }}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-bold leading-snug">{i.name}</div>
                        <div className="text-xs text-neutral-500 mt-0.5">
                          Ukuran: {i.size} · {rp(i.price)}
                        </div>
                        {i.qty > left(i.id, i.size) && (
                          <div className="text-xs text-red-700 font-bold mt-1">
                            {left(i.id, i.size) <= 0
                              ? "Stok habis. Hapus dari pesanan."
                              : `Stok tinggal ${left(i.id, i.size)}. Kurangi jumlah.`}
                          </div>
                        )}
                        <div className="flex items-center justify-between mt-2">
                          <div className="flex items-center border border-neutral-400">
                            <button
                              onClick={() => chg(i.key, -1)}
                              className="w-8 h-8 font-bold"
                              aria-label="Kurangi"
                            >
                              −
                            </button>
                            <span className="w-8 text-center text-sm">{i.qty}</span>
                            <button
                              onClick={() => chg(i.key, 1)}
                              disabled={i.qty >= left(i.id, i.size)}
                              className="w-8 h-8 font-bold disabled:opacity-30"
                              aria-label="Tambah"
                            >
                              +
                            </button>
                          </div>
                          <button
                            onClick={() => del(i.key)}
                            className="text-xs underline text-neutral-600"
                          >
                            Hapus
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
                  <div className="text-xs font-bold tracking-widest mb-2">KODE VOUCHER</div>
                  {voucher ? (
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <div>
                        <b>{voucher.kode}</b> terpasang. Hemat <b>{rp(voucher.diskon)}</b>
                        {voucher.deskripsi && (
                          <div className="text-xs text-neutral-500">{voucher.deskripsi}</div>
                        )}
                      </div>
                      <button onClick={lepasVoucher} className="text-xs underline shrink-0">
                        Lepas
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        className={`${inp} min-w-0 uppercase`}
                        placeholder="Masukkan kode voucher"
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
                        className="bg-black text-white shrink-0"
                      >
                        {vBusy ? "…" : "PAKAI"}
                      </Btn>
                    </div>
                  )}
                  {vMsg && <p className="text-xs text-red-700 mt-2">{vMsg}</p>}
                  {errs.voucher && (
                    <p className="text-xs text-red-700 mt-2 font-bold">{errs.voucher}</p>
                  )}
                </div>

                <h3 className="text-xs font-bold tracking-widest mt-8 mb-3">
                  DATA PEMBELI
                </h3>
                <div className="space-y-3">
                  <div>
                    <input
                      className={inp}
                      placeholder="Nama Lengkap"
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
                      placeholder="Nomor WhatsApp"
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
                          : "Email (opsional, untuk konfirmasi pesanan)"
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
                  ALAMAT PENGIRIMAN
                </h3>
                {provManual && (
                  <p className="text-xs text-neutral-600 bg-[#e6e2d3] p-3 mb-3">
                    Data wilayah belum bisa dimuat. Pilih provinsi, lalu isi kota
                    dan kecamatan secara manual.
                  </p>
                )}
                <div className="space-y-3">
                  <div>
                    <textarea
                      rows="3"
                      className={inp}
                      placeholder="Alamat Pengiriman (nama jalan, nomor rumah, RT/RW, patokan)"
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
                      aria-label="Provinsi"
                    >
                      <option value="">
                        {provs.loading ? "Memuat provinsi..." : "Pilih Provinsi"}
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
                        placeholder="Kota / Kabupaten"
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
                        aria-label="Kota atau Kabupaten"
                      >
                        <option value="">
                          {!loc.prov
                            ? "Pilih provinsi dulu"
                            : kotas.loading
                              ? "Memuat kota..."
                              : "Pilih Kota / Kabupaten"}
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
                        placeholder="Kecamatan"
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
                        aria-label="Kecamatan"
                      >
                        <option value="">
                          {!loc.kota
                            ? "Pilih kota dulu"
                            : kecs.loading
                              ? "Memuat kecamatan..."
                              : "Pilih Kecamatan"}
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
                      placeholder="Kode Pos (5 digit)"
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
                    <span>Simpan alamat ini di akun saya untuk checkout berikutnya</span>
                  </label>
                )}
                <h3 className="text-xs font-bold tracking-widest mt-8 mb-3">
                  KURIR PENGIRIMAN
                </h3>
                {!addressReady ? (
                  <p className="text-sm text-neutral-500 border border-dashed border-neutral-400 p-4">
                    Pilih Provinsi, Kota, dan Kecamatan untuk melihat tarif ongkir
                    ke alamatmu.
                  </p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-neutral-500">
                      Berat paket ± {(totalWeight / 1000).toFixed(2)} kg (dihitung{" "}
                      {billableKg} kg). Tarif berupa estimasi; bila ada selisih
                      dengan tarif resmi kurir, admin akan konfirmasi lewat
                      WhatsApp.
                    </p>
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
                              {c.available
                                ? `Estimasi ${c.est}`
                                : c.note}
                            </span>
                          </span>
                        </span>
                        {c.available && (
                          <span className="text-sm font-bold text-right">
                            {(c.subsidy > 0 || biaya.free) && (
                              <span className="block text-xs font-normal text-neutral-400 line-through">
                                {rp(c.base)}
                              </span>
                            )}
                            {biaya.free ? "Rp0" : rp(c.fee)}
                            {biaya.free ? (
                              <span className="block text-[11px] font-bold text-[#4a4f3a]">
                                GRATIS ONGKIR
                              </span>
                            ) : (
                              c.subsidy > 0 && (
                                <span className="block text-[11px] font-bold text-[#4a4f3a]">
                                  Subsidi {rp(c.subsidy)}
                                </span>
                              )
                            )}
                          </span>
                        )}
                      </label>
                    ))}
                  </div>
                )}
                {errs.kurir && (
                  <p className="text-xs text-red-700 mt-1">{errs.kurir}</p>
                )}

                <h3 className="text-xs font-bold tracking-widest mt-8 mb-3">
                  METODE PEMBAYARAN
                </h3>
                <div className="space-y-2">
                  {[
                    ["qris", "QRIS (Instant Scan)"],
                    ["bank", "Transfer Bank Manual"],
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
                    <div className="flex justify-center">
                      <QR />
                    </div>
                    <div className="mt-3 text-sm font-bold">
                      Scan QRIS a.n. INYATIGA
                    </div>
                    <div className="text-2xl font-black mt-1">
                      {addressReady ? rp(total) : "—"}
                    </div>
                    {addressReady && <KodeUnikNote kode={biaya.kode} />}
                    {!addressReady && (
                      <p className="text-xs text-neutral-500">
                        Lengkapi alamat dan pilih kurir untuk melihat total bayar.
                      </p>
                    )}
                    <ol className="text-xs text-neutral-600 mt-3 text-left list-decimal pl-5 space-y-1">
                      <li>
                        Buka aplikasi e-wallet atau mobile banking yang
                        mendukung QRIS.
                      </li>
                      <li>
                        Scan kode QR di atas dan pastikan nominal sesuai total
                        bayar.
                      </li>
                      <li>
                        Simpan bukti pembayaran, lalu kirim lewat WhatsApp setelah
                        konfirmasi pesanan.
                      </li>
                    </ol>
                    <p className="text-[11px] text-neutral-400 mt-3">
                      *QR ini hanya placeholder. Ganti dengan QRIS asli INYATIGA.
                    </p>
                  </div>
                )}
                {pay === "bank" && (
                  <div className="mt-4 bg-white border border-neutral-300 p-5">
                    <div className="text-xs text-neutral-500">Bank</div>
                    <div className="font-bold">{BANK.bank}</div>
                    <div className="text-xs text-neutral-500 mt-3">
                      No. Rekening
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
                        {copied ? "Tersalin!" : "Salin No. Rekening"}
                      </button>
                    </div>
                    <div className="text-xs text-neutral-500 mt-3">
                      Atas Nama
                    </div>
                    <div className="font-bold">{BANK.nama}</div>
                    <div className="mt-4 pt-3 border-t border-neutral-200 text-sm">
                      Total transfer:{" "}
                      <b>{addressReady ? rp(total) : "— (lengkapi alamat dulu)"}</b>
                    </div>
                    {addressReady && <KodeUnikNote kode={biaya.kode} />}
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
                    <div className="flex justify-between text-[#4a4f3a] font-bold">
                      <span>Voucher {voucher.kode}</span>
                      <span>−{rp(voucher.diskon)}</span>
                    </div>
                  )}
                  {selectedCourier ? (
                    <>
                      <div className="flex justify-between">
                        <span>Ongkir ({selectedCourier.label})</span>
                        <span>{rp(selectedCourier.base)}</span>
                      </div>
                      {biaya.subsidy > 0 && (
                        <div className="flex justify-between text-[#4a4f3a] font-bold">
                          <span>{biaya.free ? "Gratis Ongkir" : "Subsidi Ongkir"}</span>
                          <span>−{rp(biaya.subsidy)}</span>
                        </div>
                      )}
                      {biaya.kode > 0 && (
                        <div className="flex justify-between">
                          <span>Kode unik pembayaran</span>
                          <span>+{rp(biaya.kode)}</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex justify-between text-neutral-500">
                      <span>Ongkir</span>
                      <span>Pilih alamat dulu</span>
                    </div>
                  )}
                  <div className="flex justify-between font-black text-lg pt-1">
                    <span>Total</span>
                    <span>{rp(total)}</span>
                  </div>
                </div>
                <p className="text-xs text-neutral-500 mt-4">
                  Dengan menekan Konfirmasi Pesanan, kamu menyetujui{" "}
                  <a
                    href="/syarat-ketentuan"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-bold text-neutral-700"
                  >
                    Syarat &amp; Ketentuan
                  </a>{" "}
                  INYATIGA, termasuk kewajiban membayar sesuai nominal dengan kode unik.
                </p>
                {errs.stok && (
                  <p className="text-sm text-red-700 mt-4 font-bold">{errs.stok}</p>
                )}
                <Btn
                  onClick={confirm}
                  disabled={checking || vBusy || !cart.length}
                  className="w-full mt-6 bg-black text-white"
                >
                  {checking
                    ? "MEMERIKSA…"
                    : vBusy
                      ? "MENGHITUNG VOUCHER…"
                      : "KONFIRMASI PESANAN"}
                </Btn>
              </>
            ) : (
              <div className="py-6">
                <div className="text-xs tracking-[0.3em] text-neutral-500">
                  PESANAN DITERIMA
                </div>
                <h2 className="text-3xl font-black mt-1">{order.no}</h2>
                <p className="text-sm text-neutral-600 mt-2">
                  Terima kasih, {order.form.nama}! Selesaikan pembayaran lalu
                  kirim bukti lewat WhatsApp agar pesanan segera kami proses.
                  {(user?.email || order.form.email) &&
                    ` Rincian pesanan juga dikirim ke ${user?.email || order.form.email}.`}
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
                    <span>Ongkir ({order.courier})</span>
                    <span>{rp(order.ongkirBase)}</span>
                  </div>
                  {order.subsidy > 0 && (
                    <div className="flex justify-between text-[#4a4f3a] font-bold">
                      <span>{order.gratisOngkir ? "Gratis Ongkir" : "Subsidi Ongkir"}</span>
                      <span>−{rp(order.subsidy)}</span>
                    </div>
                  )}
                  {order.diskon > 0 && (
                    <div className="flex justify-between text-[#4a4f3a] font-bold">
                      <span>Voucher {order.voucher}</span>
                      <span>−{rp(order.diskon)}</span>
                    </div>
                  )}
                  {order.kodeUnik > 0 && (
                    <div className="flex justify-between">
                      <span>Kode unik pembayaran</span>
                      <span>+{rp(order.kodeUnik)}</span>
                    </div>
                  )}
                  <div className="text-xs text-neutral-500 pt-1">
                    Dikirim ke: {order.form.alamat}, {order.alamatLengkap.kecamatan},{" "}
                    {order.alamatLengkap.kota}, {order.alamatLengkap.provinsi}{" "}
                    {order.form.kodePos}
                  </div>
                  <div className="flex justify-between font-black text-lg">
                    <span>Total Bayar</span>
                    <span>{rp(order.total)}</span>
                  </div>
                  <KodeUnikNote kode={order.kodeUnik} />
                  <div className="text-xs text-neutral-500 pt-1">
                    Metode:{" "}
                    {order.pay === "qris"
                      ? "QRIS"
                      : `Transfer ${BANK.bank} ${BANK.no} a.n. ${BANK.nama}`}
                  </div>
                </div>
                <a
                  href={waLink(order)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block text-center mt-6 px-5 py-3 text-sm font-bold bg-[#4a4f3a] text-white"
                >
                  KIRIM BUKTI TRANSFER VIA WHATSAPP
                </a>
                <button
                  type="button"
                  onClick={closeAll}
                  className="block mx-auto mt-4 text-sm underline"
                >
                  Kembali ke toko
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
