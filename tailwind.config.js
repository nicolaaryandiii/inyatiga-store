// Brand INYATIGA "Black Orchid". black, white, dan neutral ditimpa supaya semua kelas
// yang sudah ada ikut palet. Putih murni (mis. latar QRIS) ditulis bg-[#fff].
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        black: "#17111C", // Hitam Anggrek
        white: "#F8EFF4", // Putih Kelopak
        ungu: "#50116D", // Ungu Kelopak
        magenta: { DEFAULT: "#C433CB", tua: "#A313AE" }, // Magenta Lidah; tua untuk teks kecil di latar terang
        pink: "#ED9FCE", // Pink Bunga
        neutral: {
          50: "#F2E6ED",
          100: "#EBDDE6",
          200: "#DFCDD9",
          300: "#CBB5C5",
          400: "#96809A",
          500: "#6F5B76",
          600: "#5A4762",
          700: "#46354E",
          800: "#33263A",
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
