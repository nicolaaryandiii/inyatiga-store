// Syarat & Ketentuan versi Indonesia. Isinya harus selalu sama dengan versi Inggris
// di SyaratKetentuan.jsx: urutan dan id bagian sama, ubah keduanya bersamaan.
const rp = (n) => "Rp" + n.toLocaleString("id-ID");
const daftar = (a) => new Intl.ListFormat("id-ID", { type: "conjunction" }).format(a);

export const bagianId = ({ bank, gratisMin, reguler, instan }, WA_TAMPIL) => [
  {
    id: "ketentuan-penggunaan",
    judul: "Ketentuan Penggunaan",
    isi: [
      "Website INYATIGA ditawarkan kepada Anda sebagai pengguna dengan syarat Anda menerima semua syarat, ketentuan, dan pemberitahuan yang tercantum atau dirujuk di halaman ini, serta syarat, ketentuan, perjanjian, dan pemberitahuan tambahan yang berlaku untuk halaman atau bagian tertentu dari website ini.",
    ],
  },
  {
    id: "gambaran-umum",
    judul: "Gambaran Umum",
    isi: [
      "Dengan menggunakan website ini, Anda menyetujui semua syarat, ketentuan, dan pemberitahuan di halaman ini, serta pedoman atau aturan yang berlaku untuk bagian mana pun dari website ini, tanpa batasan atau pengecualian. Mohon dibaca dengan saksama.",
      "Jika Anda tidak menyetujui Syarat & Ketentuan ini, Anda harus segera meninggalkan website dan berhenti menggunakan informasi atau produk apa pun darinya.",
    ],
  },
  {
    id: "perubahan",
    judul: "Perubahan Website dan Ketentuan Ini",
    isi: [
      "INYATIGA dapat mengubah, memperbarui, atau menghentikan syarat, ketentuan, dan pemberitahuan yang berlaku untuk website ini, termasuk tautan, konten, informasi, harga, dan materi lain yang ditawarkan, kapan saja dan tanpa pemberitahuan sebelumnya atau kewajiban lebih lanjut kepada Anda, kecuali dinyatakan lain.",
      "Kami dapat menyesuaikan harga dari waktu ke waktu. Jika terjadi kesalahan harga, kesalahan sistem, atau ketidaksesuaian rincian pesanan (misalnya, total pembayaran yang tidak sesuai dengan harga katalog), INYATIGA dapat menolak atau membatalkan pesanan. Jika pesanan sudah dibayar, pembayarannya dikembalikan sepenuhnya.",
      "Dengan terus menggunakan website setelah perubahan tersebut, Anda setuju untuk terikat dengannya.",
    ],
  },
  {
    id: "hak-cipta",
    judul: "Hak Cipta",
    isi: [
      "Website ini dimiliki dan dioperasikan oleh INYATIGA. Kecuali dinyatakan lain, semua materi di website ini, termasuk nama dan logo INYATIGA, desain produk, grafis, foto, dan teks, adalah milik INYATIGA dan dilindungi oleh undang-undang hak cipta Republik Indonesia serta undang-undang hak cipta lain yang berlaku.",
      "Materi yang diterbitkan INYATIGA di website ini, baik seluruhnya maupun sebagian, tidak boleh disalin, diperbanyak, diubah, diterbitkan ulang, diunggah, diposting ke media sosial, dikirimkan, atau didistribusikan dalam bentuk atau dengan cara apa pun tanpa izin tertulis dari INYATIGA.",
    ],
  },
  {
    id: "akun",
    judul: "Pendaftaran Akun",
    isi: [
      "Anda bisa berbelanja tanpa akun. Akun bersifat opsional dan dapat dibuat dengan alamat email dan kata sandi untuk menyimpan data pengiriman supaya checkout berikutnya lebih cepat.",
      {
        list: [
          "Anda harus memberikan informasi yang benar, akurat, dan terkini di formulir pendaftaran, dan memverifikasi email melalui tautan yang kami kirim.",
          "Anda bertanggung jawab penuh untuk menjaga kerahasiaan email dan kata sandi Anda, serta atas semua aktivitas yang terjadi melalui akun Anda.",
          "Anda tidak boleh menyalahgunakan atau membagikan kata sandi, memalsukan identitas atau afiliasi, menyamar sebagai orang atau pihak lain, atau mendaftarkan alamat email milik orang lain.",
          "Demi keamanan, akun dikunci sementara selama 15 menit setelah 5 kali salah memasukkan kata sandi.",
          "INYATIGA dapat menangguhkan atau menutup akun yang tampak disalahgunakan.",
          "Anda dapat meminta penghapusan akun kapan saja melalui WhatsApp kami.",
        ],
      },
    ],
  },
  {
    id: "komunikasi",
    judul: "Komunikasi Elektronik",
    isi: [
      "Dengan berbelanja atau membuat akun, Anda setuju bahwa INYATIGA dapat mengirim pesan melalui email dan/atau WhatsApp terkait pesanan Anda, seperti konfirmasi pesanan, petunjuk pembayaran, kabar pengiriman, verifikasi email, dan pengaturan ulang kata sandi.",
      "Kami hanya mengirim promo, kabar produk baru, dan penawaran khusus jika Anda sudah setuju menerimanya (kotak centang promo saat mendaftar atau di halaman akun). Anda dapat berhenti menerima promo kapan saja dengan menghapus centang \"Kirimi saya promo\" di halaman akun, atau dengan menghubungi kami di WhatsApp.",
    ],
  },
  {
    id: "deskripsi-produk",
    judul: "Deskripsi Produk",
    isi: [
      "Kami selalu berusaha menampilkan informasi, ukuran, dan warna produk di website seakurat mungkin. Namun, kami tidak dapat menjamin bahwa warna yang Anda lihat di layar sama persis dengan produk aslinya, karena hal ini bergantung pada kualitas dan pengaturan layar Anda.",
      "Ketersediaan stok ditampilkan di website dan dapat berubah kapan saja. Ukuran yang habis tidak dapat dipilih. Jika suatu barang ternyata tidak tersedia setelah Anda memesan, kami akan menghubungi Anda untuk menawarkan pengganti atau pembatalan dengan pengembalian dana penuh.",
    ],
  },
  {
    id: "pemesanan-pembayaran",
    judul: "Pemesanan dan Pembayaran",
    isi: [
      {
        list: [
          "Semua harga ditampilkan dalam Rupiah (Rp/IDR). Setiap pesanan mendapat nomor pesanan dengan format #INY-YYYYMMDD-XXX.",
          `Saat ini pembayaran dapat dilakukan melalui QRIS atau transfer ke rekening ${bank.bank} ${bank.no} atas nama ${bank.nama}. Metode pembayaran lain, termasuk payment gateway pihak ketiga, dapat ditambahkan dan akan ditampilkan saat checkout.`,
          "Total pembayaran sudah termasuk kode unik 2 angka (Rp1 sampai Rp99) di angka terakhir untuk membantu kami memverifikasi pembayaran. Kode unik WAJIB dibayar: bayar persis sesuai jumlah yang tertera, tanpa dibulatkan. Kode unik adalah bagian dari total pembayaran.",
          `Setelah membayar, kirim bukti pembayaran dan nomor pesanan Anda melalui WhatsApp ${WA_TAMPIL}. Pesanan diproses setelah pembayarannya terverifikasi.`,
          "Pesanan yang tidak dibayar dalam 24 jam sejak dibuat dapat dibatalkan otomatis, dan stoknya dilepas kembali.",
          "Anda hanya dapat membatalkan pesanan sebelum pesanan dikirim, dengan menghubungi kami di WhatsApp. Pesanan yang sudah dibayar dan dibatalkan sebelum dikirim mendapat pengembalian dana penuh ke rekening yang Anda tentukan.",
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
          "Hanya satu kode voucher yang dapat dipakai per pesanan.",
          "Setiap voucher memiliki ketentuannya sendiri, seperti minimal belanja, masa berlaku, kuota pemakaian, dan batas pemakaian per nomor WhatsApp. Voucher hanya berlaku jika semua ketentuannya terpenuhi saat pesanan dikonfirmasi.",
          "Potongan voucher dihitung dari subtotal produk (tidak termasuk ongkir) dan tidak dapat ditukar dengan uang tunai.",
          "Jika pesanan dibatalkan, pemakaian vouchernya dikembalikan.",
          "INYATIGA dapat membatalkan pesanan atau potongan harga yang diperoleh melalui penipuan atau penyalahgunaan voucher.",
        ],
      },
    ],
  },
  {
    id: "pengiriman",
    judul: "Pengiriman dan Ongkir",
    isi: [
      {
        list: [
          `Saat ini kami mengirim ke alamat di Indonesia melalui ${daftar(reguler.filter((c) => c.aktif).map((c) => c.label)) || "kurir yang ditampilkan saat checkout"}.${instan.aktif ? " Kurir Instan hanya tersedia untuk alamat di dalam Kota Samarinda." : ""}`,
          "Anda juga dapat memilih Ambil di Toko tanpa ongkir. Alamat dan waktu pengambilan dikonfirmasi admin melalui WhatsApp setelah pembayaran terverifikasi.",
          "Ongkir di website dihitung dari alamat tujuan dan perkiraan berat paket. Jika tarif resmi kurir berbeda, admin akan mengonfirmasi kepada Anda melalui WhatsApp sebelum pesanan dikirim.",
          gratisMin > 0
            ? `Gratis ongkir berlaku ke semua provinsi di Indonesia untuk belanja produk di atas ${rp(gratisMin)}, dihitung setelah potongan voucher (jika ada).`
            : "Gratis ongkir berlaku untuk semua pesanan ke semua provinsi di Indonesia.",
          gratisMin > 0 && instan.aktif && instan.subsidi > 0 && `Untuk Kurir Instan, jika tarifnya di atas ${rp(instan.batasSubsidi)}, INYATIGA menanggung ${rp(instan.subsidi)} dari ongkirnya.`,
          "Perkiraan waktu pengiriman mengikuti layanan kurir dan tidak dijamin oleh INYATIGA. Nomor resi dikirim melalui email dan/atau WhatsApp setelah pesanan dikirim.",
          "Pastikan alamat, kecamatan, kota, provinsi, kode pos, dan nomor WhatsApp yang Anda masukkan sudah benar. INYATIGA tidak bertanggung jawab atas keterlambatan atau gagal kirim yang disebabkan oleh data alamat yang salah.",
        ],
      },
    ],
  },
  {
    id: "risiko-kehilangan",
    judul: "Risiko Kehilangan",
    isi: [
      "Semua barang yang dibeli dari INYATIGA dikirim berdasarkan kontrak pengiriman. Artinya, risiko kehilangan dan kepemilikan barang beralih kepada Anda saat kami menyerahkan barang kepada kurir. Jika paket hilang atau rusak dalam perjalanan, kami akan membantu proses klaim Anda ke kurir.",
    ],
  },
  {
    id: "pengembalian",
    judul: "Retur dan Penukaran",
    isi: [
      {
        list: [
          "Permintaan retur atau tukar ukuran harus diajukan dalam 7 hari sejak barang diterima.",
          "Barang harus dalam kondisi asli: belum dipakai, belum dicuci, dan tidak rusak.",
          "Semua label/tag produk masih terpasang.",
          "Barang yang dibeli saat obral (clearance) tidak dapat diretur.",
          "Penukaran ukuran bergantung pada ketersediaan stok.",
          "Ajukan permintaan retur melalui WhatsApp dengan menyertakan nomor pesanan dan foto atau video barangnya.",
        ],
      },
      "Catatan: biaya pengiriman dan penanganan tidak dapat dikembalikan, kecuali barang yang Anda terima cacat produksi atau tidak sesuai pesanan karena kesalahan kami. Dalam hal itu, INYATIGA menanggung ongkir penukarannya.",
    ],
  },
  {
    id: "privasi",
    judul: "Kebijakan Privasi",
    isi: [
      "INYATIGA memahami bahwa privasi penting bagi pelanggan kami. Informasi yang Anda berikan tidak akan disalahgunakan atau dijual kepada siapa pun.",
      {
        list: [
          "Data yang kami kumpulkan: nama, nomor WhatsApp, email, alamat pengiriman (termasuk kecamatan, kota, provinsi, dan kode pos), rincian pesanan, dan informasi pembayaran yang Anda kirimkan kepada kami.",
          "Kami menggunakan data ini hanya untuk memproses dan mengirim pesanan, menyediakan layanan akun dan bantuan pelanggan, dan, hanya jika Anda sudah setuju, mengirimkan promo.",
          "Data hanya dibagikan seperlunya kepada perusahaan kurir untuk pengiriman, penyedia layanan pembayaran, dan penyedia teknologi yang kami gunakan untuk menjalankan website dan menyimpan data pesanan.",
          "Website ini mencatat statistik kunjungan yang anonim dan teragregasi melalui Vercel Web Analytics, seperti halaman yang dilihat, sumber kunjungan, jenis perangkat, browser, dan negara. Kami menggunakan statistik ini untuk meningkatkan website dan layanan kami, tanpa cookie dan tanpa data yang mengidentifikasi Anda secara pribadi.",
          "Kata sandi akun disimpan dalam bentuk hash, sehingga kami tidak dapat membacanya. Browser Anda menyimpan token sesi masuk supaya Anda tetap masuk; token ini dihapus saat Anda keluar.",
          "Data disimpan selama diperlukan untuk pesanan, bantuan pelanggan, dan catatan usaha. Sesuai Undang-Undang No. 27 Tahun 2022 tentang Pelindungan Data Pribadi, Anda dapat meminta akses, perbaikan, atau penghapusan data pribadi Anda, serta menarik persetujuan promo, dengan menghubungi kami.",
          "Kami menerapkan langkah keamanan yang wajar untuk melindungi data Anda, tetapi tidak ada sistem elektronik yang sepenuhnya bebas risiko.",
          "Jika terjadi kebocoran data yang memengaruhi data pribadi Anda, kami akan memberi tahu Anda dan lembaga yang berwenang secara tertulis dalam 3 × 24 jam, sebagaimana diwajibkan oleh Undang-Undang No. 27 Tahun 2022, serta menjelaskan apa yang terjadi dan apa yang kami lakukan untuk menanganinya.",
        ],
      },
    ],
  },
  {
    id: "ganti-rugi",
    judul: "Ganti Rugi",
    isi: [
      "Anda setuju untuk mengganti kerugian, membela, dan membebaskan INYATIGA dari segala klaim, tuntutan, kerugian, atau biaya pihak ketiga (termasuk biaya hukum yang wajar) yang timbul dari atau terkait dengan penggunaan website ini oleh Anda yang melanggar Syarat & Ketentuan ini.",
    ],
  },
  {
    id: "penyangkalan",
    judul: "Penyangkalan",
    isi: [
      "INYATIGA tidak bertanggung jawab atas keakuratan, kebenaran, ketepatan waktu, atau isi materi yang disediakan di website ini. Anda tidak boleh menganggap bahwa materi di website ini selalu mutakhir atau memuat informasi terbaru. INYATIGA tidak bertanggung jawab untuk menyediakan konten atau materi yang sudah kedaluwarsa atau dihapus dari website.",
    ],
  },
  {
    id: "hukum",
    judul: "Hukum yang Berlaku",
    isi: [
      "Syarat & Ketentuan ini diatur oleh dan ditafsirkan sesuai dengan hukum Republik Indonesia. Setiap perselisihan akan diselesaikan terlebih dahulu secara kekeluargaan melalui musyawarah.",
    ],
  },
  {
    id: "pertanyaan",
    judul: "Pertanyaan dan Masukan",
    isi: [
      "Kami menerima pertanyaan, komentar, dan masukan tentang privasi, informasi yang kami kumpulkan tentang Anda, atau hal lainnya. Silakan hubungi kami:",
      {
        list: [
          `WhatsApp: ${WA_TAMPIL} (setiap hari 08.00–22.00 WITA; di luar jam ini balasan mungkin lebih lama)`,
          "Instagram: @inyatiga",
        ],
      },
    ],
  },
];
