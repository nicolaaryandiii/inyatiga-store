import { useEffect, useRef, useState } from "react";
import { tr } from "./bahasa.js";
import "./cart.css";

// Bagian baris barang yang dipakai panel cart dan halaman checkout.

export const LAMA_PERGI = 580; // ms, sampai animasi baris dihapus selesai (lihat cart.css)

// Satu baris barang: muncul bergiliran saat panel dibuka, menutup saat barangnya dihapus
export function BarisCart({ pergi, muncul, urutan = 0, className, children }) {
  return (
    <div
      aria-hidden={pergi}
      className={`baris-cart ${pergi ? "baris-pergi" : muncul ? "cart-muncul" : ""}`}
      style={muncul && !pergi ? { animationDelay: `${120 + Math.min(urutan, 6) * 60}ms` } : undefined}
    >
      <div className={className}>{children}</div>
    </div>
  );
}

// Foto kecil di baris. Saat jumlah berkurang, satu salinannya lepas dan jatuh.
export function FotoBaris({ gambar, qty, children }) {
  const lama = useRef(qty);
  const [lepas, setLepas] = useState(0);
  useEffect(() => {
    if (qty < lama.current) setLepas((n) => n + 1);
    lama.current = qty;
  }, [qty]);
  return (
    <div className="foto-baris relative">
      {children}
      {lepas > 0 && gambar && (
        <img
          key={lepas}
          src={gambar}
          alt=""
          aria-hidden="true"
          onAnimationEnd={() => setLepas(0)}
          className="foto-lepas w-full h-full object-contain"
        />
      )}
    </div>
  );
}

function Angka({ n }) {
  const lama = useRef(n);
  const arah = n < lama.current ? "angka-turun" : n > lama.current ? "angka-naik" : "";
  const kelas = useRef("");
  if (arah) kelas.current = arah;
  useEffect(() => {
    lama.current = n;
  }, [n]);
  return (
    <span className="w-8 text-center text-sm">
      <span key={n} className={kelas.current}>
        {n}
      </span>
    </span>
  );
}

// Tombol jumlah dan hapus. Barang baru benar-benar dihapus setelah pembeli mengonfirmasi.
export function KendaliJumlah({ nama, qty, sisa, ubah, hapus, aktif }) {
  const [tanya, setTanya] = useState(false);
  const simpanRef = useRef(null);
  const asalRef = useRef(null);
  useEffect(() => {
    if (!aktif) setTanya(false); // panel ditutup: pertanyaannya ikut batal
  }, [aktif]);
  useEffect(() => {
    if (tanya) simpanRef.current?.focus({ preventScroll: true });
    else if (asalRef.current) {
      const tombol = asalRef.current;
      asalRef.current = null;
      if (aktif) document.querySelector(`[data-asal="${tombol}"]`)?.focus({ preventScroll: true });
    }
  }, [tanya]);
  const kunci = useRef("k" + Math.random().toString(36).slice(2)).current;
  const minta = (dari) => {
    asalRef.current = `${kunci}-${dari}`;
    setTanya(true);
  };

  if (tanya)
    return (
      <div
        role="group"
        aria-label={tr(`Remove ${nama} from cart?`, `Hapus ${nama} dari keranjang?`)}
        className="tanya-hapus mt-2"
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.stopPropagation();
          setTanya(false);
        }}
      >
        {/* Tulisan menempati posisi tombol jumlah, supaya klik beruntun tidak langsung mengenai "Remove" */}
        <p className="h-8 flex items-center text-sm font-bold">{tr("Remove from cart?", "Hapus dari keranjang?")}</p>
        <div className="flex gap-2 mt-1">
          <button
            ref={simpanRef}
            onClick={() => setTanya(false)}
            className="flex-1 h-10 text-xs font-bold border border-black hover:bg-neutral-100"
          >
            {tr("Keep", "Batal")}
          </button>
          <button
            onClick={() => {
              asalRef.current = null;
              hapus();
            }}
            className="flex-1 h-10 text-xs font-bold border border-black bg-black text-white hover:bg-ungu hover:border-ungu"
          >
            {tr("Remove", "Hapus")}
          </button>
        </div>
      </div>
    );

  return (
    <div className="flex items-center justify-between mt-2">
      <div className="flex items-center border border-neutral-400">
        <button
          data-asal={`${kunci}-kurang`}
          onClick={() => (qty > 1 ? ubah(-1) : minta("kurang"))}
          className="w-8 h-8 font-bold"
          aria-label={tr("Decrease", "Kurangi")}
        >
          −
        </button>
        <Angka n={qty} />
        <button
          onClick={() => ubah(1)}
          disabled={qty >= sisa}
          className="w-8 h-8 font-bold disabled:opacity-30"
          aria-label={tr("Increase", "Tambah")}
        >
          +
        </button>
      </div>
      <button
        data-asal={`${kunci}-hapus`}
        onClick={() => minta("hapus")}
        className="text-xs underline text-neutral-600"
      >
        {tr("Remove", "Hapus")}
      </button>
    </div>
  );
}
