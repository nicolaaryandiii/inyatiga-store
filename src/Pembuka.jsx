import { useEffect, useRef, useState } from "react";
import "./pembuka.css";

// Pembuka beranda: anggrek hitam Kalimantan mekar dari huruf ASCII, logo
// I★N★Y★A kecil di dekat tulisan, dan jalan langsung ke topi ROAD & TRAIL.
export const SLUG_PEMBUKA = "six-panel-nylon-crinkle-cap-road-trail";
const tenang = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let pernahMekar = false; // animasi mekar cukup sekali per kunjungan; ketuk bunga untuk mengulang

// Bunga mengisi seluruh tinggi pembuka: daun terpotong tepi bawah, kuncup hampir menyentuh tepi atas.
// Di laptop tulisan ada di kiri, jadi tanaman digeser ke kanan.
const kecil = (W) => W < 800;
const tata = (W, H) => {
  if (kecil(W)) {
    const sk = Math.min(W / 2.62, H / 2.2);
    return { cx: W / 2, cy: H + sk * 0.56, sk };
  }
  const cx = W * 0.66, tulisan = Math.min(W * 0.36, 520);
  const sk = Math.min(H / 2.3, (cx - tulisan) / 1.4, (W - cx) / 1.42);
  return { cx, cy: H + sk * 0.5, sk };
};

// p: produk topi dari katalog (null bila katalog belum termuat atau topinya tidak dijual)
export default function Pembuka({ p, siap, harga, habis, bukaProduk }) {
  const kanvas = useRef(null);
  const bunga = useRef(null);
  const [diam, setDiam] = useState(tenang);
  const [bergerak, setBergerak] = useState(false);

  useEffect(() => {
    let batal = false;
    // Dimuat terpisah supaya toko tampil dulu
    import("./anggrek.js")
      .then(({ mulaiAnggrek }) => {
        if (batal || !kanvas.current) return;
        const b = mulaiAnggrek(kanvas.current, { tema: "putih", diam: tenang(), mekar: pernahMekar, tata });
        pernahMekar = true;
        bunga.current = b;
        setBergerak(b.bergerak);
      })
      .catch(() => {}); // tanpa bunga, logo dan tombol beli tetap tampil
    const arah = (e) =>
      bunga.current?.arah((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    window.addEventListener("pointermove", arah, { passive: true });
    return () => {
      batal = true;
      window.removeEventListener("pointermove", arah);
      bunga.current?.lepas();
      bunga.current = null;
    };
  }, []);

  const ulang = () => {
    bunga.current?.ulang();
    setDiam(bunga.current?.diam ?? diam);
  };
  const jeda = () => {
    const b = bunga.current;
    if (!b) return;
    b.henti(!b.diam);
    setDiam(b.diam);
  };
  const adaTopi = p || !siap;

  return (
    <section className="pembuka" aria-label="INYATIGA">
      <div className="pembuka-taman">
        <canvas
          ref={kanvas}
          onClick={ulang}
          role="img"
          aria-label="A black orchid of Kalimantan blooming, drawn with the letters of INYA"
        />
        {bergerak && (
          <button className="pembuka-jeda" onClick={jeda} aria-label={diam ? "Play the flower" : "Pause the flower"}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d={diam ? "M4 2l13 8-13 8z" : "M4 2h4v16H4zM12 2h4v16h-4z"} />
            </svg>
          </button>
        )}
      </div>
      <div className="pembuka-kata">
        <img className="pembuka-logo" src="/logo-inya.svg" width="1339" height="191" alt="" />
        <h1>Crafted gear for outdoor lives.</h1>
        <p>From Borneo, home of the black orchid.</p>
      </div>
      {adaTopi ? (
        <a
          className="pembuka-beli"
          href={`/produk/${SLUG_PEMBUKA}`}
          onClick={(e) => {
            if (!p || e.metaKey || e.ctrlKey || e.shiftKey) return;
            e.preventDefault();
            bukaProduk(p);
          }}
        >
          <img src="/pembuka/topi.webp" width="573" height="552" alt="" />
          <span>
            <b>ROAD &amp; TRAIL cap</b>
            <span>{habis ? "Sold out" : harga || "\u00a0"}</span>
          </span>
          <i>{habis ? "View" : "Shop now"}</i>
        </a>
      ) : (
        <a className="pembuka-beli pembuka-tanpa-foto" href="#katalog">
          <b>All products</b>
          <i>Shop now</i>
        </a>
      )}
    </section>
  );
}
