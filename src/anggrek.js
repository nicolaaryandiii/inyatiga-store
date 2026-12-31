/* Anggrek hitam Kalimantan (Coelogyne pandurata) dalam ASCII.
   Bentuk bunga dihitung sebagai permukaan 3D, lalu tiap sel layar diisi
   satu huruf. Tanpa pustaka luar. Dipakai: mulaiAnggrek(canvas, opsi). */

const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - (1 - clamp(t)) ** 3;
const easeIO = (t) => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/* Bahan tiap sel */
const DAUN = 1, BATANG = 2, KELOPAK = 3, TEPI = 4, HITAM = 5, BINTIL = 6, TUGU = 7, PINGGIR = 8;

/* Huruf: gelap ke terang, lalu I★N★Y★A untuk bagian paling terang */
const HURUF = " .:-=+*|/\\INYA★";
const NAMA = [..."INYA★"].map((c) => HURUF.indexOf(c));

/* ---------- Bentuk ---------- */

// Lima kelopak. az: arah (radian), L: panjang, W: setengah lebar,
// p0,p1: sudut buka di pangkal dan ujung saat mekar, k: lengkung menyamping
const HELAI = [
  { az: Math.PI / 2, L: 1.0, W: .25, p0: 1.4, p1: .78, k: 0, C: .55 },          // sepal atas, menudungi ke depan
  { az: -1.02, L: 1.06, W: .165, p0: 1.42, p1: 1.68, k: -.2, C: .5 },            // sepal bawah kanan
  { az: Math.PI + 1.02, L: 1.06, W: .165, p0: 1.42, p1: 1.68, k: .2, C: .5 },    // sepal bawah kiri
  { az: .05, L: 1.04, W: .15, p0: 1.45, p1: 1.66, k: -.1, C: .45 },              // petal kanan
  { az: Math.PI - .05, L: 1.04, W: .15, p0: 1.45, p1: 1.66, k: .1, C: .45 },     // petal kiri
];
const lanset = (u, a, b) => { const m = a / (a + b); return (u ** a * (1 - u) ** b) / (m ** a * (1 - m) ** b); };

const LIDAH = [[0, .15], [.16, .3], [.32, .3], [.47, .17], [.68, .35], [.86, .31], [.96, .17], [1, .03]];
function lebarLidah(u) {
  for (let i = 1; i < LIDAH.length; i++) if (u <= LIDAH[i][0]) {
    const [a, x] = LIDAH[i - 1], [b, y] = LIDAH[i];
    return mix(x, y, smooth(a, b, u));
  }
  return .03;
}

// Satu lembar = kisi nu x nv: posisi, normal, bahan, corak
function lembar(nu, nv) {
  const n = nu * nv;
  return { nu, nv, n, P: new Float32Array(n * 3), N: new Float32Array(n * 3), M: new Uint8Array(n), S: new Float32Array(n) };
}

function hitungNormal(g) {
  const { nu, nv, P, N } = g;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = (Math.min(i + 1, nu - 1) * nv + j) * 3, b = (Math.max(i - 1, 0) * nv + j) * 3;
    const c = (i * nv + Math.min(j + 1, nv - 1)) * 3, d = (i * nv + Math.max(j - 1, 0)) * 3;
    const ux = P[a] - P[b], uy = P[a + 1] - P[b + 1], uz = P[a + 2] - P[b + 2];
    const vx = P[c] - P[d], vy = P[c + 1] - P[d + 1], vz = P[c + 2] - P[d + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const l = Math.hypot(x, y, z) || 1, o = (i * nv + j) * 3;
    N[o] = x / l; N[o + 1] = y / l; N[o + 2] = z / l;
  }
}

// b: 0 kuncup, 1 mekar penuh
function bentukHelai(g, h, b) {
  const { nu, nv, P, M, S } = g, du = h.L / (nu - 1);
  let r = .02, z = 0;
  const C = mix(1.75, h.C, b);
  for (let i = 0; i < nu; i++) {
    const u = i / (nu - 1);
    const f = mix(.8 * (1 - 2.05 * u), mix(h.p0, h.p1, u), b);
    if (i) { r += Math.sin(f) * du; z += Math.cos(f) * du; }
    const az = h.az + h.k * u * u * b, ca = Math.cos(az), sa = Math.sin(az), cf = Math.cos(f), sf = Math.sin(f);
    const w = h.W * mix(1.35, 1, b) * (u < 1 ? lanset(Math.max(u, .012), .62, .78) : 0) + .004;
    for (let j = 0; j < nv; j++) {
      const v = (j / (nv - 1)) * 2 - 1, a = v * C;
      const s = (w * Math.sin(a)) / C;
      const lift = (w * (1 - Math.cos(a))) / C - .022 * Math.exp(-((v / .16) ** 2)) * b;
      const e = r - cf * lift, o = i * nv + j;
      P[o * 3] = ca * e - sa * s; P[o * 3 + 1] = sa * e + ca * s; P[o * 3 + 2] = z + sf * lift;
      M[o] = KELOPAK;
      const urat = .1 * Math.cos(v * Math.PI * 4.5), tulang = .34 * Math.exp(-((v / .09) ** 2)) * (1 - u * .8);
      S[o] = (.98 + urat - tulang - .2 * smooth(.8, 1, Math.abs(v))) * mix(.42, 1, smooth(.02, .42, u));
    }
  }
  hitungNormal(g);
}

function bentukLidah(g, b) {
  const { nu, nv, P, M, S } = g, sk = mix(.35, 1, b), L = .86 * sk, du = L / (nu - 1);
  let r = .03, z = .03;
  for (let i = 0; i < nu; i++) {
    const u = i / (nu - 1);
    const buka = u < .42 ? mix(.62, 1.05, u / .42) : mix(1.05, 2.0, smooth(.42, 1, u));
    const f = mix(.12, buka, b);
    if (i) { r += Math.sin(f) * du; z += Math.cos(f) * du; }
    const cf = Math.cos(f), sf = Math.sin(f);
    const C = mix(1.75, .32, smooth(.3, .56, u)), depan = smooth(.46, .6, u);
    const w = lebarLidah(u) * sk * (1 + depan * .1 * Math.sin(u * 62));
    for (let j = 0; j < nv; j++) {
      const v = (j / (nv - 1)) * 2 - 1, q = Math.abs(v), a = v * C;
      const s = (w * Math.sin(a)) / C;
      const tepi = Math.max(smooth(.5, 1, q), smooth(.86, 1, u)) * depan;
      const lift = (w * (1 - Math.cos(a))) / C + .06 * sk * tepi * Math.sin(u * 46 + v * 7);
      const e = r - cf * lift, o = i * nv + j;
      P[o * 3] = s; P[o * 3 + 1] = -e; P[o * 3 + 2] = z + sf * lift;   // arah ke bawah
      // Corak: tengah hitam berjumbai, sisi pangkal bergaris, tepi pucat keriting
      const jumbai = .15 * Math.sin(u * 95 + (v > 0 ? 1 : 0)) + .1 * (hash(i, v > 0 ? 3 : 7) - .5);
      const batas = u < .46 ? .4 : mix(.5, .26, smooth(.5, .9, u));
      let m = TEPI, c = 1;
      if (u > .1 && u < .9 && q < batas + jumbai) m = HITAM;
      else if (u <= .46 && q < .94 && Math.sin(q * 21 - u * 9) > .1) m = HITAM;
      if (m === HITAM) {
        c = .35 + .5 * hash(i * 3, j * 5);
        if (u > .3 && u < .78 && q < .42 && hash(i >> 2, (j >> 1) + 9) > .74) { m = BINTIL; c = 1.05; }
      } else c = .82 + .28 * Math.sin(u * 46 + v * 7) * tepi + .12 * smooth(.5, 1, q);
      M[o] = m; S[o] = c;
    }
  }
  hitungNormal(g);
}

function bentukTugu(g, b) {
  const { nu, nv, P, M, S } = g, sk = mix(.4, 1, b);
  for (let i = 0; i < nu; i++) {
    const u = i / (nu - 1), rr = (.05 + .035 * smooth(.55, .85, u)) * Math.sqrt(1 - Math.max(0, (u - .86) / .14) ** 2 * .98) * sk;
    const y = (.06 + .1 * Math.sin(u * 1.7)) * sk, z = (.05 + .36 * u) * sk;
    for (let j = 0; j < nv; j++) {
      const a = (j / (nv - 1)) * TAU, o = i * nv + j;
      P[o * 3] = Math.cos(a) * rr * 1.2; P[o * 3 + 1] = y + Math.sin(a) * rr; P[o * 3 + 2] = z;
      M[o] = TUGU; S[o] = u > .8 ? 1.15 : .85;
    }
  }
  hitungNormal(g);
}

/* ---------- Susunan tanaman ----------
   Satuan dunia: lebar tanaman sekitar 2, pangkal di y = 0. */
const TANGKAI = [
  { p: [[.02, 0, 0], [-.1, 1.0, -.1], [-.2, 1.9, -.25], [.22, 2.72, -.2]], t: 0 },
  { p: [[-.08, 0, .05], [-.42, .9, 0], [-.86, 1.5, -.15], [-.98, 2.5, -.1]], t: .18 },
  { p: [[.1, 0, .05], [.4, .85, 0], [.86, 1.35, -.1], [.98, 2.48, -.1]], t: .1 },
];
// s: skala, y/p/r: hadap (yaw, pitch, roll), d: urutan mekar
const BUNGA = [
  { k: 0, at: .42, x: .03, yy: 1.27, z: .7, s: .8, y: -.06, p: .02, r: .03, d: 0 },
  { k: 1, at: .72, x: -.68, yy: 2.0, z: .15, s: .45, y: -.42, p: -.05, r: .14, d: 2 },
  { k: 2, at: .74, x: .7, yy: 2.06, z: .12, s: .44, y: .45, p: -.05, r: -.16, d: 3 },
  { k: 0, at: .82, x: .0, yy: 2.42, z: .05, s: .42, y: .12, p: -.12, r: -.06, d: 4 },
  { k: 1, at: .4, x: -1.06, yy: 1.2, z: .25, s: .34, y: -.5, p: .06, r: .12, d: 1 },
  { k: 2, at: .42, x: 1.06, yy: 1.27, z: .22, s: .34, y: .5, p: .05, r: -.14, d: 1.6 },
];
const KUNCUP = [
  { k: 0, at: .95, x: .34, yy: 2.78, z: -.15, s: .27, a: -.6, b: .1 },
  { k: 0, at: 1, x: .3, yy: 2.98, z: -.2, s: .2, a: -.2, b: .02 },
  { k: 1, at: .93, x: -1.02, yy: 2.42, z: -.05, s: .27, a: .4, b: .12 },
  { k: 1, at: 1, x: -1.0, yy: 2.64, z: -.1, s: .19, a: .1, b: .02 },
  { k: 2, at: .95, x: 1.05, yy: 2.42, z: -.05, s: .25, a: -.4, b: .1 },
  { k: 2, at: 1, x: 1.0, yy: 2.62, z: -.1, s: .18, a: -.1, b: .02 },
];
const DAUNAN = [
  { x: -.1, az: Math.PI - .25, L: 1.35, W: .125, e0: 1.25, e1: -.35, z: -.1, t: .1 },
  { x: .12, az: .2, L: 1.4, W: .13, e0: 1.2, e1: -.4, z: -.05, t: .2 },
  { x: -.05, az: Math.PI + .5, L: 1.02, W: .115, e0: .95, e1: -.6, z: .15, t: .3 },
  { x: .06, az: -.55, L: .98, W: .115, e0: .9, e1: -.55, z: .15, t: .35 },
  { x: .0, az: Math.PI - .9, L: 1.25, W: .11, e0: 1.45, e1: .5, z: -.2, t: 0 },
  { x: .04, az: .9, L: 1.3, W: .11, e0: 1.42, e1: .45, z: -.2, t: .05 },
];
export const LAMA = 5.2; // detik sampai semua mekar

const bez = (p, t, o) => {
  const a = 1 - t, A = a * a * a, B = 3 * a * a * t, C = 3 * a * t * t, D = t * t * t;
  o[0] = A * p[0][0] + B * p[1][0] + C * p[2][0] + D * p[3][0];
  o[1] = A * p[0][1] + B * p[1][1] + C * p[2][1] + D * p[3][1];
  o[2] = A * p[0][2] + B * p[1][2] + C * p[2][2] + D * p[3][2];
  return o;
};

/* ---------- Mesin gambar: isi kisi huruf ---------- */
export function buatMesin(cols, rows, cw, ch, tata) {
  const n = cols * rows, Z = new Float32Array(n), mat = new Uint8Array(n), lum = new Float32Array(n), arah = new Uint8Array(n);
  const { cx, cy, sk, daun = true, potong = 1e9 } = tata, barisPotong = Math.floor(potong / ch); // titik pangkal (px) dan px per satuan dunia
  const F = 7; // jarak kamera
  let gy = 0, gx = 0, cyw = 1, syw = 0, cpt = 1, spt = 0;

  // kerapatan sampel mengikuti ukuran bunga di layar
  const kisi = (s) => {
    const k = (s * sk) / cw, q = (s * sk) / ch;
    const nu = Math.ceil(clamp(k * 1.75, 16, 170)), nv = Math.ceil(clamp(k * .75, 9, 74));
    return {
      helai: HELAI.map(() => lembar(nu, nv)),
      lidah: lembar(Math.ceil(clamp(k * 1.5, 16, 150)), Math.ceil(clamp(k * 1.35, 13, 130))),
      tugu: lembar(Math.ceil(clamp(q * .7, 8, 40)), Math.ceil(clamp(k * .55, 9, 50))), b: -1,
    };
  };
  const bunga = BUNGA.map((f) => ({ ...f, g: kisi(f.s) }));
  const kuncup = KUNCUP.map((f) => ({ ...f, g: kisi(f.s * .9) }));

  function titik(x, y, z, m, l, d) {
    // putar seluruh tanaman sedikit (pointer), lalu proyeksi
    const X = x * cyw + z * syw, z1 = -x * syw + z * cyw;
    const y0 = y - 1.4, Y = y0 * cpt - z1 * spt + 1.4, W = y0 * spt + z1 * cpt;
    const p = F / (F - W), c = ((cx + X * p * sk) / cw) | 0, r = ((cy - (1.4 + (Y - 1.4) * p) * sk) / ch) | 0;
    if (c < 0 || r < 0 || c >= cols || r >= rows) return;
    const i = r * cols + c;
    if (W > Z[i]) { Z[i] = W; mat[i] = m; lum[i] = l; arah[i] = d; }
  }

  // cahaya dari kiri atas depan
  const lx = -.42, ly = .55, lz = .72;
  function gambar(g, R, px, py, pz, s, redup) {
    const { n, P, N, M, S } = g;
    for (let i = 0, o = 0; i < n; i++, o += 3) {
      const a = P[o], b = P[o + 1], c = P[o + 2];
      const x = R[0] * a + R[1] * b + R[2] * c, y = R[3] * a + R[4] * b + R[5] * c, z = R[6] * a + R[7] * b + R[8] * c;
      const p = N[o], q = N[o + 1], w = N[o + 2];
      const nx = R[0] * p + R[1] * q + R[2] * w, ny = R[3] * p + R[4] * q + R[5] * w, nz = R[6] * p + R[7] * q + R[8] * w;
      let d = nx * lx + ny * ly + nz * lz; if (nz < 0) d = -d * .8;
      titik(px + x * s, py + y * s, pz + z * s, M[i], clamp((.3 + .72 * Math.max(0, d)) * S[i] * redup), 0);
    }
  }
  function rot(yaw, pit, rol, R) {
    const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(pit), d = Math.sin(pit), e = Math.cos(rol), f = Math.sin(rol);
    // Ry * Rx * Rz
    R[0] = a * e + b * d * f; R[1] = -a * f + b * d * e; R[2] = b * c;
    R[3] = c * f; R[4] = c * e; R[5] = -d;
    R[6] = -b * e + a * d * f; R[7] = b * f + a * d * e; R[8] = a * c;
    return R;
  }
  const R = new Float32Array(9), A = [0, 0, 0], B = [0, 0, 0];
  const goyang = (y, t, f) => .017 * y * y * Math.sin(t * .75 + f) + .006 * y * Math.sin(t * 1.7 + f * 2);

  const padat = (i) => mat[i] > 0 && mat[i] !== PINGGIR && mat[i] !== BATANG;
  function garis(p0, p1, p2, g, tebal, redup) { // tangkai bunga, kurva kuadrat
    const n = Math.ceil((Math.hypot(p2[0] - p0[0], p2[1] - p0[1]) * sk) / Math.min(cw, ch) * 2) + 4;
    for (let i = 0; i <= n * g; i++) {
      const t = i / n, a = 1 - t;
      const x = a * a * p0[0] + 2 * a * t * p1[0] + t * t * p2[0], y = a * a * p0[1] + 2 * a * t * p1[1] + t * t * p2[1], z = a * a * p0[2] + 2 * a * t * p1[2] + t * t * p2[2];
      for (let k = -1; k <= 1; k++) titik(x + (k * tebal) / sk, y, z, BATANG, redup - k * .14, 1);
    }
  }

  // T: detik sejak mulai, t: jam goyang
  function hitung(T, t, px = 0, py = 0) {
    Z.fill(-1e9); mat.fill(0);
    gy = px * .22; gx = py * .1;
    cyw = Math.cos(gy); syw = Math.sin(gy); cpt = Math.cos(gx); spt = Math.sin(gx);

    if (daun) for (const [n, d] of DAUNAN.entries()) {
      const g = easeOut((T - d.t * 1.5) / 1.9); if (g <= 0) continue;
      const L = d.L * g, nu = Math.ceil((L * sk) / ch * 2.2) + 4, nv = Math.ceil((d.W * 2 * sk) / cw * 1.9) + 3;
      let r = 0, y = 0; const ca = Math.cos(d.az), sa = Math.sin(d.az), gl = .05 * Math.sin(t * .6 + n * 1.3);
      for (let i = 0; i <= nu; i++) {
        const u = i / nu, e = mix(d.e0, d.e1, u ** 1.4) + gl * u;
        r += (Math.cos(e) * L) / nu; y += (Math.sin(e) * L) / nu;
        const w = d.W * mix(.5, 1, g) * lanset(clamp(u, .02, .999), .5, .72);
        for (let j = 0; j <= nv; j++) {
          const v = (j / nv) * 2 - 1, lip = Math.abs(v) * w * .45;
          const x = d.x + ca * r - sa * v * w * .55 - Math.sin(e) * ca * v * w * .8, yy = y + Math.cos(e) * v * w * .8 + lip * .4;
          const sorot = .5 + .3 * v * (ca > 0 ? -1 : 1) + .12 * Math.cos(v * Math.PI * 3.5) - .3 * Math.exp(-((v / .1) ** 2));
          titik(x, yy, d.z + sa * r * .6 + lip, DAUN, clamp(sorot * mix(.55, 1, smooth(0, .5, u))), 0);
        }
      }
    }

    const ujung = TANGKAI.map((s) => easeOut((T - s.t) / 2.1));
    for (const [n, s] of TANGKAI.entries()) {
      const g = ujung[n]; if (g <= 0) continue;
      const m = Math.ceil((3 * sk) / Math.min(cw, ch) * 1.6);
      for (let i = 0; i <= m * g; i++) {
        const u = i / m; bez(s.p, u, A); bez(s.p, Math.min(1, u + .02), B);
        const dx = goyang(A[1], t, n * 1.7), kem = (B[0] - A[0]) / Math.max(.001, B[1] - A[1]);
        const huruf = kem > .35 ? 2 : kem < -.35 ? 3 : 1, teb = mix(1.5, .7, u) * Math.max(1, cw / 4);
        for (let k = -1; k <= 1; k++) titik(A[0] + dx + (k * teb) / sk, A[1], A[2], BATANG, .74 - k * .2, huruf);
      }
    }

    const tanam = (f, b, besar, kun) => {
      const s = TANGKAI[f.k]; bez(s.p, f.at, A);
      const d0 = goyang(A[1], t, f.k * 1.7), d1 = goyang(f.yy, t, f.k * 1.7 + .25);
      const m = kun ? 1 : easeOut(b * 1.3);
      // kuncup menempel dekat tangkai, lalu maju ke tempatnya saat mekar
      const x = mix(mix(A[0], f.x, .55), f.x, m) + d1, y = mix(mix(A[1], f.yy, .6) + .1 * f.s, f.yy, m), z = mix(mix(A[2], f.z, .5), f.z, m);
      garis([A[0] + d0, A[1], A[2]], [mix(A[0], x, .35) + d0 * .5, mix(A[1], y, .75), mix(A[2], z, .4) - .1], [x, y, z - .02], 1, .9, .7);
      return [x, y, z];
    };
    for (const f of kuncup) {
      const g = easeOut((ujung[f.k] - f.at * .93) / .07); if (g <= 0) continue;
      const [x, y, z] = tanam(f, 0, g, true);
      if (f.g.b !== f.b) { HELAI.forEach((h, i) => bentukHelai(f.g.helai[i], h, f.b)); f.g.b = f.b; }
      rot(.25, -1.25, 0, R); // sumbu kuncup ke atas, lalu miringkan
      const c = Math.cos(f.a), s = Math.sin(f.a);
      for (let q = 0; q < 3; q++) { const u = R[q], v = R[q + 3]; R[q] = c * u - s * v; R[q + 3] = s * u + c * v; }
      f.g.helai.forEach((h) => gambar(h, R, x, y, z, f.s * g, .8));
    }
    for (const [n, f] of bunga.entries()) {
      const ada = easeOut((ujung[f.k] - f.at * .9) / .12); if (ada <= 0) continue;
      const b = easeIO((T - 1.75 - f.d * .32) / 1.9);
      const [x, y, z] = tanam(f, b, ada, false);
      if (f.g.b !== b) { HELAI.forEach((h, i) => bentukHelai(f.g.helai[i], h, b)); bentukLidah(f.g.lidah, b); bentukTugu(f.g.tugu, b); f.g.b = b; }
      const w = n * 2.1, miring = f.x * -.5;
      rot(mix(.2, f.y, b) + .07 * Math.sin(t * .8 + w), mix(-1.15, f.p, b) + .05 * Math.sin(t * .63 + w), mix(miring, f.r, b) + .025 * Math.sin(t * .5 + w), R);
      const s = f.s * mix(.62, 1, b) * mix(.25, 1, ada), red = mix(.8, 1, clamp((f.z + .1) / .5));
      f.g.helai.forEach((h) => gambar(h, R, x, y, z, s, red));
      if (b > .02) { gambar(f.g.lidah, R, x, y, z, s, Math.max(red, .92)); gambar(f.g.tugu, R, x, y, z, s, 1); }
    }
    // sel yang tertutup benda lebih depan di sebelahnya digelapkan, supaya tiap helai terpisah
    for (let r = 1, i; r < rows - 1; r++) for (let c = 2; c < cols - 2; c++) {
      i = r * cols + c; if (!mat[i] || mat[i] === HITAM) continue;
      const z = Z[i] + .07;
      if (Z[i - 1] > z || Z[i + 1] > z || Z[i - cols] > z || Z[i + cols] > z) lum[i] *= .42;
      else if (Z[i - 2] > z || Z[i + 2] > z) lum[i] *= .7;
    }
    if (barisPotong < rows) for (let i = Math.max(0, barisPotong) * cols; i < n; i++) if (mat[i] === DAUN || mat[i] === BATANG) mat[i] = 0;
    // pinggiran sewarna latar di sekeliling bunga, supaya bersih saat menutupi tulisan
    for (let r = 1, i; r < rows - 1; r++) for (let c = 2; c < cols - 2; c++) {
      i = r * cols + c; if (mat[i]) continue;
      if (padat(i - 1) || padat(i + 1) || padat(i - 2) || padat(i + 2) || padat(i - cols) || padat(i + cols)) mat[i] = PINGGIR;
    }
  }
  return { cols, rows, mat, lum, arah, hitung };
}

/* Pilih huruf untuk satu sel */
export function pilihHuruf(m, l, d, c, r, terang) {
  if (m === PINGGIR) return 0;
  if (m === BATANG) return d === 2 ? 8 : d === 3 ? 9 : 7;
  if (m === HITAM) return l > .33 ? 2 : l > .2 ? 1 : 0;
  if (m === BINTIL) return 6;
  // di latar putih huruf adalah tinta: bagian gelap yang rapat
  if (terang) l = m === DAUN ? .85 - l * .75 : 1.02 - l;
  if (l < .1) return 0; if (l < .16) return 1; if (l < .27) return 2; if (l < .38) return 3; if (l < .5) return 4; if (l < .6) return 5;
  return NAMA[(c + r * 3) % NAMA.length];
}

/* ---------- Warna ---------- */
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const gradasi = (...w) => { const k = w.map(hex); return (l) => { const x = clamp(l) * (k.length - 1), i = Math.min(k.length - 2, x | 0); return k[i].map((v, j) => mix(v, k[i + 1][j], x - i)); }; };
export const TEMA = {
  // Black Orchid di latar hitam: kelopak magenta, lidah hitam bertepi pink
  brand: {
    [PINGGIR]: [gradasi("#17111c", "#17111c"), "#17111c"],
    [DAUN]: [gradasi("#6d1f8f", "#c433cb"), "#17111c"], [BATANG]: [gradasi("#c433cb", "#ed9fce"), "#17111c"],
    [KELOPAK]: [gradasi("#17111c", "#17111c", "#50116d"), "#c433cb"], [TEPI]: [gradasi("#17111c", "#a313ae"), "#ed9fce"],
    [HITAM]: [gradasi("#50116d", "#c433cb"), "#17111c"], [BINTIL]: [gradasi("#ed9fce", "#ed9fce"), "#17111c"], [TUGU]: [gradasi("#17111c", "#50116d"), "#f8eff4"],
  },
  hitam: {
    [PINGGIR]: [gradasi("#0d0d0d", "#0d0d0d"), "#0d0d0d"],
    [DAUN]: [gradasi("#2b2f0f", "#737b28", "#b9be45"), "#0d0d0d"], [BATANG]: [gradasi("#3b4014", "#a9ad3e"), "#0d0d0d"],
    [KELOPAK]: [gradasi("#40370a", "#b5a127", "#fce746", "#fff6a6"), "#0d0d0d"], [TEPI]: [gradasi("#6b6430", "#f4eeb0", "#ffffff"), "#0d0d0d"],
    [HITAM]: [gradasi("#2a0d08", "#7c2417"), "#0d0d0d"], [BINTIL]: [gradasi("#e2412f", "#e2412f"), "#0d0d0d"], [TUGU]: [gradasi("#8f7f1c", "#fff6a6"), "#0d0d0d"],
  },
  putih: {
    [PINGGIR]: [gradasi("#ffffff", "#ffffff"), "#ffffff"],
    [DAUN]: [gradasi("#0d0d0d", "#0d0d0d"), "#ffffff"], [BATANG]: [gradasi("#0d0d0d", "#0d0d0d"), "#ffffff"],
    [KELOPAK]: [gradasi("#0d0d0d", "#0d0d0d", "#6b5a00"), "#fce746"], [TEPI]: [gradasi("#0d0d0d", "#6b5a00"), "#fffbe0"],
    [HITAM]: [gradasi("#0d0d0d", "#e2412f"), "#0d0d0d"], [BINTIL]: [gradasi("#e2412f", "#e2412f"), "#0d0d0d"], [TUGU]: [gradasi("#0d0d0d", "#8a7600"), "#fff8c9"],
  },
};
// Tema dengan sel berwarna penuh: huruf menjadi tinta di atasnya
const TINTA = new Set(["putih", "brand"]);
function tabelWarna(tema) {
  const F = new Uint8Array(9 * 64 * 3), B = new Uint8Array(9 * 3);
  for (let m = 1; m < 9; m++) { const [f, b] = TEMA[tema][m]; B.set(hex(b), m * 3); for (let l = 0; l < 64; l++) F.set(f(l / 63).map(Math.round), (m * 64 + l) * 3); }
  return { F, B };
}

/* ---------- Tampilan di kanvas ---------- */
const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
const FS = `precision highp float;uniform sampler2D f,b,a;uniform vec2 sel,kisi;uniform float tinggi;
void main(){vec2 q=vec2(gl_FragCoord.x,tinggi-gl_FragCoord.y)/sel;vec2 c=floor(q);if(c.x>=kisi.x||c.y>=kisi.y)discard;
vec2 k=(c+.5)/kisi;vec4 B=texture2D(b,k);if(B.a<.5)discard;vec4 F=texture2D(f,k);vec2 e=q-c;
float g=floor(F.a*255.+.5);float t=texture2D(a,vec2((g+e.x)/${HURUF.length}.,e.y)).r;gl_FragColor=vec4(mix(B.rgb,F.rgb,t),1.);}`;

export function mulaiAnggrek(kanvas, opsi = {}) {
  let tema = opsi.tema || "hitam", mesin, W, H, dpr, cw, ch, warna = tabelWarna(tema);
  let jalan = false, tampak = true, awal = 0, jam = 0, lalu = 0, raf = 0, diam = !!opsi.diam, T = diam || opsi.mekar ? 99 : 0, px = 0, py = 0, tx = 0, ty = 0;
  const gl = kanvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  const c2 = gl ? null : kanvas.getContext("2d");
  let FT, BT, tex = {}, prog;

  function siapGL() {
    const s = (t, x) => { const o = gl.createShader(t); gl.shaderSource(o, x); gl.compileShader(o); return o; };
    prog = gl.createProgram(); gl.attachShader(prog, s(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, s(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, "p"); gl.vertexAttribPointer(gl.getAttribLocation(prog, "p"), 2, gl.FLOAT, false, 0, 0);
    ["f", "b", "a"].forEach((n, i) => {
      tex[n] = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[n]);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.uniform1i(gl.getUniformLocation(prog, n), i);
    });
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  }
  function peta(n) { // lembar huruf seukuran sel
    const a = document.createElement("canvas"), w = Math.round(cw * dpr), h = Math.round(ch * dpr); a.width = w * HURUF.length; a.height = h;
    const x = a.getContext("2d"); x.fillStyle = "#000"; x.fillRect(0, 0, a.width, h); x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle";
    x.font = `800 ${Math.round(h * 1.02)}px ui-monospace, Menlo, Consolas, "Roboto Mono", monospace`;
    [...HURUF].forEach((c, i) => { x.save(); x.beginPath(); x.rect(i * w, 0, w, h); x.clip(); x.fillText(c, (i + .5) * w, h * .53); x.restore(); });
    return a;
  }
  function ukur() {
    const r = kanvas.getBoundingClientRect(); if (!r.width || !r.height) return;
    W = r.width; H = r.height; dpr = Math.min(3, window.devicePixelRatio || 1);
    // sel bulat dalam piksel perangkat supaya huruf tajam
    cw = opsi.sel ? opsi.sel(W, H) : Math.max(3, Math.min(4.5, 2.6 + W / 900)); cw = Math.round(cw * dpr) / dpr; ch = Math.round(cw * 1.62 * dpr) / dpr;
    kanvas.width = Math.round(W * dpr); kanvas.height = Math.round(H * dpr);
    const cols = Math.ceil(W / cw), rows = Math.ceil(H / ch);
    mesin = buatMesin(cols, rows, cw, ch, opsi.tata ? { ...opsi.tata(W, H), potong: opsi.potong?.(W, H) } : { cx: W / 2, cy: H, sk: Math.min(W / 2.35, H / 3.2) });
    FT = new Uint8Array(cols * rows * 4); BT = new Uint8Array(cols * rows * 4);
    if (gl) {
      gl.viewport(0, 0, kanvas.width, kanvas.height);
      gl.uniform2f(gl.getUniformLocation(prog, "sel"), Math.round(cw * dpr), Math.round(ch * dpr)); gl.uniform2f(gl.getUniformLocation(prog, "kisi"), cols, rows); gl.uniform1f(gl.getUniformLocation(prog, "tinggi"), kanvas.height);
      gl.activeTexture(gl.TEXTURE2); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, peta());
    }
    lukis();
  }
  function lukis() {
    if (!mesin) return;
    mesin.hitung(T, jam, px, py);
    const { cols, rows, mat, lum, arah } = mesin, { F, B } = warna;
    if (c2) { c2.setTransform(dpr, 0, 0, dpr, 0, 0); c2.clearRect(0, 0, W, H); c2.font = `800 ${ch}px monospace`; c2.textAlign = "center"; c2.textBaseline = "middle"; }
    for (let r = 0, i = 0; r < rows; r++) for (let c = 0; c < cols; c++, i++) {
      const m = mat[i], o = i * 4; if (!m) { BT[o + 3] = 0; continue; }
      const l = lum[i], g = pilihHuruf(m, l, arah[i], c, r, TINTA.has(tema)), k = (m * 64 + ((l * 63) | 0)) * 3;
      if (c2) { c2.fillStyle = `rgb(${B[m * 3]},${B[m * 3 + 1]},${B[m * 3 + 2]})`; c2.fillRect(c * cw, r * ch, cw + .5, ch + .5); c2.fillStyle = `rgb(${F[k]},${F[k + 1]},${F[k + 2]})`; c2.fillText(HURUF[g], (c + .5) * cw, (r + .53) * ch); continue; }
      FT[o] = F[k]; FT[o + 1] = F[k + 1]; FT[o + 2] = F[k + 2]; FT[o + 3] = g;
      BT[o] = B[m * 3]; BT[o + 1] = B[m * 3 + 1]; BT[o + 2] = B[m * 3 + 2]; BT[o + 3] = 255;
    }
    if (gl) {
      gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, FT);
      gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, BT);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  // 30 gambar per detik saat mekar, 20 saat hanya bergoyang: cukup halus, hemat baterai
  function putar(now) {
    raf = requestAnimationFrame(putar);
    const jeda = T < LAMA ? 31 : 48; if (now - lalu < jeda) return;
    const dt = Math.min(.1, (now - lalu) / 1000); lalu = now; T += dt; jam += dt;
    px += (tx - px) * .12; py += (ty - py) * .12; lukis();
  }
  function atur() {
    const mau = !diam && tampak && !document.hidden && !c2;
    if (mau && !jalan) { jalan = true; lalu = performance.now(); raf = requestAnimationFrame(putar); }
    if (!mau && jalan) { jalan = false; cancelAnimationFrame(raf); }
  }
  if (gl) siapGL(); else T = 99;
  const ro = new ResizeObserver(ukur); ro.observe(kanvas);
  const io = new IntersectionObserver((e) => { tampak = e[e.length - 1].isIntersecting; atur(); }); io.observe(kanvas);
  document.addEventListener("visibilitychange", atur);
  kanvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); cancelAnimationFrame(raf); jalan = false; });
  kanvas.addEventListener("webglcontextrestored", () => { siapGL(); ukur(); atur(); });
  ukur(); atur();
  return {
    ulang() { if (c2) return; T = 0; diam = false; atur(); },
    henti(x) { diam = x; if (x && T < LAMA) { T = 99; lukis(); } atur(); },
    ganti(t) { tema = t; warna = tabelWarna(t); lukis(); },
    arah(x, y) { tx = x; ty = y; },
    lompat(t) { T = t; diam = true; atur(); lukis(); },
    get diam() { return diam; }, bergerak: !!gl,
    lepas() { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); document.removeEventListener("visibilitychange", atur); },
  };
}
