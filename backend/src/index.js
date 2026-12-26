import { aksiAkun, verifikasi } from "./akun.js";
import { halamanAdmin, rutAdmin } from "./admin.js";
import { kirimFoto, responsKatalog } from "./katalog.js";
import { buatPesanan, petaStok } from "./pesanan.js";
import { bacaJson, json, kunciIp, log, logGalat } from "./util.js";
import { cekVoucher } from "./voucher.js";

const asalToko = (env) => env.TOKO_URL.split(",").map((s) => s.trim());

async function api(request, env, ctx, url) {
  const asal = request.headers.get("Origin");
  const cors = asal && asalToko(env).includes(asal) ? { "Access-Control-Allow-Origin": asal, Vary: "Origin" } : { Vary: "Origin" };
  try {
    if (request.method === "GET") {
      if (url.searchParams.get("action") === "katalog") return await responsKatalog(env.DB, url.origin, await petaStok(env.DB), cors);
      if (url.searchParams.get("action") === "stok") return json({ ok: true, stok: await petaStok(env.DB) }, 200, cors);
      return json({ ok: true, service: "INYATIGA API" }, 200, cors);
    }
    if (request.method !== "POST") return json({ ok: false, error: "metode" }, 405, cors);
    if (!cors["Access-Control-Allow-Origin"]) return json({ ok: false, error: "asal" }, 403, cors);
    const d = await bacaJson(request);
    if (!d) return json({ ok: false, error: "data" }, 400, cors);
    const k = { env, ctx, ip: await kunciIp(request), asal: url.origin };
    if (d.action === "pesan") return json(await buatPesanan(d, k), 200, cors);
    if (d.action === "voucher")
      return json(await cekVoucher(env.DB, k.ip, { kode: d.kode, subtotal: Number(d.subtotal) || 0, wa: d.wa }), 200, cors);
    return json(await aksiAkun(d, k), 200, cors);
  } catch (e) {
    logGalat("api gagal", e);
    return json({ ok: false, error: "server", pesan: "Something went wrong. Please try again." }, 500, cors);
  }
}

const amankan = (t) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
function halaman(env, judul, pesan) {
  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>INYATIGA</title>
<style>body{font-family:system-ui,sans-serif;max-width:480px;margin:60px auto;padding:0 16px}</style>
<h2>${amankan(judul)}</h2><p>${amankan(pesan)}</p><p><a href="${amankan(asalToko(env)[0])}">Back to INYATIGA</a></p></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
      },
    }
  );
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/") return api(request, env, ctx, url);
    if (url.pathname === "/verifikasi" && request.method === "GET") {
      const ok = await verifikasi(env.DB, url.searchParams.get("e"), url.searchParams.get("t"));
      return ok
        ? halaman(env, "Email verified", "Thank you! Your email is now verified.")
        : halaman(env, "Invalid link", "This verification link is wrong or has expired. Sign in to your account on the website and resend the verification link.");
    }
    if (url.pathname.startsWith("/foto/") && request.method === "GET") return kirimFoto(env.DB, url.pathname.slice(6));
    if (url.pathname === "/admin" && request.method === "GET") return halamanAdmin(asalToko(env)[0]);
    if (url.pathname.startsWith("/admin/api/") && request.method === "POST") return rutAdmin(request, env, ctx, url);
    return new Response("Not found", { status: 404 });
  },

  // Tiap jam: bersihkan data kedaluwarsa, dan batalkan order belum dibayar bila diaktifkan di panel admin.
  async scheduled(event, env) {
    const now = event.scheduledTime;
    const jam = Number(await env.DB.prepare("SELECT nilai FROM pengaturan WHERE kunci = 'batal_otomatis_jam'").first("nilai")) || 0;
    await env.DB.batch([
      env.DB.prepare("DELETE FROM sesi WHERE exp <= ?").bind(now),
      env.DB.prepare("DELETE FROM admin_sesi WHERE exp <= ?").bind(now),
      env.DB.prepare("DELETE FROM batas WHERE exp <= ?").bind(now),
    ]);
    if (jam > 0) {
      const r = await env.DB.prepare(
        `UPDATE pesanan SET status = 'Batal', diubah_at = ?1,
           catatan = CASE WHEN catatan = '' THEN '' ELSE catatan || '; ' END || 'Batal otomatis: belum dibayar > ' || ?2 || ' jam'
         WHERE status = 'Menunggu Pembayaran' AND waktu < ?3`
      ).bind(now, String(jam), now - jam * 3600e3).run();
      log("batal otomatis", { jumlah: r.meta.changes });
    }
  },
};
