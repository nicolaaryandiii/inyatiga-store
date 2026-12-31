import { useState, useMemo, useEffect, useRef } from "react";
import { buildDynamicQris, qrSvg } from "./qris.js";
import Pembuka from "./Pembuka.jsx";
import { PACKING_GRAM, PICKUP_OPTION, getShippingOptions, hitungBiaya } from "./katalog.js";
import { sambutCart, tenang, terbangKeCart } from "./keCart.js";
import { BarisCart, FotoBaris, KendaliJumlah, LAMA_PERGI } from "./BarisCart.jsx";
import PilihBahasa from "./PilihBahasa.jsx";
import { tr, trData, useBahasa } from "./bahasa.js";
import { API_URL, KATALOG_AWAL, katalogTersimpan, muatKatalog } from "./toko.js";

const rp = (n) => "Rp" + n.toLocaleString("id-ID");
const WA = "628115512003";
const WA_TAMPIL = "0811-5512-003";
const waHref = (teks) =>
  `https://wa.me/${WA}${teks ? `?text=${encodeURIComponent(teks)}` : ""}`;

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

const EMPTY_LOC = { prov: null, kota: null, kec: null };

// Menu kategori hanya untuk kategori yang punya produk tampil
const URUTAN_KATEGORI = ["Headwear", "Apparel", "Accessories"];
const kategoriDari = (produk) => {
  const ada = [...new Set(produk.map((p) => p.cat))];
  return ["All", ...URUTAN_KATEGORI.filter((c) => ada.includes(c)), ...ada.filter((c) => !URUTAN_KATEGORI.includes(c))];
};

// Routing sederhana tanpa library: "/" = katalog, "/produk/<slug>" = halaman produk
function parseRoute() {
  const m = window.location.pathname.match(/^\/produk\/([a-z0-9-]+)\/?$/);
  return m ? { page: "produk", slug: m[1] } : { page: "home" };
}

// Palet Black Orchid (tailwind.config.js). Tombol utama selalu magenta dengan teks putih murni.
const BTN_PRIMARY =
  "bg-magenta text-[#fff] font-bold border border-magenta hover:bg-ungu hover:border-ungu";
const BTN_OUTLINE = "border border-black hover:bg-black hover:text-white";

/* =====================================================================
   SERVER TOKO (Cloudflare Worker + database D1, kodenya di folder backend/)
   Alamat ini juga harus ada di "connect-src" pada vercel.json.
   ===================================================================== */

// POST text/plain = tanpa preflight CORS. Selalu mengembalikan objek {ok, ...}.
async function api(data, batasMs = 20000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), batasMs);
  try {
    const res = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(data),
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

// Data order untuk server. Harga, ongkir, dan diskon dihitung ulang di server;
// `total` dikirim hanya untuk memastikan pembeli melihat angka yang sama.
const dataOrder = (o) => ({
  action: "pesan",
  nama: o.form.nama,
  wa: o.form.wa,
  email: o.form.email || "",
  alamat: o.form.alamat,
  kecamatan: o.alamatLengkap.kecamatan,
  kota: o.alamatLengkap.kota,
  provinsi: o.alamatLengkap.provinsi,
  kodePos: o.form.kodePos,
  itemsData: o.items.map((i) => ({ id: i.id, size: i.size, qty: i.qty })),
  kurir: o.courier,
  metode: o.pay === "qris" ? "QRIS" : `Transfer ${o.bank.bank}`,
  voucher: o.voucher || "",
  kodeUnik: o.kodeUnik,
  total: o.total,
  sesi: o.sesi || "",
});

function pesanOrder(r) {
  switch (r.error) {
    case "pending":
      return tr(`You already have 3 unpaid orders with this WhatsApp number. Please pay or cancel one first via WhatsApp ${WA_TAMPIL}.`, `Sudah ada 3 pesanan yang belum dibayar dengan nomor WhatsApp ini. Bayar atau batalkan salah satunya dulu lewat WhatsApp ${WA_TAMPIL}.`);
    case "rate":
      return tr("Too many orders right now. Please try again in a few minutes.", "Pesanan sedang terlalu ramai. Coba lagi beberapa menit lagi.");
    case "harga":
    case "produk":
    case "kurir":
      return tr("Prices or products have just been updated. Please check your cart and the total, then confirm again.", "Harga atau produk baru saja diperbarui. Cek lagi keranjang dan totalnya, lalu konfirmasi ulang.");
    case "alamat":
      return tr("Please check your shipping address.", "Cek lagi alamat pengirimanmu.");
    case "wa_tidak_valid":
      return tr("Invalid WhatsApp number.", "Nomor WhatsApp tidak valid.");
    case "jaringan":
    case "respons":
      return tr(`We couldn't confirm your order. Check your connection and press the button again; you won't be charged or ordered twice. Still stuck? WhatsApp ${WA_TAMPIL}.`, `Pesananmu belum bisa dipastikan. Cek koneksi lalu tekan tombolnya lagi; pesanan dan tagihan tidak akan dobel. Masih gagal? WhatsApp ${WA_TAMPIL}.`);
    default:
      return tr(`Something went wrong and your order wasn't placed. Please try again or WhatsApp ${WA_TAMPIL}.`, `Terjadi kesalahan dan pesananmu belum masuk. Coba lagi atau hubungi WhatsApp ${WA_TAMPIL}.`);
  }
}

/* =====================================================================
   STOK PRODUK
   Peta stok: { "idProduk|ukuran": sisa }. Jika stok gagal dimuat atau
   produk/ukuran tidak dilacak, dianggap tidak dibatasi (server tetap memeriksa).
   ===================================================================== */
const STOCK_LOW = 3; // tampilkan "Sisa N" bila sisa <= angka ini
const stockKey = (id, size) => `${id}|${size}`;

/* =====================================================================
   AKUN PELANGGAN (daftar / masuk) — tersimpan di database server toko.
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

const apiAkun = (action, data = {}) => api({ action, ...data });

function pesanAkun(r) {
  switch (r && r.error) {
    case "email_terdaftar":
      return tr("This email is already registered. Please sign in.", "Email ini sudah terdaftar. Silakan masuk.");
    case "login_salah":
      return tr("Incorrect email or password.", "Email atau kata sandi salah.");
    case "terkunci":
      return tr(`Too many attempts. Try again in ${r.menit || 15} minutes.`, `Terlalu banyak percobaan. Coba lagi dalam ${r.menit || 15} menit.`);
    case "kode_salah":
      return tr("The code is incorrect or has expired.", "Kodenya salah atau sudah kedaluwarsa.");
    case "terlalu_banyak":
      return tr("Sign-ups are full right now. Please try again tomorrow.", "Pendaftaran sedang penuh. Silakan coba lagi besok.");
    case "email_tidak_valid":
      return tr("Invalid email format.", "Format email tidak valid.");
    case "wa_tidak_valid":
      return tr("Invalid WhatsApp number.", "Nomor WhatsApp tidak valid.");
    case "jaringan":
    case "respons":
      return tr("Can't reach the server. Check your connection and try again.", "Server tidak bisa dihubungi. Cek koneksimu lalu coba lagi.");
    default:
      return tr("Something went wrong. Please try again.", "Terjadi kesalahan. Silakan coba lagi.");
  }
}

/* =====================================================================
   GRATIS ONGKIR & KODE UNIK PEMBAYARAN
   - Subtotal produk di atas toko.gratisMin => ongkir Rp0 untuk semua provinsi
     (tarif kurir tetap dicatat sebagai subsidi yang ditanggung INYATIGA).
   - Kode unik 1-99 ditambahkan ke total supaya mutasi rekening mudah dicocokkan.
   ===================================================================== */
function acakKodeUnik() {
  try {
    const a = new Uint32Array(1);
    crypto.getRandomValues(a);
    return (a[0] % 99) + 1;
  } catch (_) {
    return Math.floor(Math.random() * 99) + 1;
  }
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

// Cek voucher ke server
async function cekVoucherApi(kode, subtotal, wa) {
  const r = await api({ action: "voucher", kode, subtotal, wa: wa || "" }, 15000);
  return r.pesan || r.ok ? r : { ...r, pesan: tr("Can't reach the server. Please try again.", "Server tidak bisa dihubungi. Silakan coba lagi.") };
}

function Img({ p, big, src }) {
  const ratio = big ? "aspect-square" : "aspect-[4/5]";
  const url = src || p.img || (p.images && p.images[0]);
  if (url) {
    return (
      <div className={`cahaya-produk relative w-full ${ratio} overflow-hidden`}>
        <img
          src={url}
          alt={p.name || "INYATIGA"}
          loading="lazy"
          // Foto JPG tidak tembus pandang, jadi tampil penuh tanpa cahaya di belakangnya
          className={`w-full h-full object-contain ${/\.jpe?g($|\?)/i.test(url) ? "" : "foto-lepas-latar"}`}
        />
      </div>
    );
  }
  // Placeholder sampai foto produk tersedia
  return (
    <div
      className={`relative w-full ${ratio} flex items-center justify-center cahaya-produk overflow-hidden`}
    >
      <img
        src="/logo-inya-gelap.svg"
        alt=""
        aria-hidden="true"
        className="w-2/3 opacity-30 grayscale"
      />
      {big && (
        <span className="absolute bottom-3 left-3 font-mono text-[10px] tracking-widest text-pink">
          {tr("PHOTO COMING SOON", "FOTO SEGERA HADIR")}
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
    // min-w-0: tanpa ini deretan foto kecil melebarkan halaman produk melewati layar HP
    <div className="min-w-0">
      <div className="relative" data-galeri>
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
              aria-label={tr("Previous photo", "Foto sebelumnya")}
              className="hidden md:flex absolute left-2 top-1/2 -translate-y-1/2 w-10 h-10 items-center justify-center text-2xl text-[#F8EFF4] hover:text-pink"
            >
              ‹
            </button>
            <button
              onClick={() => ke(i + 1)}
              aria-label={tr("Next photo", "Foto berikutnya")}
              className="hidden md:flex absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 items-center justify-center text-2xl text-[#F8EFF4] hover:text-pink"
            >
              ›
            </button>
            <div className="absolute bottom-3 right-3 font-mono text-[11px] tracking-widest text-pink">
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
              aria-label={tr(`Photo ${k + 1}`, `Foto ${k + 1}`)}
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
        className="mx-auto w-full max-w-[320px] h-auto bg-[#fff]"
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
        aria-label={`QRIS ${QRIS_NAMA}, ${tr("amount", "nominal")} ${rp(amount)}`}
        className="mx-auto w-full max-w-[320px] h-auto bg-[#fff]"
        shapeRendering="crispEdges"
      >
        <rect width={qr.size} height={qr.size} fill="#fff" />
        <path d={qr.path} fill="#000" />
      </svg>
      <button
        type="button"
        onClick={simpan}
        className="inline-block mt-2 text-xs underline underline-offset-4 hover:text-magenta-tua"
      >
        {tr("Save this QR as an image (to pay from the same phone)", "Simpan QR ini sebagai gambar (untuk bayar dari HP yang sama)")}
      </button>
    </div>
  );
}

function KodeUnikNote({ kode }) {
  if (!kode) return null;
  const dua = String(kode).padStart(2, "0");
  return (
    <div className="mt-3 border border-black bg-pink p-3 text-left text-xs leading-relaxed text-black">
      {tr(
        <>
          <b>UNIQUE CODE REQUIRED.</b> This amount includes the unique code <b>{dua}</b> in the last 2 digits. Pay the <b>EXACT</b> amount shown above (don't round it) so we can verify your payment and process your order quickly.
        </>,
        <>
          <b>KODE UNIK WAJIB DIBAYAR.</b> Jumlah ini sudah termasuk kode unik <b>{dua}</b> di 2 angka terakhir. Bayar <b>PERSIS</b> sejumlah yang tertera di atas (jangan dibulatkan) supaya pembayaranmu cepat kami cek dan pesananmu segera diproses.
        </>
      )}
    </div>
  );
}

// Keterangan stok kecil di bawah ukuran
function StockNote({ sisa, habis }) {
  if (habis)
    return (
      <div className="font-mono text-[11px] tracking-widest text-magenta-tua mt-3">
        {tr("SOLD OUT", "HABIS")}
      </div>
    );
  if (sisa <= STOCK_LOW)
    return (
      <div className="font-mono text-[11px] tracking-widest text-magenta-tua mt-3">
        {tr("ONLY", "SISA")} {sisa} {tr("LEFT", "")}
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

const STATUS_PEMBELI = {
  "Menunggu Pembayaran": "Awaiting payment",
  Lunas: "Paid",
  Dikemas: "Packing",
  Dikirim: "Shipped",
  Selesai: "Completed",
  Batal: "Cancelled",
};
const MIDTRANS_KEY = "inyatiga_midtrans";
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
  weight: p.weight,
});

function App() {
  const bahasa = useBahasa(); // seluruh toko digambar ulang saat bahasa diganti
  const [cat, setCat] = useState("All");
  // Katalog dari server; null sampai pertama kali termuat
  const [katalog, setKatalog] = useState(katalogTersimpan);
  const [segar, setSegar] = useState(false); // sudah pernah mencoba memuat dari server
  const { produk: produkTampil, toko } = katalog || KATALOG_AWAL;
  // Keranjang tersimpan di browser agar tidak hilang saat halaman dimuat ulang.
  // Yang disimpan hanya produk, ukuran, dan jumlah; nama dan harga selalu dari katalog terbaru.
  const [isiCart, setCart] = useState(() => {
    try {
      const raw = JSON.parse(lsGet(CART_KEY) || "[]");
      if (!Array.isArray(raw)) return [];
      return raw
        .filter((i) => i && Number.isInteger(i.id) && typeof i.size === "string")
        .map(({ id, size, qty }) => ({
          key: id + "-" + size,
          id,
          size,
          qty: Math.max(1, Math.min(99, Math.floor(Number(qty) || 1))),
        }));
    } catch (_) {
      return [];
    }
  });
  const cart = useMemo(
    () =>
      isiCart
        .map((i) => {
          const p = produkTampil.find((x) => x.id === i.id);
          return p && p.sizes.includes(i.size) ? itemKeranjang(p, i.size, i.qty) : null;
        })
        .filter(Boolean),
    [isiCart, produkTampil]
  );
  useEffect(() => {
    lsSet(
      CART_KEY,
      isiCart.length
        ? JSON.stringify(isiCart.map(({ id, size, qty }) => ({ id, size, qty })))
        : null
    );
  }, [isiCart]);
  const [cartOpen, setCartOpen] = useState(false);
  const [route, setRoute] = useState(parseRoute);
  useEffect(() => {
    const onPop = () => setRoute(parseRoute());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const produk =
    route.page === "produk" ? produkTampil.find((p) => p.slug === route.slug) || null : null;
  useEffect(() => {
    document.title = produk
      ? `${produk.name} | INYATIGA`
      : tr("INYATIGA | Road & Trail Running Gear", "INYATIGA | Perlengkapan Lari Road & Trail");
  }, [produk?.name, bahasa]);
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
  // Midtrans Sandbox: hanya hidup di deployment Preview (lihat api/midtrans.js)
  const [midtrans, setMidtrans] = useState(false);
  useEffect(() => {
    let batal = false;
    const baca = (u) => fetch(u).then((x) => x.json()).catch(() => null);
    baca("/api/midtrans").then((j) => {
      if (batal || j?.aktif !== true) return;
      setMidtrans(true);
      setPay("midtrans");
      // Kembali dari halaman bayar Midtrans
      const no = new URLSearchParams(window.location.search).get("order_id");
      let simpan = null;
      try {
        simpan = JSON.parse(window.sessionStorage.getItem(MIDTRANS_KEY));
      } catch (_) {}
      if (!no || simpan?.no !== no) return;
      window.history.replaceState(null, "", window.location.pathname);
      baca(`/api/midtrans?no=${encodeURIComponent(no)}`).then((st) => {
        if (batal) return;
        const lunas = ["settlement", "capture"].includes(st?.status);
        if (lunas) setCart([]);
        setOrder({ ...simpan, lunas });
        setCheckout(true);
      });
    });
    return () => {
      batal = true;
    };
  }, []);
  const [order, setOrder] = useState(null);
  const [copied, setCopied] = useState(false);
  const [stock, setStock] = useState(null);
  const [checking, setChecking] = useState(false);
  const kunciOrder = useRef({});

  const refreshStock = async () => {
    const k = await muatKatalog();
    if (k) {
      setKatalog(k);
      setStock(k.stok);
    } else setKatalog((lama) => lama || KATALOG_AWAL);
    setSegar(true);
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

  // Riwayat pesanan, dimuat setiap halaman akun dibuka. null = memuat
  const [riwayat, setRiwayat] = useState(null);
  const lihatAkun = akunOpen && akunMode === "profil" && !!user;
  useEffect(() => {
    if (!lihatAkun) return;
    let batal = false;
    setRiwayat(null);
    apiAkun("pesanan_saya", { sesi }).then((r) => {
      if (!batal) setRiwayat(r.ok ? r.pesanan : "gagal");
    });
    return () => {
      batal = true;
    };
  }, [lihatAkun, user?.verified]);

  // Sisa stok satu ukuran; Infinity = tidak dibatasi / belum diketahui
  const left = (id, size) => {
    const v = stock ? stock[stockKey(id, size)] : undefined;
    return typeof v === "number" ? v : Infinity;
  };
  const soldOut = (p, size) => left(p.id, size) <= 0;
  const allOut = (p) => p.sizes.every((s) => soldOut(p, s));

  const list = useMemo(
    () => produkTampil.filter((p) => cat === "All" || p.cat === cat),
    [cat, produkTampil]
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
    cart.reduce((s, i) => s + i.weight * i.qty, 0) +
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
          }, toko)
        : []),
      PICKUP_OPTION,
    ],
    [addressReady, loc, billableKg, toko]
  );
  // "Ambil di Toko" hanya terpilih bila dipilih sendiri oleh pembeli
  const selectedCourier =
    options.find((o) => o.id === courier && o.available) ||
    (addressReady ? options.find((o) => o.available && !o.pickup) : null) ||
    null;
  const isPickup = !!selectedCourier?.pickup;
  const siapBayar = !!selectedCourier; // alamat lengkap + kurir, atau Ambil di Toko
  const diskon = voucher ? voucher.diskon : 0;
  const biaya = hitungBiaya({ subtotal, diskon, courier: selectedCourier, kodeUnik: midtrans ? 0 : kodeUnik, gratisMin: toko.gratisMin });
  const ongkir = biaya.ongkir;
  const total = biaya.total;
  const sisaGratis = toko.gratisMin - (subtotal - diskon);

  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(""), 1800);
  };

  // Foto yang masih melayang ke cart: angka di header baru naik saat fotonya sampai
  const [melayang, setMelayang] = useState(0);
  const ikonCartRef = useRef(null);
  const animasiCart = (p, tombol) => {
    try {
      const ikon = ikonCartRef.current;
      const terbang = terbangKeCart({
        gambar: p.img || (p.images && p.images[0]),
        galeri: document.querySelector("[data-galeri]"),
        tombol,
        ikon,
        tiba: () => {
          setMelayang((n) => Math.max(0, n - 1));
          sambutCart(ikonCartRef.current);
        },
      });
      if (terbang) setMelayang((n) => n + 1);
      else sambutCart(ikon);
    } catch (_) {
      /* animasi gagal: barang tetap sudah masuk cart */
    }
  };

  const add = (p, tombol) => {
    const size = sizeOf(p),
      key = p.id + "-" + size;
    const sisa = left(p.id, size);
    if (sisa <= 0) return flash(tr("Sorry, this item is sold out", "Maaf, barang ini sudah habis"));
    const inCart = cart.find((i) => i.key === key)?.qty || 0;
    if (inCart + 1 > sisa) return flash(tr(`Only ${sisa} left in stock`, `Stok tinggal ${sisa}`));
    setCart((c) =>
      c.find((i) => i.key === key)
        ? c.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i))
        : [...c, { key, id: p.id, size, qty: 1 }]
    );
    flash(tr("Added to cart", "Masuk ke keranjang"));
    animasiCart(p, tombol);
  };

  const chg = (key, d) => {
    if (d > 0) {
      const it = cart.find((i) => i.key === key);
      if (it && it.qty + d > left(it.id, it.size))
        return flash(tr(`Only ${left(it.id, it.size)} left in stock`, `Stok tinggal ${left(it.id, it.size)}`));
    }
    setCart((c) =>
      c
        .map((i) => (i.key === key ? { ...i, qty: i.qty + d } : i))
        .filter((i) => i.qty > 0)
    );
  };

  // Barang langsung keluar dari cart; barisnya hanya tertinggal sebentar untuk animasi hilang
  const [pergi, setPergi] = useState([]);
  const del = (key) => {
    const idx = cart.findIndex((i) => i.key === key);
    setCart((c) => c.filter((i) => i.key !== key));
    if (idx < 0 || tenang()) return;
    setPergi((l) => [...l.filter((i) => i.key !== key), { ...cart[idx], idx, pergi: true }]);
    setTimeout(() => setPergi((l) => l.filter((i) => i.key !== key)), LAMA_PERGI);
  };
  const barisCart = [...cart];
  for (const i of pergi) if (!cart.some((x) => x.key === i.key)) barisCart.splice(i.idx, 0, i);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(toko.bank.no);
    } catch (e) {
      const t = document.createElement("textarea");
      t.value = toko.bank.no;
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
    if (!form.nama.trim()) e.nama = tr("Name is required", "Nama wajib diisi");
    if (!/^(\+?62|0)8\d{7,12}$/.test(form.wa.replace(/[\s-]/g, "")))
      e.wa = tr("Invalid WhatsApp number (e.g. 0812xxxxxxx)", "Nomor WhatsApp tidak valid (contoh: 0812xxxxxxx)");
    if (!isPickup) {
      if (form.alamat.trim().length < 10)
        e.alamat = tr("Shipping address is required (street, number, RT/RW)", "Alamat pengiriman wajib diisi (jalan, nomor, RT/RW)");
      if (!loc.prov) e.prov = tr("Select a province", "Pilih provinsi");
      if (!loc.kota?.name?.trim()) e.kota = tr("Select a city/regency", "Pilih kota/kabupaten");
      if (!loc.kec?.name?.trim()) e.kec = tr("Select a district", "Pilih kecamatan");
      if (!/^\d{5}$/.test(form.kodePos.trim()))
        e.kodePos = tr("Postal code must be 5 digits", "Kode pos harus 5 angka");
    }
    if (form.email.trim() && !EMAIL_RE.test(form.email.trim()))
      e.email = tr("Invalid email format", "Format email tidak valid");
    if (!selectedCourier)
      e.kurir = tr("Complete your address and choose a courier, or choose Store Pickup", "Lengkapi alamat dan pilih kurir, atau pilih Ambil di Toko");
    setErrs(e);
    if (Object.keys(e).length) return;

    // Cek ulang voucher tepat sebelum order dibuat
    if (voucher) {
      setChecking(true);
      const rv = await cekVoucherApi(voucher.kode, subtotal, form.wa);
      setChecking(false);
      if (rv.ok && rv.diskon !== voucher.diskon) {
        setVoucher({ ...voucher, diskon: rv.diskon });
        setErrs({ voucher: tr("Your voucher discount has changed. Check the total and confirm again.", "Potongan vouchermu berubah. Cek totalnya lalu konfirmasi lagi.") });
        return;
      }
      if (!rv.ok && rv.error !== "jaringan") {
        setVoucher(null);
        setVMsg(tr(`Voucher ${voucher.kode} removed: ${trData(rv.pesan)}`, `Voucher ${voucher.kode} dilepas: ${trData(rv.pesan)}`));
        setErrs({ voucher: tr("This voucher is no longer valid. Check the total and confirm again.", "Voucher ini tidak berlaku lagi. Cek totalnya lalu konfirmasi lagi.") });
        return;
      }
    }

    const newOrder = {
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
      bank: toko.bank,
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
    if (midtrans) {
      setChecking(true);
      const j = await fetch("/api/midtrans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(dataOrder(newOrder)),
      })
        .then((x) => x.json())
        .catch(() => ({ ok: false, error: "jaringan" }));
      if (!j.ok) {
        setChecking(false);
        setErrs({ stok: pesanOrder(j) });
        return;
      }
      const { sesi: _s, ...aman } = newOrder;
      try {
        window.sessionStorage.setItem(MIDTRANS_KEY, JSON.stringify({ ...aman, no: j.no }));
      } catch (_) {}
      window.location.assign(j.url);
      return;
    }
    // Kunci yang sama dipakai saat mencoba lagi, jadi order tidak pernah tercatat dua kali
    const isi = dataOrder(newOrder);
    const sidik = JSON.stringify(isi);
    if (kunciOrder.current.sidik !== sidik)
      kunciOrder.current = { sidik, kunci: crypto.randomUUID() };
    setChecking(true);
    const r = await api({ ...isi, kunci: kunciOrder.current.kunci }, 30000);
    setChecking(false);
    if (!r.ok) {
      if (r.error === "stok") {
        setStock(r.stok);
        const pesan = cart
          .filter((i) => i.qty > (r.stok[stockKey(i.id, i.size)] ?? Infinity))
          .map((i) => {
            const v = r.stok[stockKey(i.id, i.size)];
            return `${i.name} (${trData(i.size)}): ${v <= 0 ? tr("sold out", "habis") : tr("only ", "sisa ") + v}`;
          })
          .join("; ");
        setErrs({ stok: tr(`Stock has changed: ${pesan}. Please update your cart.`, `Stok berubah: ${pesan}. Sesuaikan dulu isi keranjangmu.`) });
      } else if (r.error === "voucher") {
        setVoucher(null);
        setVMsg(tr(`Voucher ${newOrder.voucher} removed: ${trData(r.pesan)}`, `Voucher ${newOrder.voucher} dilepas: ${trData(r.pesan)}`));
        setErrs({ voucher: tr("This voucher is no longer valid. Check the total and confirm again.", "Voucher ini tidak berlaku lagi. Cek totalnya lalu konfirmasi lagi.") });
      } else {
        setErrs({ stok: pesanOrder(r) });
        if (["harga", "produk", "kurir"].includes(r.error)) refreshStock();
      }
      return;
    }
    setOrder({ ...newOrder, no: r.no });
    refreshStock();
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
    const tanggal = new Date().toLocaleDateString(tr("en-GB", "id-ID"), {
      day: "numeric",
      month: "long",
      year: "numeric",
    });

    const daftarItem = o.items
      .map((i, idx) => {
        const itemTotal = i.price * i.qty;
        return `${idx + 1}. ${i.name} (${trData(i.size)})\n   ${i.qty}x @ ${rp(i.price)} = ${rp(itemTotal)}`;
      })
      .join("\n");

    const metodeBayar =
      o.pay === "qris"
        ? `QRIS ${tr("to", "ke")} ${QRIS_NAMA}`
        : `${tr("Bank transfer", "Transfer bank")} ${o.bank.bank} (${o.bank.no} a.n. ${o.bank.nama})`;

    const pesan = [
      tr("Hi *INYATIGA* team, I'd like to confirm my order:", "Halo tim *INYATIGA*, saya mau konfirmasi pesanan:"),
      "",
      `*${tr("Order No.", "No. Pesanan")}:* ${o.no}`,
      `*${tr("Date", "Tanggal")}:* ${tanggal}`,
      "",
      tr("*RECIPIENT DETAILS*", "*DATA PENERIMA*"),
      `${tr("Name", "Nama")}: ${o.form.nama}`,
      `WhatsApp: ${o.form.wa}`,
      ...(o.pickup
        ? [
            tr("Delivery: *STORE PICKUP*", "Pengiriman: *AMBIL DI TOKO*"),
            tr("Please share the pickup address and time.", "Mohon info alamat dan waktu pengambilannya."),
          ]
        : [
            `${tr("Address", "Alamat")}: ${o.form.alamat}`,
            `${tr("District", "Kecamatan")}: ${o.alamatLengkap.kecamatan}`,
            `${tr("City/Regency", "Kota/Kabupaten")}: ${o.alamatLengkap.kota}`,
            `${tr("Province", "Provinsi")}: ${o.alamatLengkap.provinsi}`,
            `${tr("Postal code", "Kode pos")}: ${o.form.kodePos}`,
          ]),
      "",
      tr("*ORDER DETAILS*", "*RINCIAN PESANAN*"),
      daftarItem,
      "",
      tr("*PAYMENT SUMMARY*", "*RINCIAN PEMBAYARAN*"),
      `${tr("Product subtotal", "Subtotal produk")}: ${rp(o.subtotal)}`,
      ...(o.pickup
        ? [`${tr("Delivery", "Pengiriman")}: ${trData(o.courier)} (${tr("no shipping fee", "tanpa ongkir")})`]
        : [
            `${tr("Weight (est.)", "Berat (perkiraan)")}: ${(o.beratGram / 1000).toFixed(2)} kg`,
            `${tr("Courier", "Kurir")} (${trData(o.courier)}): ${rp(o.ongkirBase)}`,
          ]),
      ...(o.subsidy > 0
        ? [`${o.gratisOngkir ? tr("FREE SHIPPING", "GRATIS ONGKIR") : tr("Shipping subsidy", "Subsidi ongkir")}: -${rp(o.subsidy)}`]
        : []),
      `${tr("Shipping paid", "Ongkir dibayar")}: ${rp(o.ongkir)}`,
      ...(o.diskon > 0 ? [`Voucher ${o.voucher}: -${rp(o.diskon)}`] : []),
      ...(o.kodeUnik > 0 ? [`${tr("Unique code", "Kode unik")}: +${rp(o.kodeUnik)}`] : []),
      `*${tr("TOTAL TO PAY", "TOTAL BAYAR")}: ${rp(o.total)}* (${tr("includes the unique code; please pay this exact amount", "sudah termasuk kode unik; mohon dibayar persis")})`,
      "",
      `${tr("Payment method", "Metode pembayaran")}: ${metodeBayar}`,
      tr("Status: Awaiting verification (proof of payment attached)", "Status: Menunggu verifikasi (bukti pembayaran terlampir)"),
      "",
      tr("Thank you!", "Terima kasih!"),
    ].join("\n");

    return `https://wa.me/${WA}?text=${encodeURIComponent(pesan)}`;
  };

  // --- Voucher ---
  const pasangVoucher = async () => {
    const kode = vInput.trim().toUpperCase();
    if (!kode) return setVMsg(tr("Enter a voucher code.", "Masukkan kode voucher."));
    setVBusy(true);
    setVMsg("");
    const r = await cekVoucherApi(kode, subtotal, form.wa);
    setVBusy(false);
    if (r.ok) {
      setVoucher({ kode: r.kode, diskon: r.diskon, deskripsi: r.deskripsi || "" });
      setVInput("");
    } else {
      setVMsg(trData(r.pesan) || tr("Invalid voucher code.", "Kode voucher tidak valid."));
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
        setVMsg(tr(`Voucher ${voucher.kode} removed: ${trData(r.pesan)}`, `Voucher ${voucher.kode} dilepas: ${trData(r.pesan)}`));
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
      flash(tr("Signed in", "Berhasil masuk"));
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
    flash(tr("You've signed out", "Kamu sudah keluar"));
  };

  const submitAkun = async () => {
    setAerr("");
    setAinfo("");
    const email = af.email.trim().toLowerCase();
    if (akunMode !== "profil" && !EMAIL_RE.test(email))
      return setAerr(tr("Invalid email format.", "Format email tidak valid."));
    if (akunMode === "daftar") {
      if (af.nama.trim().length < 2) return setAerr(tr("Name is required.", "Nama wajib diisi."));
      if (!/^(\+?62|0)8\d{7,12}$/.test(af.wa.replace(/[\s-]/g, "")))
        return setAerr(tr("Invalid WhatsApp number (e.g. 0812xxxxxxx).", "Nomor WhatsApp tidak valid (contoh: 0812xxxxxxx)."));
    }
    if (akunMode === "daftar" || akunMode === "reset") {
      if (af.pass.length < 8) return setAerr(tr("Password must be at least 8 characters.", "Kata sandi minimal 8 karakter."));
      if (af.pass !== af.pass2) return setAerr(tr("Passwords don't match.", "Kata sandinya tidak sama."));
    }
    if (akunMode === "masuk" && !af.pass) return setAerr(tr("Enter your password.", "Masukkan kata sandimu."));
    if (akunMode === "reset" && !/^\d{6}$/.test(af.kode.trim()))
      return setAerr(tr("The code has 6 digits.", "Kodenya terdiri dari 6 angka."));

    setAbusy(true);
    try {
      if (akunMode === "lupa") {
        const r = await apiAkun("lupa", { email });
        if (r.ok) {
          setAkunMode("reset");
          setAinfo(tr("If the email is registered, a 6-digit code has been sent. Check your spam folder too.", "Kalau emailnya terdaftar, kode 6 angka sudah dikirim. Cek juga folder spam."));
        } else setAerr(pesanAkun(r));
        return;
      }
      let pass;
      try {
        pass = await hashPassword(email, af.pass);
      } catch (_) {
        return setAerr(tr("Your browser doesn't support secure sign-up. Please try another browser.", "Browsermu belum mendukung pendaftaran yang aman. Coba pakai browser lain."));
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
      flash(tr("Email already verified", "Email sudah terverifikasi"));
    } else if (r.ok && r.terkirim) flash(tr("Verification link sent to your email", "Link verifikasi sudah dikirim ke emailmu"));
    else if (r.ok) flash(tr("A link was just sent. Check your inbox/spam, or try again in 10 minutes.", "Link baru saja dikirim. Cek kotak masuk/spam, atau coba lagi 10 menit lagi."));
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
      flash(tr("Saved address removed", "Alamat tersimpan sudah dihapus"));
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
    <svg ref={ikonCartRef} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="M6 7h12l-1 13H7L6 7z" />
      <path d="M9 7a3 3 0 016 0" />
    </svg>
  );
  const navKategori = (cls) =>
    kategoriDari(katalog ? produkTampil : []).map((c) => (
      <button
        key={c}
        onClick={() => bukaKategori(c)}
        className={`${cls} uppercase border-b-2 ${
          route.page === "home" && cat === c
            ? "border-magenta font-bold"
            : "border-transparent hover:border-black"
        }`}
      >
        {trData(c)}
      </button>
    ));
  // Pembuka hanya di beranda "All"; halaman kategori langsung ke katalog
  const pembuka = route.page === "home" && cat === "All";
  const JudulKatalog = pembuka ? "h2" : "h1";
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
        <span className={`absolute top-3 left-3 font-mono text-[10px] md:text-[11px] tracking-widest text-pink uppercase transition-opacity ${p.hover ? "group-hover:opacity-0" : ""}`}>
          {trData(p.cat)}
        </span>
        {allOut(p) && (
          <span className="absolute bottom-3 left-3 border border-black bg-white px-2 py-1 font-mono text-[10px] md:text-[11px] tracking-widest">
            {tr("SOLD OUT", "HABIS")}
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
      <div className="gelap min-h-screen bg-white text-black">
      <div className="bg-ungu text-[#F8EFF4] text-[10px] md:text-[11px] font-bold tracking-[0.2em] text-center px-4 py-2 uppercase">
        {tr("Free shipping across Indonesia on orders over", "Gratis ongkir ke seluruh Indonesia untuk belanja di atas")} {rp(toko.gratisMin)}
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
            aria-label={tr("INYATIGA, go to home", "INYATIGA, ke beranda")}
          >
            <img
              src="/logo-inya-gelap.svg"
              alt="INYA"
              width="1339"
              height="191"
              className="h-[22px] md:h-[26px] w-auto"
            />
          </a>
          <nav className="hidden md:flex items-center gap-8 text-[12px] tracking-[0.18em] uppercase">
            {navKategori("py-1")}
            <a href="#kontak" className="py-1 border-b-2 border-transparent hover:border-black">
              {tr("Help", "Bantuan")}
            </a>
          </nav>
          <div className="flex items-center gap-1 md:gap-3 text-[12px] tracking-[0.12em] uppercase">
            <PilihBahasa className="hidden md:flex mr-1" />
            <button
              onClick={() => openAkun("masuk")}
              className="flex items-center gap-2 p-2 uppercase hover:text-magenta-tua"
              aria-label={tr("Account", "Akun")}
            >
              {ikonAkun}
              <span className="hidden lg:inline max-w-[120px] truncate">
                {user ? `${tr("Hi", "Hai")}, ${(user.nama || "").split(" ")[0]}` : tr("Sign in", "Masuk")}
              </span>
            </button>
            <button
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-2 p-2 font-bold uppercase hover:text-magenta-tua"
              aria-label={tr(`Cart, ${count} items`, `Keranjang, ${count} barang`)}
            >
              {ikonCart}
              <span>
                <span className="hidden sm:inline md:hidden lg:inline">{tr("Cart", "Keranjang")} </span>({Math.max(0, count - melayang)})
              </span>
            </button>
          </div>
        </div>
        <div className="md:hidden flex items-center justify-between gap-4 px-4 pb-2">
          <nav className="flex min-w-0 gap-6 overflow-x-auto text-[11px] tracking-[0.18em] uppercase [scrollbar-width:none]">
            {navKategori("py-1 shrink-0")}
          </nav>
          <PilihBahasa className="flex shrink-0" />
        </div>
      </header>

      {pembuka && <Pembuka />}

      {route.page === "home" && (
        <main id="katalog" className="scroll-mt-24 md:scroll-mt-20 max-w-7xl mx-auto px-4 md:px-8 pt-8 md:pt-12 pb-20">
          <JudulKatalog className="font-judul text-2xl md:text-4xl leading-tight mb-8">
            {cat === "All" ? tr("All Products", "Semua Produk") : trData(cat)}{" "}
            {katalog && <span className="text-magenta">{list.length}</span>}
          </JudulKatalog>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-8 gap-y-12 md:gap-y-16">
            {katalog
              ? list.map(kartuProduk)
              : [1, 2, 3, 4].map((n) => (
                  <div key={n} aria-hidden="true" className="animate-pulse">
                    <div className="aspect-[4/5] bg-neutral-100" />
                    <div className="mt-4 h-3 w-3/4 bg-neutral-100" />
                  </div>
                ))}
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
                {tr("Home", "Beranda")}
              </a>
              <span className="mx-2">/</span>
              <button onClick={() => bukaKategori(produk.cat)} className="uppercase hover:text-black">
                {trData(produk.cat)}
              </button>
            </nav>
            <div className="grid md:grid-cols-[1.3fr_1fr] gap-8 md:gap-16 items-start">
              <Galeri p={produk} />
              <div className="md:sticky md:top-28">
                <h1 className="font-judul text-xl md:text-3xl leading-tight">
                  {produk.name}
                </h1>
                <div className="mt-3 text-lg">{rp(produk.price)}</div>

                <div className="mt-8 flex justify-between items-baseline text-[11px] tracking-[0.18em] uppercase">
                  <span className="font-bold">{tr("Size", "Ukuran")}</span>
                  <span className="font-mono text-neutral-500">{trData(sizeOf(produk))}</span>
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
                      title={soldOut(produk, s) ? tr("Sold out", "Habis") : undefined}
                      onClick={() => setSizes({ ...sizes, [produk.id]: s })}
                      className={`h-11 text-xs tracking-widest uppercase border ${
                        soldOut(produk, s)
                          ? "border-neutral-200 text-neutral-300 line-through cursor-not-allowed"
                          : sizeOf(produk) === s
                          ? "border-black border-2 font-bold"
                          : "border-neutral-300 hover:border-black"
                      }`}
                    >
                      {trData(s)}
                    </button>
                  ))}
                </div>
                <StockNote sisa={left(produk.id, sizeOf(produk))} habis={allOut(produk)} />
                <Btn
                  onClick={(e) => add(produk, e.currentTarget)}
                  disabled={allOut(produk)}
                  className={`w-full mt-6 py-4 uppercase tracking-[0.2em] ${BTN_PRIMARY}`}
                >
                  {allOut(produk) ? tr("Sold out", "Habis") : tr("Add to cart", "Masukkan ke keranjang")}
                </Btn>
                {count > 0 && (
                  <button
                    onClick={() => setCartOpen(true)}
                    className={`w-full mt-3 py-3 text-[11px] tracking-[0.2em] uppercase ${BTN_OUTLINE}`}
                  >
                    {tr("View cart", "Lihat keranjang")} ({count})
                  </button>
                )}

                <p className="mt-10 pt-6 border-t border-neutral-200 text-sm leading-relaxed text-neutral-800 whitespace-pre-line">
                  {trData(produk.desc)}
                </p>
                <ul className="mt-6 space-y-2 font-mono text-[10px] md:text-[11px] tracking-widest uppercase text-neutral-500">
                  <li>{tr("Free shipping over", "Gratis ongkir di atas")} {rp(toko.gratisMin)}</li>
                  <li>{midtrans ? tr("Secure payment via Midtrans", "Pembayaran aman lewat Midtrans") : tr(`Pay via QRIS or ${toko.bank.bank} transfer`, `Bayar lewat QRIS atau transfer ${toko.bank.bank}`)}</li>
                  <li>
                    <a href="/syarat-ketentuan#pengembalian" className="underline hover:text-black">
                      {tr("7-day returns & exchanges", "Retur & tukar ukuran 7 hari")}
                    </a>
                  </li>
                </ul>
                <a
                  href={waHref(
                    tr(
                      `Hi INYATIGA 👋\nI have a question about a product.\n\nProduct: ${produk.name}\nSize I'm looking for: [S / M / L / XL]\nQuestion: [write your question]\n\nThank you!`,
                      `Halo INYATIGA 👋\nSaya mau tanya soal produk.\n\nProduk: ${produk.name}\nUkuran yang dicari: [S / M / L / XL]\nPertanyaan: [tulis pertanyaanmu]\n\nTerima kasih!`
                    )
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block mt-6 text-xs underline underline-offset-4 hover:text-magenta-tua"
                >
                  {tr("Ask about size / stock on WhatsApp", "Tanya ukuran / stok lewat WhatsApp")}
                </a>
              </div>
            </div>

            {produkTampil.length > 1 && (
            <section className="mt-24">
              <h2 className="font-judul text-2xl md:text-4xl leading-tight mb-8">
                {tr("More products", "Produk lainnya")}
              </h2>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 md:gap-x-8 gap-y-12">
                {produkTampil.filter((p) => p.id !== produk.id)
                  .slice(0, 4)
                  .map(kartuProduk)}
              </div>
            </section>
            )}
          </main>
        ) : !segar ? (
          <main className="max-w-7xl mx-auto px-4 md:px-8 py-24 text-center text-sm text-neutral-500">{tr("Loading…", "Memuat…")}</main>
        ) : (
          <main className="max-w-7xl mx-auto px-4 md:px-8 py-24 text-center">
            <div className="font-mono text-[11px] tracking-widest text-neutral-500">404</div>
            <h1 className="font-judul mt-2 text-2xl">{tr("Product not found", "Produk tidak ditemukan")}</h1>
            <Btn onClick={() => bukaKategori("All")} className={`mt-6 uppercase tracking-[0.2em] ${BTN_PRIMARY}`}>
              {tr("View all products", "Lihat semua produk")}
            </Btn>
          </main>
        ))}

      <footer className="border-t border-neutral-200">
        <section
          id="kontak"
          className="max-w-7xl mx-auto px-4 md:px-8 py-14 md:py-20 flex flex-col md:flex-row md:items-end justify-between gap-8 scroll-mt-28"
        >
          <div>
            <div className="font-mono text-[11px] tracking-widest text-neutral-500 uppercase">
              {tr("Help", "Bantuan")}
            </div>
            <h2 className="font-judul text-2xl md:text-3xl leading-tight mt-2">{tr("Contact Us", "Hubungi Kami")}</h2>
            <p className="text-sm text-neutral-700 mt-3 max-w-md leading-relaxed">
              {tr("Got a question about our products, your order, or anything else? Message us directly on WhatsApp.", "Ada pertanyaan tentang produk, pesanan, atau hal lainnya? Langsung hubungi kami lewat WhatsApp.")}
            </p>
            <p className="text-sm mt-3">
              <b>{tr("Opening hours:", "Jam buka:")}</b>{" "}
              {tr("daily, 08:00–22:00 WITA (GMT+8). Replies may be slower outside these hours.", "setiap hari, 08.00–22.00 WITA. Di luar jam ini balasan mungkin lebih lama.")}
            </p>
          </div>
          <div className="shrink-0">
            <a
              href={waHref(tr("Hi INYATIGA 👋", "Halo INYATIGA 👋"))}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Chat WhatsApp INYATIGA"
              className="inline-flex items-center gap-3 bg-black text-white font-bold px-5 py-3 text-sm hover:bg-ungu transition-colors"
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
              className="flex items-center gap-2 mt-5 text-sm hover:text-magenta-tua"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="0.6" fill="currentColor" />
              </svg>
              <span>@inyatiga</span>
            </a>
          </div>
        </section>
        <div className="border-t border-neutral-200">
          <div className="max-w-7xl mx-auto px-4 md:px-8 py-6 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3">
              <img src="/logo-inya-gelap.svg" alt="INYA" width="1339" height="191" className="h-[22px] w-auto" />
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <a href="/syarat-ketentuan" className="underline underline-offset-4">
                {tr("Terms & Conditions", "Syarat & Ketentuan")}
              </a>
              <a href="/syarat-ketentuan#privasi" className="underline underline-offset-4">
                {tr("Privacy Policy", "Kebijakan Privasi")}
              </a>
              <a href="/syarat-ketentuan#pengembalian" className="underline underline-offset-4">
                {tr("Returns & Exchanges", "Retur & Penukaran")}
              </a>
            </div>
            <div>© 2026 INYATIGA. Crafted gear for outdoor lives.</div>
          </div>
        </div>
      </footer>
      </div>

      {/* Cart drawer */}
      {cartOpen && (
        <div
          className="cart-latar fixed inset-0 z-40 bg-black/50"
          onClick={() => setCartOpen(false)}
        />
      )}
      <aside
        className={`fixed top-0 right-0 z-50 h-full w-full max-w-md bg-white flex flex-col transition-transform duration-300 ${
          cartOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between p-4 border-b border-neutral-300">
          <h3 className="font-judul text-lg">{tr("Cart", "Keranjang")} ({count})</h3>
          <button
            onClick={() => setCartOpen(false)}
            className="text-2xl leading-none"
            aria-label={tr("Close", "Tutup")}
          >
            ×
          </button>
        </div>
        <div className="flex-1 overflow-auto overflow-x-hidden p-4">
          {barisCart.length === 0 && (
            <p className="text-sm text-neutral-500 text-center mt-16 cart-latar">
              {tr("Your cart is empty.", "Keranjangmu masih kosong.")}
            </p>
          )}
          {barisCart.map((i, n) => (
            <BarisCart key={i.key} pergi={i.pergi} muncul={cartOpen} urutan={n} className="flex gap-3 pb-4">
              <div className="w-20 shrink-0">
                <FotoBaris gambar={i.img} qty={i.qty}>
                  <Img p={{ name: i.name, cat: i.cat, img: i.img }} />
                </FotoBaris>
              </div>
              <div className="isi-baris flex-1 min-w-0">
                <button
                  onClick={() => {
                    const p = produkTampil.find((x) => x.id === i.id);
                    if (p) bukaProduk(p);
                  }}
                  className="text-left text-[12px] font-bold uppercase tracking-wide leading-snug hover:underline"
                >
                  {i.name}
                </button>
                <div className="text-xs text-neutral-500 mt-0.5">
                  {tr("Size", "Ukuran")}: {trData(i.size)}
                </div>
                <div className="text-sm mt-1">{rp(i.price)}</div>
                {i.qty > left(i.id, i.size) && (
                  <div className="text-xs text-red-700 font-bold mt-1">
                    {left(i.id, i.size) <= 0
                      ? tr("Sold out. Remove from cart", "Habis. Hapus dari keranjang")
                      : tr(`Only ${left(i.id, i.size)} left. Reduce the quantity.`, `Tinggal ${left(i.id, i.size)}. Kurangi jumlahnya.`)}
                  </div>
                )}
                <KendaliJumlah
                  nama={i.name}
                  qty={i.qty}
                  sisa={left(i.id, i.size)}
                  ubah={(n) => chg(i.key, n)}
                  hapus={() => del(i.key)}
                  aktif={cartOpen}
                />
              </div>
            </BarisCart>
          ))}
        </div>
        <div
          className="p-4 border-t border-neutral-300"
          style={{ paddingBottom: "calc(1rem + env(safe-area-inset-bottom,0px))" }}
        >
          {subtotal > 0 && (
            <div
              className={`text-xs font-bold mb-3 p-2 ${
                subtotal > toko.gratisMin
                  ? "bg-pink text-black border border-black"
                  : "bg-neutral-100 text-neutral-700"
              }`}
            >
              {subtotal > toko.gratisMin
                ? tr("Free shipping across Indonesia!", "Gratis ongkir ke seluruh Indonesia!")
                : tr(`Free shipping across Indonesia on orders over ${rp(toko.gratisMin)}. Add over ${rp(sisaGratis)} more to qualify.`, `Gratis ongkir ke seluruh Indonesia untuk belanja di atas ${rp(toko.gratisMin)}. Tambah lebih dari ${rp(sisaGratis)} lagi.`)}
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
              aria-label={tr("Close", "Tutup")}
            >
              ×
            </button>

            {akunMode === "profil" && user ? (
              <div>
                <div className="text-xs tracking-[0.3em] text-neutral-500">{tr("MY ACCOUNT", "AKUN SAYA")}</div>
                <h2 className="font-judul text-2xl leading-tight mt-1">{user.nama}</h2>
                <div className="text-sm text-neutral-600 mt-1">
                  {user.email}{" "}
                  {user.verified ? (
                    <span className="text-magenta-tua font-bold">· {tr("verified", "terverifikasi")}</span>
                  ) : (
                    <span className="text-ungu font-bold">· {tr("not verified", "belum terverifikasi")}</span>
                  )}
                </div>
                {!user.verified && (
                  <div className="mt-2 text-xs border border-black bg-pink p-2">
                    {tr("Check your inbox (or spam folder) for the verification link.", "Cek kotak masuk (atau folder spam) untuk link verifikasi.")}{" "}
                    <button onClick={kirimVerifikasi} className="underline font-bold">
                      {tr("Resend link", "Kirim ulang link")}
                    </button>
                  </div>
                )}
                <div className="text-sm text-neutral-600">{user.wa}</div>

                <h3 className="text-xs font-bold tracking-widest mt-6 mb-2">{tr("MY ORDERS", "PESANAN SAYA")}</h3>
                {riwayat === null || riwayat === "gagal" || !riwayat.length ? (
                  <p className="text-sm text-neutral-500 border border-dashed border-neutral-400 p-3">
                    {riwayat === null
                      ? tr("Loading your orders…", "Memuat pesananmu…")
                      : riwayat === "gagal"
                      ? tr("Couldn't load your orders. Close and reopen this page to try again.", "Pesananmu gagal dimuat. Tutup lalu buka lagi halaman ini.")
                      : tr("No orders yet.", "Belum ada pesanan.")}
                    {riwayat?.length === 0 && !user.verified && tr(" Verify your email to also see orders you placed without signing in.", " Verifikasi emailmu untuk melihat juga pesanan yang dibuat tanpa masuk akun.")}
                  </p>
                ) : (
                  <ul className="border border-neutral-300 divide-y divide-neutral-200 max-h-80 overflow-y-auto">
                    {riwayat.map((o) => (
                      <li key={o.no} className="p-3 text-sm">
                        <div className="flex flex-wrap justify-between gap-x-3 font-bold">
                          <span>{o.no}</span>
                          <span className={o.status === "Batal" ? "text-neutral-500" : ""}>{tr(STATUS_PEMBELI[o.status], o.status) || o.status}</span>
                        </div>
                        <div className="text-neutral-600 whitespace-pre-line">{o.pesanan}</div>
                        <div className="text-neutral-600">
                          {new Date(o.waktu).toLocaleDateString(tr("en-GB", "id-ID"), { day: "numeric", month: "short", year: "numeric" })} · {rp(o.total)}
                        </div>
                        {o.resi && (
                          <div>
                            {trData(o.kurir)}, {tr("tracking number", "nomor resi")}: <b className="select-all">{o.resi}</b>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                <h3 className="text-xs font-bold tracking-widest mt-6 mb-2">
                  {tr("SAVED SHIPPING ADDRESS", "ALAMAT PENGIRIMAN TERSIMPAN")}
                </h3>
                {user.alamat ? (
                  <div className="border border-neutral-300 bg-white p-3 text-sm leading-relaxed">
                    {user.alamat}, {user.kecamatan}, {user.kota}, {user.provinsi}{" "}
                    {user.kodePos}
                    <div className="mt-2">
                      <button onClick={hapusAlamat} className="text-xs underline text-neutral-600">
                        {tr("Remove saved address", "Hapus alamat tersimpan")}
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-neutral-500 border border-dashed border-neutral-400 p-3">
                    {tr("No saved address yet. Your address will be saved at checkout (tick \"Save this address to my account\").", "Belum ada alamat tersimpan. Alamatmu akan disimpan saat checkout (centang \"Simpan alamat ini ke akun saya\").")}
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
                    {tr("Send me INYATIGA promos & new product news by email/WhatsApp", "Kirimi saya promo dan kabar produk baru INYATIGA lewat email/WhatsApp")}
                  </span>
                </label>

                <div className="flex gap-3 mt-6">
                  <Btn
                    onClick={() => setAkunOpen(false)}
                    className={`${BTN_PRIMARY}`}
                  >
                    {tr("CONTINUE SHOPPING", "LANJUT BELANJA")}
                  </Btn>
                  <Btn onClick={logout} className="border border-black">
                    {tr("SIGN OUT", "KELUAR")}
                  </Btn>
                </div>
              </div>
            ) : akunMode === "masuk" ? (
              <div className="grid md:grid-cols-2 gap-8">
                <div>
                  <h2 className="font-judul text-xl leading-tight">{tr("RETURNING CUSTOMERS", "SUDAH PUNYA AKUN")}</h2>
                  <p className="text-sm text-neutral-600 mt-1">
                    {tr("Sign in to check out faster with your saved address.", "Masuk supaya checkout lebih cepat dengan alamat tersimpan.")}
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
                      placeholder={tr("Password", "Kata sandi")}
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
                    {abusy ? tr("PROCESSING…", "MEMPROSES…") : tr("SIGN IN", "MASUK")}
                  </Btn>
                  <button
                    onClick={() => {
                      setAerr("");
                      setAkunMode("lupa");
                    }}
                    className="text-sm underline mt-3"
                  >
                    {tr("Forgot password?", "Lupa kata sandi?")}
                  </button>
                </div>
                <div className="md:border-l md:border-neutral-300 md:pl-8">
                  <h2 className="font-judul text-xl leading-tight">{tr("NEW CUSTOMERS", "PELANGGAN BARU")}</h2>
                  <p className="text-sm text-neutral-700 mt-1">
                    {tr("Sign up to save your shipping details for a quick checkout in the future.", "Daftar untuk menyimpan data pengirimanmu, supaya checkout berikutnya lebih cepat.")}
                  </p>
                  <p className="text-sm text-neutral-500 mt-2">
                    {tr("Sign up free with your email. Your shipping address is saved, so next time checkout is just a click.", "Daftar gratis dengan emailmu. Alamat pengirimanmu tersimpan, jadi checkout berikutnya tinggal klik.")}
                  </p>
                  <Btn
                    onClick={() => {
                      setAerr("");
                      setAkunMode("daftar");
                    }}
                    className="w-full mt-4 border border-black"
                  >
                    {tr("CREATE ACCOUNT", "BUAT AKUN")}
                  </Btn>
                </div>
              </div>
            ) : akunMode === "daftar" ? (
              <div className="max-w-md">
                <h2 className="font-judul text-xl leading-tight">{tr("NEW CUSTOMERS", "PELANGGAN BARU")}</h2>
                <p className="text-sm text-neutral-600 mt-1">
                  {tr("Sign up to save your shipping details for a quick checkout in the future.", "Daftar untuk menyimpan data pengirimanmu, supaya checkout berikutnya lebih cepat.")}
                </p>
                <div className="space-y-3 mt-4">
                  <input
                    className={inp}
                    autoComplete="name"
                    placeholder={tr("Full name", "Nama lengkap")}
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
                    placeholder={tr("WhatsApp number", "Nomor WhatsApp")}
                    value={af.wa}
                    onChange={(e) => setAf({ ...af, wa: e.target.value })}
                  />
                  <input
                    className={inp}
                    type="password"
                    autoComplete="new-password"
                    placeholder={tr("Password (min. 8 characters)", "Kata sandi (minimal 8 karakter)")}
                    value={af.pass}
                    onChange={(e) => setAf({ ...af, pass: e.target.value })}
                  />
                  <input
                    className={inp}
                    type="password"
                    autoComplete="new-password"
                    placeholder={tr("Repeat password", "Ulangi kata sandi")}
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
                    {tr("(Optional) I'd like to receive INYATIGA promos & new product news by email/WhatsApp. Unsubscribe anytime.", "(Opsional) Saya mau menerima promo dan kabar produk baru INYATIGA lewat email/WhatsApp. Bisa berhenti kapan saja.")}
                  </span>
                </label>
                <p className="text-xs text-neutral-500 mt-3">
                  {tr("By signing up, you agree to the", "Dengan mendaftar, kamu menyetujui")}{" "}
                  <a
                    href="/syarat-ketentuan"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-bold"
                  >
                    {tr("Terms & Conditions", "Syarat & Ketentuan")}
                  </a>{" "}
                  {tr("and the", "dan")}{" "}
                  <a
                    href="/syarat-ketentuan#privasi"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-bold"
                  >
                    {tr("Privacy Policy", "Kebijakan Privasi")}
                  </a>{" "}
                  {tr("of INYATIGA. Your password is stored hashed, so we can't read it.", "INYATIGA. Kata sandimu disimpan dalam bentuk acak (hash), jadi kami tidak bisa membacanya.")}
                </p>
                {aerr && <p className="text-sm text-red-700 mt-3">{aerr}</p>}
                <Btn
                  onClick={submitAkun}
                  disabled={abusy}
                  className={`w-full mt-4 ${BTN_PRIMARY}`}
                >
                  {abusy ? tr("PROCESSING…", "MEMPROSES…") : tr("SIGN UP", "DAFTAR")}
                </Btn>
                <button
                  onClick={() => {
                    setAerr("");
                    setAkunMode("masuk");
                  }}
                  className="text-sm underline mt-3"
                >
                  {tr("Already have an account? Sign in", "Sudah punya akun? Masuk")}
                </button>
              </div>
            ) : (
              <div className="max-w-md">
                <h2 className="font-judul text-xl leading-tight">
                  {akunMode === "lupa" ? tr("FORGOT PASSWORD", "LUPA KATA SANDI") : tr("SET A NEW PASSWORD", "BUAT KATA SANDI BARU")}
                </h2>
                <p className="text-sm text-neutral-600 mt-1">
                  {akunMode === "lupa"
                    ? tr("Enter your account email and we'll send you a 6-digit code.", "Masukkan email akunmu, nanti kami kirim kode 6 angka.")
                    : tr("Enter the code from your email and your new password.", "Masukkan kode dari emailmu dan kata sandi yang baru.")}
                </p>
                {ainfo && <p className="text-sm text-magenta-tua font-bold mt-3">{ainfo}</p>}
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
                        placeholder={tr("6-digit code", "Kode 6 angka")}
                        value={af.kode}
                        onChange={(e) =>
                          setAf({ ...af, kode: e.target.value.replace(/\D/g, "").slice(0, 6) })
                        }
                      />
                      <input
                        className={inp}
                        type="password"
                        autoComplete="new-password"
                        placeholder={tr("New password (min. 8 characters)", "Kata sandi baru (minimal 8 karakter)")}
                        value={af.pass}
                        onChange={(e) => setAf({ ...af, pass: e.target.value })}
                      />
                      <input
                        className={inp}
                        type="password"
                        autoComplete="new-password"
                        placeholder={tr("Repeat new password", "Ulangi kata sandi baru")}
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
                  {abusy ? tr("PROCESSING…", "MEMPROSES…") : akunMode === "lupa" ? tr("SEND CODE", "KIRIM KODE") : tr("SAVE PASSWORD", "SIMPAN KATA SANDI")}
                </Btn>
                <button
                  onClick={() => {
                    setAerr("");
                    setAinfo("");
                    setAkunMode("masuk");
                  }}
                  className="text-sm underline mt-3"
                >
                  {tr("Back to sign in", "Kembali ke halaman masuk")}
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
                  <h2 className="font-judul text-2xl leading-tight">
                    Checkout
                  </h2>
                  <button onClick={closeAll} className="text-sm underline">
                    {tr("Back", "Kembali")}
                  </button>
                </div>
                {user ? (
                  <div className="mb-5 border border-neutral-300 bg-white p-3 text-sm flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {tr("Signed in as", "Masuk sebagai")} <b>{user.email}</b>
                    </span>
                    {user.alamat && (
                      <button
                        onClick={() => applyProfile(user, true)}
                        className="underline font-bold"
                      >
                        {tr("Use saved address", "Pakai alamat tersimpan")}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="mb-5 border border-dashed border-neutral-400 p-3 text-sm">
                    <b>{tr("Have an account?", "Sudah punya akun?")}</b>{" "}
                    <button onClick={() => openAkun("masuk")} className="underline">
                      {tr("Sign in", "Masuk")}
                    </button>{" "}
                    {tr("to fill in your details automatically.", "supaya datamu terisi otomatis.")} <b>{tr("New customer?", "Pelanggan baru?")}</b>{" "}
                    <button onClick={() => openAkun("daftar")} className="underline">
                      {tr("Sign up", "Daftar")}
                    </button>{" "}
                    {tr("to save your address for next time.", "untuk menyimpan alamatmu.")}
                  </div>
                )}
                <h3 className="text-xs font-bold tracking-widest mb-3">
                  {tr("YOUR ORDER", "PESANANMU")} ({count})
                </h3>
                <div className="border border-neutral-300 bg-white divide-y divide-neutral-200">
                  {barisCart.length === 0 && (
                    <div className="p-4 text-sm text-neutral-500 text-center">
                      {tr("Your cart is empty.", "Keranjangmu masih kosong.")}{" "}
                      <button onClick={closeAll} className="underline font-bold">
                        {tr("Continue shopping", "Lanjut belanja")}
                      </button>
                    </div>
                  )}
                  {barisCart.map((i) => (
                    <BarisCart key={i.key} pergi={i.pergi} className="flex gap-3 p-3">
                      <div className="w-16 shrink-0">
                        <FotoBaris gambar={i.img} qty={i.qty}>
                          <Img p={{ name: i.name, cat: i.cat, img: i.img }} />
                        </FotoBaris>
                      </div>
                      <div className="isi-baris flex-1 min-w-0">
                        <div className="text-sm font-bold leading-snug">{i.name}</div>
                        <div className="text-xs text-neutral-500 mt-0.5">
                          {tr("Size", "Ukuran")}: {trData(i.size)} · {rp(i.price)}
                        </div>
                        {i.qty > left(i.id, i.size) && (
                          <div className="text-xs text-red-700 font-bold mt-1">
                            {left(i.id, i.size) <= 0
                              ? tr("Sold out. Remove it from your order.", "Habis. Hapus dari pesananmu.")
                              : tr(`Only ${left(i.id, i.size)} left. Reduce the quantity.`, `Tinggal ${left(i.id, i.size)}. Kurangi jumlahnya.`)}
                          </div>
                        )}
                        <KendaliJumlah
                          nama={i.name}
                          qty={i.qty}
                          sisa={left(i.id, i.size)}
                          ubah={(n) => chg(i.key, n)}
                          hapus={() => del(i.key)}
                          aktif={checkout}
                        />
                      </div>
                      <div className="isi-baris text-sm font-bold whitespace-nowrap">
                        {rp(i.price * i.qty)}
                      </div>
                    </BarisCart>
                  ))}
                </div>

                <div className="mt-3 border border-neutral-300 bg-white p-3">
                  <div className="text-xs font-bold tracking-widest mb-2">{tr("VOUCHER CODE", "KODE VOUCHER")}</div>
                  {voucher ? (
                    <div className="flex items-center justify-between gap-3 text-sm">
                      <div>
                        <b>{voucher.kode}</b> {tr("applied. You save", "terpasang. Kamu hemat")} <b>{rp(voucher.diskon)}</b>
                        {voucher.deskripsi && (
                          <div className="text-xs text-neutral-500">{voucher.deskripsi}</div>
                        )}
                      </div>
                      <button onClick={lepasVoucher} className="text-xs underline shrink-0">
                        {tr("Remove", "Hapus")}
                      </button>
                    </div>
                  ) : (
                    <div className="flex gap-2">
                      <input
                        className={`${inp} min-w-0 uppercase`}
                        placeholder={tr("Enter voucher code", "Masukkan kode voucher")}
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
                        className={`font-bold ${BTN_OUTLINE} shrink-0`}
                      >
                        {vBusy ? "…" : tr("APPLY", "PAKAI")}
                      </Btn>
                    </div>
                  )}
                  {vMsg && <p className="text-xs text-red-700 mt-2">{vMsg}</p>}
                  {errs.voucher && (
                    <p className="text-xs text-red-700 mt-2 font-bold">{errs.voucher}</p>
                  )}
                </div>

                <h3 className="text-xs font-bold tracking-widest mt-8 mb-3">
                  {tr("CONTACT DETAILS", "DATA KONTAK")}
                </h3>
                <div className="space-y-3">
                  <div>
                    <input
                      className={inp}
                      placeholder={tr("Full name", "Nama lengkap")}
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
                      placeholder={tr("WhatsApp number", "Nomor WhatsApp")}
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
                          : tr("Email (optional, for order confirmation)", "Email (opsional, untuk konfirmasi pesanan)")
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
                  {tr("SHIPPING ADDRESS", "ALAMAT PENGIRIMAN")}
                </h3>
                {provManual && (
                  <p className="text-xs text-neutral-600 bg-neutral-100 p-3 mb-3">
                    {tr("The region list couldn't load (check your connection). Select a province, then type the city and district manually.", "Daftar wilayah gagal dimuat (cek koneksimu). Pilih provinsi, lalu ketik kota dan kecamatannya.")}
                  </p>
                )}
                <div className="space-y-3">
                  <div>
                    <textarea
                      rows="3"
                      className={inp}
                      placeholder={tr("Shipping address (street, house number, RT/RW, landmark)", "Alamat pengiriman (jalan, nomor rumah, RT/RW, patokan)")}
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
                      aria-label={tr("Province", "Provinsi")}
                    >
                      <option value="">
                        {provs.loading ? tr("Loading provinces...", "Memuat provinsi...") : tr("Select province", "Pilih provinsi")}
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
                        placeholder={tr("City / Regency", "Kota / Kabupaten")}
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
                        aria-label={tr("City or Regency", "Kota atau Kabupaten")}
                      >
                        <option value="">
                          {!loc.prov
                            ? tr("Select a province first", "Pilih provinsi dulu")
                            : kotas.loading
                              ? tr("Loading cities...", "Memuat kota...")
                              : tr("Select city / regency", "Pilih kota / kabupaten")}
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
                        placeholder={tr("District", "Kecamatan")}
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
                        aria-label={tr("District", "Kecamatan")}
                      >
                        <option value="">
                          {!loc.kota
                            ? tr("Select a city first", "Pilih kota dulu")
                            : kecs.loading
                              ? tr("Loading districts...", "Memuat kecamatan...")
                              : tr("Select district", "Pilih kecamatan")}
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
                      placeholder={tr("Postal code (5 digits)", "Kode pos (5 angka)")}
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
                    <span>{tr("Save this address to my account for next time", "Simpan alamat ini ke akun saya")}</span>
                  </label>
                )}
                <h3 className="text-xs font-bold tracking-widest mt-8 mb-3">
                  {tr("SHIPPING METHOD", "METODE PENGIRIMAN")}
                </h3>
                <div className="space-y-2">
                    {!addressReady ? (
                      <p className="text-sm text-neutral-500 border border-dashed border-neutral-400 p-4">
                        {tr("Select your province, city, and district to see shipping rates to your address.", "Pilih provinsi, kota, dan kecamatan untuk melihat ongkir ke alamatmu.")}
                      </p>
                    ) : (
                      <p className="text-xs text-neutral-500">
                        {tr(
                          `Package weight ± ${(totalWeight / 1000).toFixed(2)} kg (billed as ${billableKg} kg). Rates are estimates; if the courier's official rate differs, our admin will confirm via WhatsApp.`,
                          `Berat paket ± ${(totalWeight / 1000).toFixed(2).replace(".", ",")} kg (dihitung ${billableKg} kg). Tarif ini perkiraan; kalau tarif resmi kurir berbeda, admin akan mengonfirmasi lewat WhatsApp.`
                        )}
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
                            <b>{trData(c.label)}</b>
                            <br />
                            <span className="text-xs text-neutral-500">
                              {!c.available
                                ? trData(c.note)
                                : c.pickup
                                  ? trData(c.est)
                                  : `Est. ${trData(c.est)}`}
                            </span>
                          </span>
                        </span>
                        {c.available && c.pickup && (
                          <span className="text-sm font-bold text-right">
                            Rp0
                            <span className="block text-[11px] font-bold text-magenta-tua">
                              {tr("NO SHIPPING FEE", "TANPA ONGKIR")}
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
                              <span className="block text-[11px] font-bold text-magenta-tua">
                                {tr("FREE SHIPPING", "GRATIS ONGKIR")}
                              </span>
                            ) : (
                              c.subsidy > 0 && (
                                <span className="block text-[11px] font-bold text-magenta-tua">
                                  {tr("Subsidy", "Subsidi")} {rp(c.subsidy)}
                                </span>
                              )
                            )}
                          </span>
                        )}
                      </label>
                    ))}
                    {isPickup && (
                      <p className="text-xs border border-black bg-pink p-3">
                        {tr("A shipping address isn't required for Store Pickup. Once your order is confirmed, our admin will send the pickup address and time via WhatsApp.", "Alamat pengiriman tidak perlu diisi untuk Ambil di Toko. Setelah pesananmu dikonfirmasi, admin akan mengirim alamat dan waktu pengambilan lewat WhatsApp.")}
                      </p>
                    )}
                </div>
                {errs.kurir && (
                  <p className="text-xs text-red-700 mt-1">{errs.kurir}</p>
                )}

                <h3 className="text-xs font-bold tracking-widest mt-8 mb-3">
                  {tr("PAYMENT METHOD", "METODE PEMBAYARAN")}
                </h3>
                <div className="space-y-2">
                  {(midtrans
                    ? [["midtrans", tr("Midtrans (QRIS, GoPay, bank transfer)", "Midtrans (QRIS, GoPay, transfer bank)")]]
                    : [
                        ["qris", tr("QRIS (Instant Scan)", "QRIS (tinggal pindai)")],
                        ["bank", tr("Manual bank transfer", "Transfer bank manual")],
                      ]
                  ).map(([k, l]) => (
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

                {pay === "midtrans" && (
                  <p className="mt-3 text-xs text-neutral-600">
                    {tr("You'll be taken to the secure Midtrans payment page to choose how to pay.", "Kamu akan diarahkan ke halaman pembayaran aman Midtrans untuk memilih cara bayar.")}
                  </p>
                )}
                {pay === "qris" && (
                  <div className="mt-4 bg-white border border-neutral-300 p-5 text-center">
                    {siapBayar ? (
                      <QrisDinamis amount={total} />
                    ) : (
                      <div className="mx-auto w-full max-w-[320px] aspect-square flex items-center justify-center border border-dashed border-neutral-300 text-xs text-neutral-500 px-6">
                        {tr("Your QR code appears here once your total is ready.", "Kode QR muncul di sini setelah totalnya siap.")}
                      </div>
                    )}
                    <div className="mt-3 text-sm font-bold">
                      {tr("Scan to pay", "Pindai untuk membayar ke")} {QRIS_NAMA}
                    </div>
                    <div className="text-2xl font-black mt-1">
                      {siapBayar ? rp(total) : "—"}
                    </div>
                    {siapBayar && <KodeUnikNote kode={biaya.kode} />}
                    {!siapBayar && (
                      <p className="text-xs text-neutral-500">
                        {tr("Complete your address and choose a courier (or Store Pickup) to see the total.", "Lengkapi alamat dan pilih kurir (atau Ambil di Toko) untuk melihat totalnya.")}
                      </p>
                    )}
                    <ol className="text-xs text-neutral-600 mt-3 text-left list-decimal pl-5 space-y-1">
                      <li>
                        {tr("Open an e-wallet or mobile banking app that supports QRIS.", "Buka aplikasi e-wallet atau mobile banking yang mendukung QRIS.")}
                      </li>
                      <li>
                        {tr("Scan the QR code above (or upload the saved image) and check that the merchant name is", "Pindai kode QR di atas (atau unggah gambar yang disimpan) dan pastikan nama merchant-nya")} <b>{QRIS_NAMA}</b>.
                      </li>
                      <li>
                        {tr("The amount is filled in automatically. Check that it matches the total above", "Nominalnya terisi otomatis. Pastikan sama dengan total di atas")} (<b>{rp(total)}</b>).{" "}
                        {tr("If your app asks you to type the amount, enter it exactly.", "Kalau aplikasimu meminta nominal diketik, masukkan persis sama.")}
                      </li>
                      <li>
                        {tr("Save your proof of payment, then send it on WhatsApp after confirming your order.", "Simpan bukti pembayarannya, lalu kirim lewat WhatsApp setelah pesananmu dikonfirmasi.")}
                      </li>
                    </ol>

                  </div>
                )}
                {pay === "bank" && (
                  <div className="mt-4 bg-white border border-neutral-300 p-5">
                    <div className="text-xs text-neutral-500">Bank</div>
                    <div className="font-bold">{toko.bank.bank}</div>
                    <div className="text-xs text-neutral-500 mt-3">
                      {tr("Account number", "Nomor rekening")}
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="text-2xl font-black tracking-wider">
                        {toko.bank.no}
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
                        {copied ? tr("Copied!", "Tersalin!") : tr("Copy account number", "Salin nomor rekening")}
                      </button>
                    </div>
                    <div className="text-xs text-neutral-500 mt-3">
                      {tr("Account name", "Nama rekening")}
                    </div>
                    <div className="font-bold">{toko.bank.nama}</div>
                    <div className="mt-4 pt-3 border-t border-neutral-200 text-sm">
                      {tr("Transfer total:", "Total transfer:")}{" "}
                      <b>{siapBayar ? rp(total) : tr("— (complete your address first)", "— (lengkapi alamat dulu)")}</b>
                    </div>
                    {siapBayar && <KodeUnikNote kode={biaya.kode} />}
                  </div>
                )}

                <div className="mt-8 border-t border-neutral-300 pt-4 text-sm space-y-1">
                  {cart.map((i) => (
                    <div key={i.key} className="flex justify-between gap-3">
                      <span>
                        {i.name} ({trData(i.size)}) ×{i.qty}
                      </span>
                      <span>{rp(i.price * i.qty)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2">
                    <span>Subtotal</span>
                    <span>{rp(subtotal)}</span>
                  </div>
                  {voucher && (
                    <div className="flex justify-between text-magenta-tua font-bold">
                      <span>Voucher {voucher.kode}</span>
                      <span>−{rp(voucher.diskon)}</span>
                    </div>
                  )}
                  {selectedCourier ? (
                    <>
                      <div className="flex justify-between">
                        <span>{tr("Shipping", "Ongkir")} ({trData(selectedCourier.label)})</span>
                        <span>{rp(selectedCourier.base)}</span>
                      </div>
                      {biaya.subsidy > 0 && (
                        <div className="flex justify-between text-magenta-tua font-bold">
                          <span>{biaya.free ? tr("Free shipping", "Gratis ongkir") : tr("Shipping subsidy", "Subsidi ongkir")}</span>
                          <span>−{rp(biaya.subsidy)}</span>
                        </div>
                      )}
                      {biaya.kode > 0 && (
                        <div className="flex justify-between">
                          <span>{tr("Unique payment code", "Kode unik pembayaran")}</span>
                          <span>+{rp(biaya.kode)}</span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="flex justify-between text-neutral-500">
                      <span>{tr("Shipping", "Ongkir")}</span>
                      <span>{tr("Select an address first", "Pilih alamat dulu")}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-black text-lg pt-1">
                    <span>Total</span>
                    <span>{rp(total)}</span>
                  </div>
                </div>
                <p className="text-xs text-neutral-500 mt-4">
                  {midtrans
                    ? tr("By clicking Pay with Midtrans, you agree to the", "Dengan menekan Bayar dengan Midtrans, kamu menyetujui")
                    : tr("By clicking Confirm Order, you agree to the", "Dengan menekan Konfirmasi Pesanan, kamu menyetujui")}{" "}
                  <a
                    href="/syarat-ketentuan"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-bold text-neutral-700"
                  >
                    {tr("Terms & Conditions", "Syarat & Ketentuan")}
                  </a>{" "}
                  {midtrans
                    ? tr("of INYATIGA.", "INYATIGA.")
                    : tr("of INYATIGA, including paying the exact amount with the unique code.", "INYATIGA, termasuk membayar persis sesuai total dengan kode unik.")}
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
                    ? tr("PLACING ORDER…", "MENGIRIM PESANAN…")
                    : vBusy
                      ? tr("APPLYING VOUCHER…", "MENGECEK VOUCHER…")
                      : midtrans
                        ? tr("PAY WITH MIDTRANS", "BAYAR DENGAN MIDTRANS")
                        : tr("CONFIRM ORDER", "KONFIRMASI PESANAN")}
                </Btn>
              </>
            ) : (
              <div className="py-6">
                <div className="text-xs tracking-[0.3em] text-neutral-500">
                  {tr("ORDER RECEIVED", "PESANAN DITERIMA")}
                </div>
                <h2 className="font-judul text-3xl leading-tight mt-1">{order.no}</h2>
                <p className="text-sm text-neutral-600 mt-2">
                  {tr("Thank you", "Terima kasih")}, {order.form.nama}!{" "}
                  {order.pay === "midtrans"
                    ? order.lunas
                      ? tr("Your payment has been received via Midtrans. We're preparing your order.", "Pembayaranmu sudah kami terima lewat Midtrans. Pesananmu sedang kami siapkan.")
                      : tr("Your payment isn't complete yet. Finish it using the Midtrans instructions.", "Pembayaranmu belum selesai. Selesaikan sesuai petunjuk dari Midtrans.")
                    : tr("Complete your payment and send the proof on WhatsApp so we can process your order.", "Selesaikan pembayaranmu dan kirim buktinya lewat WhatsApp supaya pesananmu bisa kami proses.")}
                  {order.pay !== "midtrans" && (user?.email || order.form.email) &&
                    tr(` Order details were also sent to ${user?.email || order.form.email}.`, ` Rincian pesanan juga dikirim ke ${user?.email || order.form.email}.`)}
                </p>
                <div className="bg-white border border-neutral-300 p-4 mt-5 text-sm space-y-1">
                  {order.items.map((i) => (
                    <div key={i.key} className="flex justify-between gap-3">
                      <span>
                        {i.name} ({trData(i.size)}) ×{i.qty}
                      </span>
                      <span>{rp(i.price * i.qty)}</span>
                    </div>
                  ))}
                  <div className="flex justify-between pt-2 border-t border-neutral-200">
                    <span>{tr("Shipping", "Ongkir")} ({trData(order.courier)})</span>
                    <span>{rp(order.ongkirBase)}</span>
                  </div>
                  {order.subsidy > 0 && (
                    <div className="flex justify-between text-magenta-tua font-bold">
                      <span>{order.gratisOngkir ? tr("Free shipping", "Gratis ongkir") : tr("Shipping subsidy", "Subsidi ongkir")}</span>
                      <span>−{rp(order.subsidy)}</span>
                    </div>
                  )}
                  {order.diskon > 0 && (
                    <div className="flex justify-between text-magenta-tua font-bold">
                      <span>Voucher {order.voucher}</span>
                      <span>−{rp(order.diskon)}</span>
                    </div>
                  )}
                  {order.kodeUnik > 0 && (
                    <div className="flex justify-between">
                      <span>{tr("Unique payment code", "Kode unik pembayaran")}</span>
                      <span>+{rp(order.kodeUnik)}</span>
                    </div>
                  )}
                  <div className="text-xs text-neutral-500 pt-1">
                    {order.pickup ? (
                      <>
                        <b className="text-black">{tr("Store Pickup.", "Ambil di Toko.")}</b>{" "}
                        {tr("Our admin will confirm the pickup address and time via WhatsApp.", "Admin akan mengonfirmasi alamat dan waktu pengambilan lewat WhatsApp.")}
                      </>
                    ) : (
                      <>
                        {tr("Ship to", "Dikirim ke")}: {order.form.alamat}, {order.alamatLengkap.kecamatan},{" "}
                        {order.alamatLengkap.kota}, {order.alamatLengkap.provinsi}{" "}
                        {order.form.kodePos}
                      </>
                    )}
                  </div>
                  <div className="flex justify-between font-black text-lg">
                    <span>{order.lunas ? tr("Total paid", "Total dibayar") : tr("Total to pay", "Total bayar")}</span>
                    <span>{rp(order.total)}</span>
                  </div>
                  <KodeUnikNote kode={order.kodeUnik} />
                  <div className="text-xs text-neutral-500 pt-1">
                    {tr("Method", "Metode")}:{" "}
                    {order.pay === "midtrans"
                      ? "Midtrans"
                      : order.pay === "qris"
                      ? "QRIS"
                      : `Transfer ${order.bank.bank} ${order.bank.no} a.n. ${order.bank.nama}`}
                  </div>
                </div>
                {order.pay !== "midtrans" && <a
                  href={waLink(order)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`block text-center mt-6 px-5 py-3 text-sm ${BTN_PRIMARY}`}
                >
                  {tr("SEND PROOF OF PAYMENT ON WHATSAPP", "KIRIM BUKTI PEMBAYARAN LEWAT WHATSAPP")}
                </a>}
                <button
                  type="button"
                  onClick={closeAll}
                  className="block mx-auto mt-4 text-sm underline"
                >
                  {tr("Back to shop", "Kembali ke toko")}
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
// Dipakai halaman Syarat & Ketentuan agar kontak selalu sama dengan toko
export { WA_TAMPIL, waHref };
