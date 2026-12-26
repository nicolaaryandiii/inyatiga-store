-- Produk pindah dari kode ke database, riwayat stok, dan data untuk laporan.
CREATE TABLE produk (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nama TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  kategori TEXT NOT NULL,
  harga INTEGER NOT NULL CHECK (harga > 0),
  modal INTEGER,                    -- harga modal per barang; NULL = belum diisi
  berat_gram INTEGER NOT NULL,
  ukuran_json TEXT NOT NULL,        -- ["S","M"]
  deskripsi TEXT NOT NULL DEFAULT '',
  tampil INTEGER NOT NULL DEFAULT 0,
  urutan INTEGER NOT NULL DEFAULT 0,
  hover_foto TEXT,
  dibuat_at INTEGER NOT NULL,
  diubah_at INTEGER
);

-- Foto lama memakai url (file di website); foto dari panel disimpan sebagai base64 di data.
CREATE TABLE foto (
  id TEXT PRIMARY KEY,
  produk_id INTEGER NOT NULL REFERENCES produk(id) ON DELETE CASCADE,
  urutan INTEGER NOT NULL DEFAULT 0,
  url TEXT,
  tipe TEXT,
  data TEXT
);
CREATE INDEX foto_produk ON foto(produk_id, urutan, id, url);

CREATE TABLE stok_riwayat (
  id INTEGER PRIMARY KEY,
  waktu INTEGER NOT NULL,
  produk_id INTEGER NOT NULL,
  ukuran TEXT NOT NULL,
  jenis TEXT NOT NULL,
  jumlah INTEGER,                   -- NULL = berhenti dilacak
  sisa INTEGER,
  catatan TEXT NOT NULL DEFAULT ''
);
CREATE INDEX stok_riwayat_produk ON stok_riwayat(produk_id, ukuran, id);

-- Harga dan modal saat barang terjual, supaya laporan tidak berubah saat harga berubah.
ALTER TABLE pesanan_item ADD COLUMN harga INTEGER;
ALTER TABLE pesanan_item ADD COLUMN modal INTEGER;
UPDATE pesanan_item SET harga = (SELECT p.subtotal / p.jumlah_item FROM pesanan p WHERE p.id = pesanan_id);

-- Resi terakhir yang sudah dikabarkan ke pembeli (NULL = belum pernah dikirimi email).
ALTER TABLE pesanan ADD COLUMN email_resi TEXT;
CREATE INDEX pesanan_email ON pesanan(email, waktu) WHERE email <> '';
CREATE INDEX pesanan_akun ON pesanan(akun_id, waktu) WHERE akun_id IS NOT NULL;

INSERT INTO produk (id, nama, slug, kategori, harga, berat_gram, ukuran_json, deskripsi, tampil, urutan, hover_foto, dibuat_at) VALUES (1, 'Six-Panel Nylon Crinkle Cap "ROAD & TRAIL"', 'six-panel-nylon-crinkle-cap-road-trail', 'Headwear', 185000, 150, '["All Size"]', 'Six-panel crinkle nylon cap. Lightweight, quick-drying, with an adjustable strap. Made for both road and trail running.', 1, 10, 'awal-1-5', 0);
INSERT INTO foto (id, produk_id, urutan, url) VALUES ('awal-1-1', 1, 0, '/produk/rnt-hat-front.png');
INSERT INTO foto (id, produk_id, urutan, url) VALUES ('awal-1-2', 1, 1, '/produk/rnt-hat-side.png');
INSERT INTO foto (id, produk_id, urutan, url) VALUES ('awal-1-3', 1, 2, '/produk/rnt-hat-back.png');
INSERT INTO foto (id, produk_id, urutan, url) VALUES ('awal-1-4', 1, 3, '/produk/rnt-hat-inside.png');
INSERT INTO foto (id, produk_id, urutan, url) VALUES ('awal-1-5', 1, 4, '/produk/rnt-hat-onfit-1.jpg');
INSERT INTO foto (id, produk_id, urutan, url) VALUES ('awal-1-6', 1, 5, '/produk/rnt-hat-onfit-2.jpg');
INSERT INTO foto (id, produk_id, urutan, url) VALUES ('awal-1-7', 1, 6, '/produk/rnt-hat-onfit-3.jpg');
INSERT INTO produk (id, nama, slug, kategori, harga, berat_gram, ukuran_json, deskripsi, tampil, urutan, hover_foto, dibuat_at) VALUES (2, 'Running Tee "LONG WAY HOME"', 'running-tee-long-way-home', 'Apparel', 165000, 220, '["S","M","L","XL"]', 'Breathable running tee with a graphic print. Relaxed fit, comfortable for daily wear and long runs.', 0, 20, NULL, 0);
INSERT INTO produk (id, nama, slug, kategori, harga, berat_gram, ukuran_json, deskripsi, tampil, urutan, hover_foto, dibuat_at) VALUES (3, 'Trail Shorts 2-in-1', 'trail-shorts-2-in-1', 'Apparel', 245000, 300, '["S","M","L","XL"]', 'Running shorts with an inner tight and utility pockets. Lightweight, abrasion-resistant fabric.', 0, 30, NULL, 0);
INSERT INTO produk (id, nama, slug, kategori, harga, berat_gram, ukuran_json, deskripsi, tampil, urutan, hover_foto, dibuat_at) VALUES (4, 'Utility Totebag', 'utility-totebag', 'Accessories', 95000, 250, '["One Size"]', 'Heavy canvas tote with an inner pocket. Fits running shoes, a bottle, and daily essentials.', 0, 40, NULL, 0);
INSERT INTO produk (id, nama, slug, kategori, harga, berat_gram, ukuran_json, deskripsi, tampil, urutan, hover_foto, dibuat_at) VALUES (5, 'Raglan Long Sleeve Jersey', 'raglan-long-sleeve-jersey', 'Apparel', 275000, 300, '["S","M","L","XL"]', 'Raglan long sleeve jersey with back ventilation. Ideal for morning runs and trails.', 0, 50, NULL, 0);
INSERT INTO produk (id, nama, slug, kategori, harga, berat_gram, ukuran_json, deskripsi, tampil, urutan, hover_foto, dibuat_at) VALUES (6, 'Ziplock Gear Pouch', 'ziplock-gear-pouch', 'Accessories', 55000, 80, '["One Size"]', 'Clear waterproof pouch for your phone, keys, and energy gels on the run.', 0, 60, NULL, 0);

