# Server toko INYATIGA

Cloudflare Worker `inyatiga-api` + database D1 `inyatiga`. Menangani stok, pesanan, voucher, akun, email (Resend), dan panel admin di `/admin`.

- Produk, foto, harga, ongkir, dan rekening ada di database dan diubah lewat panel admin. `../src/katalog.js` berisi rumus ongkir (dipakai bersama website; setelah mengubahnya deploy website **dan** server) serta nilai awal bila server tidak terjangkau.
- `npm test`: menjalankan Worker dengan D1 lokal dan Resend tiruan.
- `npx wrangler deploy`: memasang versi baru (perlu login Cloudflare).
- Perubahan skema: tambah file di `migrations/`, lalu `npx wrangler d1 migrations apply inyatiga --remote`.
- Secret: `RESEND_API_KEY` (`npx wrangler secret put RESEND_API_KEY`). Jangan pernah menulisnya di repo.

Lupa password admin: buat kode baru, simpan hash SHA-256-nya ke tabel `pengaturan` dengan kunci `aktivasi_admin`, lalu buka `/admin#aktivasi=KODE`. Kode hanya bisa dipakai sekali.

Cadangan: D1 Time Travel bisa memulihkan database ke waktu sebelumnya; panel admin bisa mengunduh pesanan dan pelanggan sebagai CSV.
