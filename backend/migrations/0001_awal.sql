-- Database toko INYATIGA (Cloudflare D1).
-- Semua waktu disimpan sebagai milidetik epoch (UTC). Tampilan memakai WITA.

CREATE TABLE akun (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  nama TEXT NOT NULL,
  wa TEXT NOT NULL,
  alamat TEXT NOT NULL DEFAULT '',
  kecamatan TEXT NOT NULL DEFAULT '',
  kota TEXT NOT NULL DEFAULT '',
  provinsi TEXT NOT NULL DEFAULT '',
  kode_pos TEXT NOT NULL DEFAULT '',
  lokasi_json TEXT,
  promo INTEGER NOT NULL DEFAULT 0,
  verified INTEGER NOT NULL DEFAULT 0,
  daftar_at INTEGER NOT NULL,
  login_at INTEGER,
  salt TEXT NOT NULL,
  hash TEXT NOT NULL,
  gagal INTEGER NOT NULL DEFAULT 0,
  terkunci_sampai INTEGER NOT NULL DEFAULT 0,
  reset_hash TEXT,
  reset_exp INTEGER NOT NULL DEFAULT 0,
  verif_hash TEXT,
  verif_exp INTEGER NOT NULL DEFAULT 0
);

-- Token sesi tidak pernah disimpan, hanya SHA-256-nya.
CREATE TABLE sesi (
  hash TEXT PRIMARY KEY,
  akun_id INTEGER NOT NULL REFERENCES akun(id) ON DELETE CASCADE,
  exp INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX sesi_akun ON sesi(akun_id, exp);

CREATE TABLE pesanan (
  id INTEGER PRIMARY KEY,
  no TEXT NOT NULL UNIQUE,
  kunci TEXT UNIQUE,               -- kunci idempotensi dari browser: kirim ulang tidak membuat order ganda
  waktu INTEGER NOT NULL,
  nama TEXT NOT NULL,
  wa TEXT NOT NULL,
  wa_norm TEXT NOT NULL,           -- 08..., untuk batas per nomor
  email TEXT NOT NULL DEFAULT '',
  akun_id INTEGER REFERENCES akun(id) ON DELETE SET NULL,
  alamat TEXT NOT NULL DEFAULT '',
  kecamatan TEXT NOT NULL DEFAULT '',
  kota TEXT NOT NULL DEFAULT '',
  provinsi TEXT NOT NULL DEFAULT '',
  kode_pos TEXT NOT NULL DEFAULT '',
  pesanan TEXT NOT NULL,
  jumlah_item INTEGER NOT NULL,
  subtotal INTEGER NOT NULL,
  voucher TEXT,
  diskon INTEGER NOT NULL DEFAULT 0,
  kurir TEXT NOT NULL,
  ongkir_tarif INTEGER NOT NULL DEFAULT 0,
  subsidi INTEGER NOT NULL DEFAULT 0,
  ongkir INTEGER NOT NULL DEFAULT 0,
  kode_unik INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  metode TEXT NOT NULL,
  berat_gram INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Menunggu Pembayaran'
    CHECK (status IN ('Menunggu Pembayaran','Lunas','Dikemas','Dikirim','Selesai','Batal')),
  resi TEXT NOT NULL DEFAULT '',
  catatan TEXT NOT NULL DEFAULT '',
  diubah_at INTEGER
);
CREATE INDEX pesanan_waktu ON pesanan(waktu);
CREATE INDEX pesanan_status ON pesanan(status, waktu);
CREATE INDEX pesanan_wa ON pesanan(wa_norm, status);
CREATE INDEX pesanan_voucher ON pesanan(voucher) WHERE voucher IS NOT NULL;

CREATE TABLE pesanan_item (
  id INTEGER PRIMARY KEY,
  pesanan_id INTEGER NOT NULL REFERENCES pesanan(id) ON DELETE CASCADE,
  produk_id INTEGER NOT NULL,
  ukuran TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0)
);
CREATE INDEX pesanan_item_pesanan ON pesanan_item(pesanan_id);
CREATE INDEX pesanan_item_stok ON pesanan_item(produk_id, ukuran);

-- masuk NULL = stok tidak dilacak (dijual tanpa batas); 0 = habis.
CREATE TABLE stok (
  produk_id INTEGER NOT NULL,
  ukuran TEXT NOT NULL,
  masuk INTEGER CHECK (masuk IS NULL OR masuk >= 0),
  PRIMARY KEY (produk_id, ukuran)
) WITHOUT ROWID;

CREATE VIEW v_stok AS
SELECT s.produk_id, s.ukuran, s.masuk,
  COALESCE((SELECT SUM(i.qty) FROM pesanan_item i JOIN pesanan p ON p.id = i.pesanan_id
    WHERE i.produk_id = s.produk_id AND i.ukuran = s.ukuran AND p.status <> 'Batal'), 0) AS terjual
FROM stok s;

-- maks_diskon / min_belanja / kuota / maks_per_wa: 0 = tanpa batas. berakhir: eksklusif.
CREATE TABLE voucher (
  kode TEXT PRIMARY KEY,
  jenis TEXT NOT NULL CHECK (jenis IN ('Persen','Nominal')),
  nilai INTEGER NOT NULL CHECK (nilai > 0),
  maks_diskon INTEGER NOT NULL DEFAULT 0,
  min_belanja INTEGER NOT NULL DEFAULT 0,
  mulai INTEGER,
  berakhir INTEGER,
  kuota INTEGER NOT NULL DEFAULT 0,
  maks_per_wa INTEGER NOT NULL DEFAULT 0,
  aktif INTEGER NOT NULL DEFAULT 0,
  deskripsi TEXT NOT NULL DEFAULT ''
) WITHOUT ROWID;

-- Penjaga terakhir: dua order bersamaan tidak bisa menjual stok atau kuota yang sama.
CREATE TRIGGER jaga_stok BEFORE INSERT ON pesanan_item
WHEN (SELECT status FROM pesanan WHERE id = NEW.pesanan_id) <> 'Batal'
  AND EXISTS (SELECT 1 FROM v_stok v WHERE v.produk_id = NEW.produk_id AND v.ukuran = NEW.ukuran
    AND v.masuk IS NOT NULL AND v.masuk - v.terjual < NEW.qty)
BEGIN SELECT RAISE(ABORT, 'STOK_KURANG'); END;

CREATE TRIGGER jaga_voucher BEFORE INSERT ON pesanan
WHEN NEW.voucher IS NOT NULL AND NEW.status <> 'Batal' AND EXISTS (
  SELECT 1 FROM voucher v WHERE v.kode = NEW.voucher AND (
    (v.kuota > 0 AND (SELECT COUNT(*) FROM pesanan p WHERE p.voucher = v.kode AND p.status <> 'Batal') >= v.kuota)
    OR (v.maks_per_wa > 0 AND (SELECT COUNT(*) FROM pesanan p WHERE p.voucher = v.kode AND p.status <> 'Batal'
      AND p.wa_norm = NEW.wa_norm) >= v.maks_per_wa)))
BEGIN SELECT RAISE(ABORT, 'VOUCHER_HABIS'); END;

-- Penghitung pembatas percobaan (order, login, voucher, email).
CREATE TABLE batas (
  kunci TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  exp INTEGER NOT NULL
) WITHOUT ROWID;
CREATE INDEX batas_exp ON batas(exp);

CREATE TABLE pengaturan (kunci TEXT PRIMARY KEY, nilai TEXT NOT NULL) WITHOUT ROWID;
INSERT INTO pengaturan VALUES ('batal_otomatis_jam', '0');

CREATE TABLE admin (id INTEGER PRIMARY KEY CHECK (id = 1), salt TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TABLE admin_sesi (hash TEXT PRIMARY KEY, exp INTEGER NOT NULL) WITHOUT ROWID;
CREATE TABLE admin_log (
  id INTEGER PRIMARY KEY,
  waktu INTEGER NOT NULL,
  aksi TEXT NOT NULL,
  objek TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT ''
);
