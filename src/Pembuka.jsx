import { useEffect, useRef, useState } from "react";
import "./pembuka.css";

// Pembuka beranda: anggrek hitam Kalimantan mekar dari huruf ASCII di balik
// logo I★N★Y★A, dengan jalan langsung ke topi ROAD & TRAIL.
export const SLUG_PEMBUKA = "six-panel-nylon-crinkle-cap-road-trail";
const tenang = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let pernahMekar = false; // animasi mekar cukup sekali per kunjungan; ketuk bunga untuk mengulang

// Logo INYA (1339 x 191 satuan) selalu utuh di depan. Huruf Y jadi vasnya:
// anggrek utama duduk di lekuk Y (tengahnya di 777), tanaman lain di balik tepi atas logo.
const kecil = (W) => W < 800;
const logo = (W, H) => {
  const sisi = kecil(W) ? 16 : 32, lebar = W - sisi * 2, tinggi = (lebar * 191) / 1339;
  return { tinggi, atas: H - (kecil(W) ? 0 : 20) - tinggi, tengahY: sisi + (lebar * 777) / 1339 };
};
const tata = (W, H) => {
  const l = logo(W, H), dasar = l.atas + l.tinggi * 0.36; // dasar lekuk Y
  const sk = Math.min((W - l.tengahY) / 1.44, dasar / 2.36);
  return { cx: l.tengahY, cy: dasar + sk * 0.6, sk, daun: false };
};
const potong = (W, H) => logo(W, H).atas + 2; // tangkai berhenti di tepi atas logo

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
        const b = mulaiAnggrek(kanvas.current, { tema: "putih", diam: tenang(), mekar: pernahMekar, tata, potong });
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
        <img className="pembuka-logo" src="/pembuka/logo-inya-tepi.svg" alt="" />
        {bergerak && (
          <button className="pembuka-jeda" onClick={jeda} aria-label={diam ? "Play the flower" : "Pause the flower"}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d={diam ? "M4 2l13 8-13 8z" : "M4 2h4v16H4zM12 2h4v16h-4z"} />
            </svg>
          </button>
        )}
      </div>
      <div className="pembuka-kata">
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
