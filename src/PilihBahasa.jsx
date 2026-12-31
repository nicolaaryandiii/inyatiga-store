import { gantiBahasa, tr, useBahasa } from "./bahasa.js";

const PILIHAN = [
  ["en", "EN", "English"],
  ["id", "ID", "Bahasa Indonesia"],
];

// Tombol EN / ID di header
export default function PilihBahasa({ className = "" }) {
  const aktif = useBahasa();
  return (
    <div role="group" aria-label={tr("Language", "Bahasa")} className={`border border-neutral-300 text-[11px] tracking-[0.1em] ${className}`}>
      {PILIHAN.map(([kode, teks, nama]) => (
        <button
          key={kode}
          type="button"
          lang={kode}
          aria-label={nama}
          aria-pressed={aktif === kode}
          onClick={() => gantiBahasa(kode)}
          className={`h-8 px-2.5 ${aktif === kode ? "bg-black text-white font-bold" : "text-neutral-500 hover:text-black"}`}
        >
          {teks}
        </button>
      ))}
    </div>
  );
}
