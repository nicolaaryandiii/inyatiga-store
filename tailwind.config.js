const warna = (n) => `rgb(var(--${n}) / <alpha-value>)`;

// Brand INYATIGA "Black Orchid". black, white, dan neutral ditimpa supaya semua kelas
// yang sudah ada ikut palet. Nilainya di src/index.css; di dalam .gelap hitam dan putih bertukar.
// Putih murni (mis. latar QRIS) ditulis bg-[#fff].
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        black: warna("black"), // Hitam Anggrek (teks)
        white: warna("white"), // Putih Kelopak (latar)
        ungu: "#50116D", // Ungu Kelopak
        magenta: { DEFAULT: "#C433CB", tua: warna("aksen") }, // Magenta Lidah; tua untuk teks kecil di latar terang
        pink: "#ED9FCE", // Pink Bunga
        neutral: {
          50: warna("n50"),
          100: warna("n100"),
          200: warna("n200"),
          300: warna("n300"),
          400: warna("n400"),
          500: warna("n500"),
          600: warna("n600"),
          700: warna("n700"),
          800: warna("n800"),
        },
      },
      fontFamily: {
        sans: ["Archivo", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["Archivo", "ui-sans-serif", "system-ui", "sans-serif"],
        judul: ['"Bowlby One"', "Archivo", "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
