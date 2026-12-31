/* Black Orchid INYATIGA mekar dari huruf I★N★Y★A.
   Gambar anggrek dibagi menjadi sel. Huruf muncul dari hati bunga ke ujung kelopak,
   lalu tiap sel berganti menjadi gambar aslinya. Tiap sel hanya dilukis saat berubah,
   jadi ringan di HP, dan gerakannya berhenti sendiri sesudah bunga mekar. */

const HURUF = "I★N★Y★A★";
const HATI = [0.5, 0.46]; // pusat bunga di dalam gambar
const TUMBUH = 1500, JEDA = 550, ACAK = 420; // ms
const acak = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const campur = (a, b, t) => Math.round(a + (b - a) * t);

// opsi.tata(W, H) mengembalikan { x, y, sisi }: letak gambar di kanvas (px CSS)
export function mulaiAnggrek(kanvas, { src, tata, diam, mekar }) {
  const g = kanvas.getContext("2d");
  const gambar = new Image();
  let sel = [], antre = [], raf = 0, mulai = 0, lepas = false, letak, dpr, cw, ch, ukuran = "";

  function susun() {
    const W = kanvas.clientWidth, H = kanvas.clientHeight;
    if (!W || !H) return false;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    kanvas.width = Math.round(W * dpr);
    kanvas.height = Math.round(H * dpr);
    const t = tata(W, H);
    letak = { x: Math.round(t.x * dpr), y: Math.round(t.y * dpr), s: Math.round(t.sisi * dpr) };
    cw = Math.round((W < 800 ? 6 : 8) * dpr);
    ch = Math.round(cw * 1.35);
    const nx = Math.ceil(letak.s / cw), ny = Math.ceil(letak.s / ch);
    const k = document.createElement("canvas");
    k.width = nx; k.height = ny;
    const kg = k.getContext("2d", { willReadFrequently: true });
    kg.imageSmoothingQuality = "high";
    kg.drawImage(gambar, 0, 0, letak.s / cw, letak.s / ch);
    const d = kg.getImageData(0, 0, nx, ny).data;
    sel = [];
    for (let r = 0; r < ny; r++)
      for (let c = 0; c < nx; c++) {
        const i = (r * nx + c) * 4;
        const x = letak.x + c * cw, y = letak.y + r * ch;
        if (d[i + 3] < 24 || x + cw < 0 || y + ch < 0 || x > kanvas.width || y > kanvas.height) continue;
        // Kelopak nyaris hitam: hurufnya dinaikkan ke ungu supaya terbaca
        const terang = Math.min(1, (d[i] + d[i + 1] + d[i + 2]) / 330), n = acak(c, r);
        const w = `rgb(${campur(112 + n * 40, d[i], terang)},${campur(38, d[i + 1], terang)},${campur(146 + n * 40, d[i + 2], terang)})`;
        const jarak = Math.hypot((c * cw) / letak.s - HATI[0], (r * ch) / letak.s - HATI[1]) / 0.72;
        sel.push({ x, y, w, h: HURUF[(c + r * 3) % HURUF.length], t: jarak * TUMBUH + n * ACAK, n });
      }
    return true;
  }
  const utuh = () => {
    g.clearRect(0, 0, kanvas.width, kanvas.height);
    g.imageSmoothingQuality = "high";
    g.drawImage(gambar, letak.x, letak.y, letak.s, letak.s);
  };
  const huruf = (s) => {
    g.clearRect(s.x, s.y, cw, ch);
    g.fillStyle = s.w;
    g.fillText(s.h, s.x + cw / 2, s.y + ch / 2);
  };
  const petak = (s) => {
    const k = gambar.naturalWidth / letak.s;
    g.clearRect(s.x, s.y, cw, ch);
    g.drawImage(gambar, (s.x - letak.x) * k, (s.y - letak.y) * k, cw * k, ch * k, s.x, s.y, cw, ch);
  };
  const siapHuruf = () => {
    g.font = `700 ${Math.round(ch * 0.86)}px ui-monospace, Menlo, Consolas, monospace`;
    g.textAlign = "center";
    g.textBaseline = "middle";
  };

  // antre: { s, a: waktu jadi huruf, b: waktu jadi gambar, k: sudah jadi huruf }
  function putar(now) {
    raf = 0;
    if (lepas) return;
    const w = now - mulai;
    antre = antre.filter((q) => {
      if (w >= q.b) { petak(q.s); q.s.sibuk = false; return false; }
      if (!q.k && w >= q.a) { huruf(q.s); q.k = true; }
      return true;
    });
    if (antre.length) raf = requestAnimationFrame(putar);
    else utuh(); // sekali lukis penuh supaya tidak ada sambungan antar sel
  }
  function mekarkan() {
    cancelAnimationFrame(raf);
    g.clearRect(0, 0, kanvas.width, kanvas.height);
    siapHuruf();
    antre = sel.map((s) => ((s.sibuk = true), { s, a: s.t, b: s.t + JEDA + s.n * ACAK, k: false }));
    mulai = performance.now();
    raf = requestAnimationFrame(putar);
  }
  // Di sekitar kursor, kelopak kembali menjadi huruf sebentar
  function sentuh(px, py) {
    if (diam || !sel.length) return;
    const k = kanvas.getBoundingClientRect(), x = (px - k.left) * dpr, y = (py - k.top) * dpr, R = 62 * dpr;
    if (x < -R || y < -R || x > kanvas.width + R || y > kanvas.height + R) return;
    if (!raf) { mulai = performance.now(); siapHuruf(); }
    const w = performance.now() - mulai;
    for (const s of sel) {
      if (s.sibuk || Math.hypot(s.x - x, s.y - y) > R * (0.6 + s.n * 0.4)) continue;
      s.sibuk = true;
      antre.push({ s, a: w, b: w + 420 + s.n * 500, k: false });
    }
    if (antre.length && !raf) raf = requestAnimationFrame(putar);
  }

  const amati = new ResizeObserver(() => {
    const u = `${kanvas.clientWidth}x${kanvas.clientHeight}`;
    if (u === ukuran || !gambar.naturalWidth) return;
    cancelAnimationFrame(raf);
    raf = 0; antre = [];
    const pertama = !ukuran;
    if (!susun()) return;
    ukuran = u;
    if (pertama && mekar && !diam) mekarkan();
    else utuh();
  });
  gambar.onload = () => { if (!lepas) amati.observe(kanvas); };
  gambar.src = src;

  return {
    ulang() { if (!diam && sel.length) mekarkan(); },
    sentuh,
    lepas() { lepas = true; cancelAnimationFrame(raf); amati.disconnect(); },
  };
}
