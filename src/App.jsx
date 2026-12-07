import { useState, useMemo } from "react";

const rp = (n) => "Rp" + n.toLocaleString("id-ID");
const WA = "628115512003";
const BANK = { bank: "BCA", no: "0273002003", nama: "Nicola Aryandi Putra" };

const COURIERS = [
  { id: "JNE", label: "JNE Reguler", est: "2–4 hari", fee: 20000 },
  { id: "J&T", label: "J&T Express", est: "2–4 hari", fee: 22000 },
  { id: "Instant", label: "Kurir Instan", est: "Hari ini", fee: 35000 },
];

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
  const [form, setForm] = useState({ nama: "", wa: "", alamat: "" });
  const [courier, setCourier] = useState("JNE");
  const [pay, setPay] = useState("qris");
  const [errs, setErrs] = useState({});
  const [order, setOrder] = useState(null);
  const [copied, setCopied] = useState(false);

  const list = useMemo(
    () => PRODUCTS.filter((p) => cat === "Semua" || p.cat === cat),
    [cat]
  );
  const count = cart.reduce((s, i) => s + i.qty, 0);
  const subtotal = cart.reduce((s, i) => s + i.qty * i.price, 0);
  const selectedCourier = COURIERS.find((c) => c.id === courier);
  const ongkir = selectedCourier.fee;
  const total = subtotal + (cart.length ? ongkir : 0);
  const sizeOf = (p) => sizes[p.id] || p.sizes[0];

  const flash = (m) => {
    setToast(m);
    setTimeout(() => setToast(""), 1800);
  };

  const add = (p) => {
    const size = sizeOf(p),
      key = p.id + "-" + size;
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
            },
          ]
    );
    flash("Ditambahkan ke keranjang");
  };

  const chg = (key, d) =>
    setCart((c) =>
      c
        .map((i) => (i.key === key ? { ...i, qty: i.qty + d } : i))
        .filter((i) => i.qty > 0)
    );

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

  const confirm = () => {
    const e = {};
    if (!form.nama.trim()) e.nama = "Nama wajib diisi";
    if (!/^(\+?62|0)8\d{7,12}$/.test(form.wa.replace(/[\s-]/g, "")))
      e.wa = "Nomor WhatsApp tidak valid (contoh: 0812xxxxxxx)";
    if (form.alamat.trim().length < 10)
      e.alamat = "Alamat lengkap wajib diisi";
    setErrs(e);
    if (Object.keys(e).length) return;

    const no = generateOrderNumber("INY");
    setOrder({
      no,
      items: cart,
      subtotal,
      ongkir,
      total,
      courier: selectedCourier.label,
      pay,
      form,
    });
    setCart([]);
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
      "",
      "*RINCIAN PESANAN*",
      daftarItem,
      "",
      "*RINGKASAN PEMBAYARAN*",
      `Subtotal Produk: ${rp(o.subtotal)}`,
      `Kurir & Ongkir (${o.courier}): ${rp(o.ongkir)}`,
      `*TOTAL BAYAR: ${rp(o.total)}*`,
      "",
      `Metode Bayar: ${metodeBayar}`,
      "Status: Menunggu verifikasi (Bukti transfer terlampir)",
      "",
      "Terima kasih!",
    ].join("\n");

    return `https://wa.me/${WA}?text=${encodeURIComponent(pesan)}`;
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
                      onClick={() => setSizes({ ...sizes, [p.id]: s })}
                      className={`w-9 h-8 text-xs font-bold border ${
                        sizeOf(p) === s
                          ? "bg-black text-white border-black"
                          : "border-neutral-400"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <Btn
                onClick={() => add(p)}
                className="mt-3 bg-black text-white hover:bg-neutral-800"
              >
                TAMBAH KE KERANJANG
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
      <footer className="bg-black text-neutral-400 text-xs text-center py-8">
        © 2026 INYATIGA. Crafted gear for outdoor lives.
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
                    onClick={() => setSizes({ ...sizes, [detail.id]: s })}
                    className={`min-w-[40px] h-9 px-2 text-xs font-bold border ${
                      sizeOf(detail) === s
                        ? "bg-black text-white border-black"
                        : "border-neutral-400"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <Btn
                onClick={() => add(detail)}
                className="mt-6 bg-black text-white"
              >
                TAMBAH KE KERANJANG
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
                      className="w-8 h-8 font-bold"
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
                <h3 className="text-xs font-bold tracking-widest mb-3">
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
                    <textarea
                      rows="3"
                      className={inp}
                      placeholder="Alamat Pengiriman Lengkap (jalan, RT/RW, kecamatan, kota, kode pos)"
                      value={form.alamat}
                      onChange={(e) =>
                        setForm({ ...form, alamat: e.target.value })
                      }
                    />
                    {errs.alamat && (
                      <p className="text-xs text-red-700 mt-1">{errs.alamat}</p>
                    )}
                  </div>
                </div>

                <h3 className="text-xs font-bold tracking-widest mt-8 mb-3">
                  KURIR PENGIRIMAN
                </h3>
                <div className="space-y-2">
                  {COURIERS.map((c) => (
                    <label
                      key={c.id}
                      className={`flex items-center justify-between border p-3 cursor-pointer ${
                        courier === c.id
                          ? "border-black bg-white"
                          : "border-neutral-300"
                      }`}
                    >
                      <span className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="kurir"
                          checked={courier === c.id}
                          onChange={() => setCourier(c.id)}
                        />
                        <span className="text-sm">
                          <b>{c.label}</b>
                          <br />
                          <span className="text-xs text-neutral-500">
                            Estimasi {c.est}
                          </span>
                        </span>
                      </span>
                      <span className="text-sm font-bold">{rp(c.fee)}</span>
                    </label>
                  ))}
                </div>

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
                    <div className="text-2xl font-black mt-1">{rp(total)}</div>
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
                      Total transfer: <b>{rp(total)}</b>
                    </div>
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
                  <div className="flex justify-between">
                    <span>Ongkir ({selectedCourier.label})</span>
                    <span>{rp(ongkir)}</span>
                  </div>
                  <div className="flex justify-between font-black text-lg pt-1">
                    <span>Total</span>
                    <span>{rp(total)}</span>
                  </div>
                </div>
                <Btn
                  onClick={confirm}
                  className="w-full mt-6 bg-black text-white"
                >
                  KONFIRMASI PESANAN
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
                    <span>{rp(order.ongkir)}</span>
                  </div>
                  <div className="flex justify-between font-black text-lg">
                    <span>Total Bayar</span>
                    <span>{rp(order.total)}</span>
                  </div>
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
