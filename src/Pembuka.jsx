import { useEffect, useRef } from "react";
import "./pembuka.css";

// Pembuka beranda: Black Orchid mekar dari huruf I★N★Y★A,
// dengan jalan langsung ke topi ROAD & TRAIL. Logonya cukup di header.
export const SLUG_PEMBUKA = "six-panel-nylon-crinkle-cap-road-trail";
const tenang = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let pernahMekar = false; // animasi mekar cukup sekali per kunjungan; ketuk bunga untuk mengulang

// Bunga besar dan terpotong tepi layar. Di laptop tulisan ada di kiri, jadi bunga di kanan.
const tata = (W, H) => {
  if (W < 800) {
    const sisi = Math.min(W * 1.12, H * 1.12);
    return { x: (W - sisi) / 2, y: H - sisi * 0.985, sisi };
  }
  const sisi = Math.min(H * 1.3, W * 0.66);
  return { x: Math.min(W * 0.69, W - sisi * 0.42) - sisi / 2, y: H * 0.5 - sisi * 0.53, sisi };
};

// p: produk topi dari katalog (null bila katalog belum termuat atau topinya tidak dijual)
export default function Pembuka({ p, siap, harga, habis, bukaProduk }) {
  const kanvas = useRef(null);
  const bunga = useRef(null);

  useEffect(() => {
    let batal = false;
    // Dimuat terpisah supaya toko tampil dulu
    import("./anggrek.js")
      .then(({ mulaiAnggrek }) => {
        if (batal || !kanvas.current) return;
        bunga.current = mulaiAnggrek(kanvas.current, {
          src: "/pembuka/anggrek.webp",
          tata,
          diam: tenang(),
          mekar: !pernahMekar,
        });
        pernahMekar = true;
      })
      .catch(() => {}); // tanpa bunga, tulisan dan tombol beli tetap tampil
    const arah = (e) => e.pointerType === "mouse" && bunga.current?.sentuh(e.clientX, e.clientY);
    window.addEventListener("pointermove", arah, { passive: true });
    return () => {
      batal = true;
      window.removeEventListener("pointermove", arah);
      bunga.current?.lepas();
      bunga.current = null;
    };
  }, []);

  const adaTopi = p || !siap;

  return (
    <section className="pembuka" aria-label="INYATIGA">
      <div className="pembuka-taman">
        <canvas
          ref={kanvas}
          onClick={() => bunga.current?.ulang()}
          role="img"
          aria-label="A black orchid with magenta lip, blooming from the letters of INYA"
        />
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
