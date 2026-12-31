// Animasi "barang masuk ke cart": foto produk melayang dari halaman produk ke ikon cart di header.
// Hanya hiasan. Isi cart sudah berubah sebelum fungsi ini dipanggil, jadi bila animasinya
// tidak bisa jalan, belanja tetap normal.

const DURASI = 760; // ms
const LANGKAH = 24; // titik lintasan
const MAKS = 4; // foto yang melayang bersamaan saat tombol diklik beruntun
let melayang = 0;

const campur = (a, b, t) => a + (b - a) * t;
const halus = (t) => (t < 0.5 ? 2 * t * t : 1 - (1 - t) * (1 - t) * 2);
export const tenang = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Ikon tas terisi warna sebentar lalu kembali. Dengan "kurangi gerakan", hanya warnanya yang berubah.
export function sambutCart(ikon) {
  if (!ikon || !ikon.animate) return;
  const tas = ikon.querySelector("path");
  if (tas)
    tas.animate([{ fill: "#c433cb" }, { fill: "#c433cb", offset: 0.4 }, { fill: "rgba(196,51,203,0)" }], {
      duration: 700,
      easing: "ease-out",
    });
  if (tenang()) return;
  ikon.animate(
    [
      { transform: "translateY(0) scale(1)" },
      { transform: "translateY(3px) scale(1.22, 0.86)", offset: 0.22 },
      { transform: "translateY(-3px) scale(0.94, 1.14)", offset: 0.55 },
      { transform: "translateY(0) scale(1)" },
    ],
    { duration: 420, easing: "ease-out" }
  );
}

// Titik awal: foto yang sedang terlihat di galeri; bila sudah tergulir lewat, dari tombolnya.
function titikAwal({ gambar, galeri, tombol, atas }) {
  const g = galeri && galeri.getBoundingClientRect();
  if (g && g.width && g.height) {
    const y0 = Math.max(g.top, atas),
      y1 = Math.min(g.bottom, window.innerHeight);
    const tampak = y1 - y0;
    if (tampak >= g.height * 0.45) {
      // Foto yang sama sedang tampil dan tidak tertutup header: salinannya lepas persis dari tempatnya
      const sama = [...galeri.querySelectorAll("img")].some((el) => {
        const r = el.getBoundingClientRect();
        return el.getAttribute("src") === gambar && Math.abs(r.left - g.left) < 4;
      });
      if (sama && g.top > atas - 12)
        return { x: g.left + g.width / 2, y: g.top + g.height / 2, sisi: g.width, muncul: false };
      return { x: g.left + g.width / 2, y: (y0 + y1) / 2, sisi: Math.min(tampak, g.width) * 0.75, muncul: true };
    }
  }
  const t = tombol.getBoundingClientRect();
  return { x: t.left + t.width / 2, y: t.top + t.height / 2, sisi: 130, muncul: true };
}

// Mengembalikan true bila foto benar-benar melayang; `tiba` lalu dipanggil tepat satu kali saat sampai.
export function terbangKeCart({ gambar, galeri, tombol, ikon, tiba }) {
  if (!gambar || !tombol || !ikon || !ikon.animate || melayang >= MAKS || tenang()) return false;

  const c = ikon.getBoundingClientRect();
  const x1 = c.left + c.width / 2,
    y1 = c.top + c.height / 2;
  // Ikon cart sedang di luar layar (mis. halaman diperbesar dengan dua jari)
  const v = window.visualViewport;
  const kiri = v ? v.offsetLeft : 0,
    atasLayar = v ? v.offsetTop : 0;
  if (
    !c.width ||
    x1 < kiri ||
    y1 < atasLayar ||
    x1 > kiri + (v ? v.width : window.innerWidth) ||
    y1 > atasLayar + (v ? v.height : window.innerHeight)
  )
    return false;

  const header = ikon.closest("header");
  const a = titikAwal({ gambar, galeri, tombol, atas: header ? header.getBoundingClientRect().bottom : 0 });

  // Lengkung seperti dilempar: naik sedikit melewati ikon (tanpa keluar layar), lalu jatuh ke dalam tas
  const lewat = Math.max(6, Math.min(28, y1 - atasLayar - 28));
  const cx = campur(a.x, x1, 0.6),
    cy = y1 - lewat - Math.sqrt(lewat * lewat + lewat * Math.max(0, a.y - y1));
  const akhir = 24 / a.sisi;
  const frames = [];
  for (let i = 0; i <= LANGKAH; i++) {
    const w = i / LANGKAH,
      t = halus(w),
      s = 1 - t;
    const x = s * s * a.x + 2 * s * t * cx + t * t * x1;
    const y = s * s * a.y + 2 * s * t * cy + t * t * y1;
    let skala = campur(1, akhir, 1 - Math.pow(1 - t, 1.7));
    if (a.muncul) skala *= Math.min(1, 0.55 + w * 4.5);
    frames.push({
      offset: w,
      transform: `translate3d(${(x - a.sisi / 2).toFixed(1)}px, ${(y - a.sisi / 2).toFixed(1)}px, 0) rotate(${(
        Math.sin(t * Math.PI) * -14
      ).toFixed(1)}deg) scale(${skala.toFixed(4)})`,
      opacity: w > 0.94 ? 0.4 : a.muncul ? Math.min(1, w * 9) : 1,
    });
  }

  const foto = document.createElement("img");
  foto.src = gambar;
  foto.alt = "";
  foto.setAttribute("aria-hidden", "true");
  // z-35: di atas header (30), di bawah panel cart dan checkout (40+)
  foto.style.cssText = `position:fixed;left:0;top:0;width:${a.sisi}px;height:${a.sisi}px;max-width:none;object-fit:contain;pointer-events:none;z-index:35;will-change:transform,opacity`;
  document.body.appendChild(foto);
  foto.animate(frames, { duration: DURASI, fill: "both" });
  melayang++;

  // Pakai timer, bukan akhir animasi, supaya tetap selesai walau tab sedang tidak terlihat
  setTimeout(() => {
    melayang--;
    foto.remove();
    tiba();
  }, DURASI);
  return true;
}
