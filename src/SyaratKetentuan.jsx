import { useEffect } from "react";
import {
  WA_TAMPIL,
  waHref,
  BANK,
  FREE_ONGKIR_MIN,
  INSTANT_SUBSIDY,
  INSTANT_SUBSIDY_THRESHOLD,
} from "./App.jsx";

/* =====================================================================
   SYARAT & KETENTUAN INYATIGA
   Disusun mengikuti struktur "Terms & Conditions Template #1: Retail"
   dari Midtrans, lalu disesuaikan dengan aturan yang berlaku di website.
   Ubah PEMILIK / BERLAKU_SEJAK di bawah bila ada perubahan.
   ===================================================================== */
const PEMILIK = "Nicola Aryandi Putra";
const DOMISILI = "Samarinda, Kalimantan Timur";
const BERLAKU_SEJAK = "8 Desember 2026";

const rp = (n) => "Rp" + n.toLocaleString("id-ID");

// Satu bagian = { id, judul, isi: [paragraf (string) | { list: [string] }] }
const BAGIAN = [
  {
    id: "ketentuan-penggunaan",
    judul: "Ketentuan Penggunaan",
    isi: [
      "Website INYATIGA disediakan untuk kamu sebagai pengguna dengan syarat kamu menerima seluruh syarat, ketentuan, dan pemberitahuan yang tercantum atau dirujuk di halaman ini, serta syarat, ketentuan, perjanjian, dan pemberitahuan tambahan yang berlaku pada halaman atau bagian tertentu dari website ini.",
    ],
  },
  {
    id: "gambaran-umum",
    judul: "Gambaran Umum",
    isi: [
      "Dengan menggunakan website ini, kamu menyetujui seluruh syarat, ketentuan, dan pemberitahuan di halaman ini, serta panduan atau aturan lain yang berlaku pada bagian mana pun dari website ini, tanpa batasan atau pengecualian. Mohon baca dengan saksama.",
      "Jika kamu tidak menyetujui Syarat & Ketentuan ini, kamu harus segera meninggalkan website dan berhenti menggunakan informasi maupun produk dari website ini.",
    ],
  },
  {
    id: "perubahan",
    judul: "Perubahan Website serta Syarat & Ketentuan",
    isi: [
      "INYATIGA berhak mengubah, memperbarui, atau menghentikan syarat, ketentuan, dan pemberitahuan yang berlaku di website ini, termasuk tautan, konten, informasi, harga, dan materi lain yang ditawarkan, sewaktu-waktu tanpa pemberitahuan sebelumnya atau kewajiban lebih lanjut kepada kamu, kecuali bila dinyatakan lain.",
      "Kami berhak menyesuaikan harga dari waktu ke waktu. Jika terjadi kesalahan harga, kesalahan sistem, atau ketidaksesuaian rincian pesanan (misalnya total pembayaran tidak sesuai harga katalog), INYATIGA berhak menolak atau membatalkan pesanan tersebut. Bila pesanan sudah dibayar, dana dikembalikan penuh.",
      "Dengan tetap menggunakan website setelah perubahan tersebut, kamu dianggap setuju untuk terikat pada perubahan itu.",
    ],
  },
  {
    id: "hak-cipta",
    judul: "Hak Cipta",
    isi: [
      "Website ini dimiliki dan dikelola oleh INYATIGA. Kecuali dinyatakan lain, seluruh materi di website ini, termasuk nama dan logo INYATIGA, desain produk, grafis, foto, dan teks, adalah milik INYATIGA dan dilindungi oleh hukum hak cipta Republik Indonesia serta hukum hak cipta lain yang berlaku.",
      "Tidak ada materi yang diterbitkan INYATIGA di website ini, baik seluruhnya maupun sebagian, yang boleh disalin, diperbanyak, diubah, diterbitkan ulang, diunggah, diunggah ke media sosial, dikirim, atau disebarkan dalam bentuk atau cara apa pun tanpa izin tertulis dari INYATIGA.",
    ],
  },
  {
    id: "akun",
    judul: "Pendaftaran Akun",
    isi: [
      "Kamu dapat berbelanja tanpa akun. Akun bersifat opsional dan dapat dibuat dengan email dan password untuk menyimpan data pengiriman sehingga checkout berikutnya lebih cepat.",
      {
        list: [
          "Kamu wajib memberikan data yang benar, akurat, dan terbaru pada formulir pendaftaran, dan memverifikasi email melalui link yang kami kirim.",
          "Kamu bertanggung jawab penuh menjaga kerahasiaan email dan password akunmu, serta atas semua aktivitas yang terjadi melalui akunmu.",
          "Kamu tidak boleh menyalahgunakan atau membagikan password, memalsukan identitas atau hubungan dengan pihak lain, menyamar sebagai orang atau badan lain, atau mendaftarkan email milik orang lain.",
          "Demi keamanan, akun dikunci sementara selama 15 menit setelah 5 kali salah memasukkan password.",
          "INYATIGA berhak menangguhkan atau menutup akun yang terindikasi disalahgunakan.",
          "Kamu dapat meminta penghapusan akun kapan saja melalui WhatsApp kami.",
        ],
      },
    ],
  },
  {
    id: "komunikasi",
    judul: "Komunikasi Elektronik",
    isi: [
      "Dengan berbelanja atau membuat akun, kamu setuju INYATIGA dapat mengirimkan pesan melalui email dan/atau WhatsApp yang berkaitan dengan pesananmu, seperti konfirmasi pesanan, instruksi pembayaran, status pengiriman, verifikasi email, dan reset password.",
      "Informasi promo, produk baru, dan penawaran khusus hanya kami kirimkan jika kamu menyetujuinya (kotak persetujuan promo saat mendaftar atau di halaman akun). Kamu dapat berhenti menerima promo kapan saja dengan menghapus centang \"Kirimi saya info promo\" di halaman akun, atau dengan menghubungi kami lewat WhatsApp.",
    ],
  },
  {
    id: "deskripsi-produk",
    judul: "Deskripsi Produk",
    isi: [
      "Kami selalu berusaha menampilkan informasi, ukuran, dan warna produk di website seakurat mungkin. Namun, kami tidak dapat menjamin tampilan warna di layar perangkatmu sama persis dengan warna produk sebenarnya, karena hal ini bergantung pada kualitas dan pengaturan layar.",
      "Ketersediaan stok ditampilkan di website dan dapat berubah sewaktu-waktu. Ukuran yang stoknya habis tidak dapat dipilih. Jika setelah pesanan dibuat ternyata stok tidak tersedia, kami akan menghubungimu untuk menawarkan penggantian atau pembatalan dengan pengembalian dana penuh.",
    ],
  },
  {
    id: "pemesanan-pembayaran",
    judul: "Pemesanan dan Pembayaran",
    isi: [
      {
        list: [
          "Seluruh harga ditampilkan dalam Rupiah (Rp). Setiap pesanan mendapat nomor pesanan dengan format #INY-YYYYMMDD-XXX.",
          `Pembayaran saat ini dapat dilakukan melalui QRIS atau transfer ke rekening ${BANK.bank} ${BANK.no} a.n. ${BANK.nama}. Metode pembayaran lain, termasuk melalui payment gateway pihak ketiga, dapat ditambahkan dan akan ditampilkan saat checkout.`,
          "Total pembayaran memuat kode unik 2 digit (Rp1 sampai Rp99) di digit terakhir untuk memudahkan verifikasi. Kode unik WAJIB disertakan: bayar tepat sesuai nominal yang tertera, tanpa dibulatkan. Kode unik merupakan bagian dari total pembayaran.",
          `Setelah membayar, kirim bukti pembayaran beserta nomor pesanan melalui WhatsApp ${WA_TAMPIL}. Pesanan diproses setelah pembayaran terverifikasi.`,
          "Pesanan yang belum dibayar dalam 24 jam sejak dibuat dapat dibatalkan secara otomatis, dan stok produk dikembalikan.",
          "Pembatalan oleh pembeli hanya dapat dilakukan sebelum pesanan dikirim, dengan menghubungi kami lewat WhatsApp. Pesanan yang sudah dibayar lalu dibatalkan sebelum dikirim akan mendapat pengembalian dana penuh ke rekening yang kamu tentukan.",
        ],
      },
    ],
  },
  {
    id: "voucher",
    judul: "Voucher dan Promo",
    isi: [
      {
        list: [
          "Satu pesanan hanya dapat menggunakan satu kode voucher.",
          "Setiap voucher memiliki syarat masing-masing, seperti minimal belanja, masa berlaku, kuota, dan batas pemakaian per nomor WhatsApp. Voucher hanya berlaku bila seluruh syaratnya terpenuhi saat pesanan dikonfirmasi.",
          "Potongan voucher dihitung dari subtotal harga produk (tidak termasuk ongkos kirim) dan tidak dapat diuangkan.",
          "Jika pesanan dibatalkan, kuota pemakaian voucher dikembalikan.",
          "INYATIGA berhak membatalkan pesanan atau potongan yang diperoleh dengan cara curang atau menyalahgunakan voucher.",
        ],
      },
    ],
  },
  {
    id: "pengiriman",
    judul: "Pengiriman dan Ongkos Kirim",
    isi: [
      {
        list: [
          "Pengiriman tersedia ke seluruh Indonesia melalui JNE Reguler dan J&T Express. Kurir Instan hanya tersedia untuk alamat di Kota Samarinda.",
          "Pembeli juga dapat memilih Ambil di Toko tanpa ongkos kirim. Alamat dan waktu pengambilan dikonfirmasi admin lewat WhatsApp setelah pembayaran terverifikasi.",
          "Ongkos kirim di website dihitung dari alamat tujuan dan perkiraan berat paket. Jika tarif resmi kurir berbeda, admin akan mengonfirmasi lewat WhatsApp sebelum pesanan dikirim.",
          `Gratis ongkir berlaku ke seluruh provinsi di Indonesia untuk belanja produk di atas ${rp(FREE_ONGKIR_MIN)}, dihitung setelah potongan voucher.`,
          `Untuk Kurir Instan dengan tarif di atas ${rp(INSTANT_SUBSIDY_THRESHOLD)}, INYATIGA memberikan subsidi ongkir sebesar ${rp(INSTANT_SUBSIDY)}.`,
          "Estimasi waktu pengiriman mengikuti layanan kurir dan bukan jaminan dari INYATIGA. Nomor resi dikirimkan melalui WhatsApp setelah pesanan dikirim.",
          "Pastikan alamat, kecamatan, kota, provinsi, kode pos, dan nomor WhatsApp yang kamu isi sudah benar. INYATIGA tidak bertanggung jawab atas keterlambatan atau kegagalan pengiriman akibat data alamat yang keliru.",
        ],
      },
    ],
  },
  {
    id: "risiko-kehilangan",
    judul: "Risiko Kehilangan",
    isi: [
      "Seluruh produk yang dibeli dari INYATIGA dikirim berdasarkan perjanjian pengiriman. Artinya, risiko kehilangan dan kepemilikan atas produk berpindah kepadamu saat produk kami serahkan kepada kurir. Jika paket hilang atau rusak dalam pengiriman, kami akan membantu proses klaim kepada pihak kurir.",
    ],
  },
  {
    id: "pengembalian",
    judul: "Ketentuan Pengembalian (Retur) dan Penukaran",
    isi: [
      {
        list: [
          "Pengajuan retur atau penukaran ukuran dilakukan paling lambat 7 hari sejak produk diterima.",
          "Produk harus dalam kondisi asli: belum dipakai, belum dicuci, dan tidak rusak.",
          "Seluruh label/tag produk harus masih terpasang.",
          "Produk yang dibeli dalam program sale (obral) tidak dapat dikembalikan.",
          "Penukaran ukuran bergantung pada ketersediaan stok.",
          "Ajukan retur melalui WhatsApp dengan menyertakan nomor pesanan serta foto atau video produk.",
        ],
      },
      "Catatan: ongkos kirim dan biaya penanganan tidak dapat dikembalikan, kecuali jika produk yang kamu terima cacat produksi atau tidak sesuai pesanan karena kesalahan kami. Dalam hal ini, ongkos kirim penukaran ditanggung INYATIGA.",
    ],
  },
  {
    id: "privasi",
    judul: "Kebijakan Privasi",
    isi: [
      "INYATIGA memahami bahwa privasi sangat penting bagi pelanggan kami. Informasi yang kamu berikan tidak akan disalahgunakan atau dijual kepada pihak mana pun.",
      {
        list: [
          "Data yang kami kumpulkan: nama, nomor WhatsApp, email, alamat pengiriman (termasuk kecamatan, kota, provinsi, dan kode pos), rincian pesanan, dan informasi pembayaran yang kamu kirimkan kepada kami.",
          "Data tersebut hanya kami gunakan untuk memproses dan mengirim pesanan, layanan akun, layanan pelanggan, dan, hanya jika kamu menyetujuinya, mengirimkan informasi promo.",
          "Data hanya dibagikan sebatas yang diperlukan kepada perusahaan ekspedisi untuk pengiriman, penyedia layanan pembayaran, dan penyedia layanan teknologi yang kami gunakan untuk menjalankan website dan menyimpan data pesanan.",
          "Website ini mencatat statistik kunjungan secara anonim dan agregat melalui Vercel Web Analytics, seperti halaman yang dibuka, sumber kunjungan, jenis perangkat, browser, dan negara. Statistik ini kami gunakan untuk memperbaiki website dan layanan, tanpa cookie dan tanpa data yang mengidentifikasi kamu secara pribadi.",
          "Password akun disimpan dalam bentuk terenkripsi (hash) sehingga tidak dapat dibaca oleh kami. Browsermu menyimpan penanda sesi login agar kamu tetap masuk; penanda ini dihapus saat kamu keluar.",
          "Data disimpan selama diperlukan untuk keperluan pesanan, layanan pelanggan, dan pencatatan usaha. Sesuai Undang-Undang Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi, kamu dapat meminta akses, perbaikan, atau penghapusan data pribadimu, serta menarik persetujuan promo, dengan menghubungi kami.",
          "Kami menerapkan langkah pengamanan yang wajar untuk melindungi data, namun tidak ada sistem elektronik yang sepenuhnya bebas risiko.",
        ],
      },
    ],
  },
  {
    id: "ganti-rugi",
    judul: "Ganti Rugi",
    isi: [
      "Kamu setuju untuk membebaskan, membela, dan melindungi INYATIGA dari segala klaim, tuntutan, kerugian, atau biaya dari pihak ketiga (termasuk biaya hukum yang wajar) yang timbul dari atau berkaitan dengan penggunaanmu atas website ini yang melanggar Syarat & Ketentuan ini.",
    ],
  },
  {
    id: "penyangkalan",
    judul: "Penyangkalan",
    isi: [
      "INYATIGA tidak bertanggung jawab atas ketepatan, kebenaran, ketepatan waktu, atau isi materi yang disediakan di website ini. Kamu tidak boleh menganggap materi di website ini selalu diperbarui atau selalu memuat informasi terkini. INYATIGA tidak bertanggung jawab menyediakan konten atau materi yang telah kedaluwarsa atau telah dihapus dari website.",
    ],
  },
  {
    id: "hukum",
    judul: "Hukum yang Berlaku",
    isi: [
      "Syarat & Ketentuan ini diatur oleh dan ditafsirkan berdasarkan hukum yang berlaku di Republik Indonesia. Setiap perselisihan akan diselesaikan terlebih dahulu secara musyawarah.",
    ],
  },
  {
    id: "pertanyaan",
    judul: "Pertanyaan dan Masukan",
    isi: [
      "Kami terbuka atas pertanyaan, komentar, dan masukan mengenai privasi, informasi yang kami kumpulkan tentang kamu, maupun hal lainnya. Silakan hubungi kami:",
      {
        list: [
          `WhatsApp: ${WA_TAMPIL} (setiap hari 08.00–22.00 WITA; di luar jam tersebut balasan bisa lebih lambat)`,
          "Instagram: @inyatiga",
        ],
      },
    ],
  },
];

export default function SyaratKetentuan() {
  useEffect(() => {
    document.title = "Syarat & Ketentuan | INYATIGA";
  }, []);

  return (
    <div className="min-h-screen bg-white text-black font-sans">
      <header className="border-b border-neutral-200">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between">
          <a href="/" className="flex items-center gap-3" aria-label="INYATIGA, ke beranda">
            <img src="/logo-bekantan.png" alt="" className="h-10 w-auto" />
            <img src="/logo-wordmark.png" alt="INYATIGA" className="h-3 w-auto" />
          </a>
          <a href="/" className="text-[11px] tracking-[0.18em] uppercase hover:text-[#d63a25]">
            ← Kembali ke toko
          </a>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-10">
        <div className="font-mono text-[11px] tracking-widest text-neutral-500">INYATIGA</div>
        <h1 className="text-2xl md:text-3xl font-bold uppercase tracking-wide mt-1">
          Syarat &amp; Ketentuan
        </h1>
        <p className="text-sm text-neutral-500 mt-2">Berlaku sejak {BERLAKU_SEJAK}</p>

        <nav
          aria-label="Daftar isi"
          className="mt-8 border border-neutral-200 bg-neutral-50 p-4 text-sm"
        >
          <div className="text-xs font-bold tracking-widest mb-2">DAFTAR ISI</div>
          <ol className="list-decimal pl-5 space-y-1 md:columns-2 md:gap-8">
            {BAGIAN.map((b) => (
              <li key={b.id}>
                <a href={`#${b.id}`} className="hover:underline">
                  {b.judul}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <ol className="mt-10 space-y-8">
          {BAGIAN.map((b, i) => (
            <li key={b.id} id={b.id} className="scroll-mt-6">
              <h2 className="text-sm font-bold tracking-[0.12em] uppercase">
                {i + 1}. {b.judul}
              </h2>
              <div className="mt-2 space-y-3 text-sm leading-relaxed text-neutral-800">
                {b.isi.map((x, j) =>
                  typeof x === "string" ? (
                    <p key={j}>{x}</p>
                  ) : (
                    <ul key={j} className="list-disc pl-5 space-y-1.5">
                      {x.list.map((t, k) => (
                        <li key={k}>{t}</li>
                      ))}
                    </ul>
                  )
                )}
              </div>
            </li>
          ))}
        </ol>

        <section className="mt-12 pt-6 border-t border-neutral-300 text-sm text-neutral-700">
          <h2 className="font-bold">Pemberitahuan Hukum</h2>
          <p className="mt-1">
            INYATIGA adalah merek milik {PEMILIK}, {DOMISILI}.
          </p>
          <p>Hak Cipta © 2026 INYATIGA. Seluruh hak dilindungi.</p>
          <a
            href={waHref("Halo INYATIGA 👋\nSaya mau bertanya tentang Syarat & Ketentuan:\n\n[tulis pertanyaanmu]")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block mt-5 bg-[#25D366] text-black font-bold px-4 py-2 text-sm"
          >
            Tanya lewat WhatsApp
          </a>
        </section>
      </main>
    </div>
  );
}
