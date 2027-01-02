import { useEffect, useState } from "react";
import { WA_TAMPIL, waHref } from "./App.jsx";
import PilihBahasa from "./PilihBahasa.jsx";
import { tr, useBahasa } from "./bahasa.js";
import { bagianId } from "./ketentuanId.js";
import { KATALOG_AWAL, katalogTersimpan, muatKatalog } from "./toko.js";

/* =====================================================================
   INYATIGA TERMS & CONDITIONS (English; versi Indonesia ada di ketentuanId.js)
   Based on the structure of Midtrans "Terms & Conditions Template #1: Retail",
   adapted to the rules that apply on this website.
   Update OWNER / EFFECTIVE_DATE below when anything changes.
   ===================================================================== */
const OWNER = "Nicola Aryandi Putra";
const DOMICILE = ["Samarinda, East Kalimantan, Indonesia", "Samarinda, Kalimantan Timur, Indonesia"];
const EFFECTIVE_DATE = ["8 December 2026", "8 Desember 2026"];

const rp = (n) => "Rp" + n.toLocaleString("id-ID");

// One section = { id, judul (title), isi: [paragraph (string) | { list: [string] }] }
const daftar = (a) => new Intl.ListFormat("en-GB", { type: "conjunction" }).format(a);
const bagian = ({ bank, gratisMin, reguler, instan }) => [
  {
    id: "ketentuan-penggunaan",
    judul: "Conditions of Use",
    isi: [
      "The INYATIGA website is offered to you, the user, on the condition that you accept all terms, conditions, and notices stated or referred to on this page, as well as any additional terms, conditions, agreements, and notices that apply to particular pages or sections of this website.",
    ],
  },
  {
    id: "gambaran-umum",
    judul: "Overview",
    isi: [
      "By using this website, you agree to all the terms, conditions, and notices on this page, as well as any guidelines or rules that apply to any part of this website, without limitation or exception. Please read them carefully.",
      "If you do not agree to these Terms & Conditions, you must leave the website immediately and stop using any information or products from it.",
    ],
  },
  {
    id: "perubahan",
    judul: "Changes to the Website and These Terms",
    isi: [
      "INYATIGA may change, update, or discontinue the terms, conditions, and notices that apply to this website, including links, content, information, prices, and any other material offered, at any time and without prior notice or further obligation to you, unless stated otherwise.",
      "We may adjust prices from time to time. In the event of a pricing error, a system error, or an inconsistency in the order details (for example, a payment total that does not match the catalogue price), INYATIGA may refuse or cancel the order. If the order has already been paid, the payment will be refunded in full.",
      "By continuing to use the website after such changes, you agree to be bound by them.",
    ],
  },
  {
    id: "hak-cipta",
    judul: "Copyright",
    isi: [
      "This website is owned and operated by INYATIGA. Unless stated otherwise, all material on this website, including the INYATIGA name and logo, product designs, graphics, photos, and text, belongs to INYATIGA and is protected by the copyright laws of the Republic of Indonesia and other applicable copyright laws.",
      "No material published by INYATIGA on this website, in whole or in part, may be copied, reproduced, modified, republished, uploaded, posted to social media, transmitted, or distributed in any form or by any means without written permission from INYATIGA.",
    ],
  },
  {
    id: "akun",
    judul: "Account Registration",
    isi: [
      "You can shop without an account. Accounts are optional and can be created with an email address and password to save your shipping details for a faster checkout next time.",
      {
        list: [
          "You must provide true, accurate, and current information on the sign-up form, and verify your email through the link we send you.",
          "You are fully responsible for keeping your email and password confidential, and for all activity that happens through your account.",
          "You may not misuse or share your password, falsify your identity or affiliation, impersonate another person or entity, or register an email address that belongs to someone else.",
          "For security, an account is temporarily locked for 15 minutes after 5 incorrect password attempts.",
          "INYATIGA may suspend or close any account that appears to be misused.",
          "You may request deletion of your account at any time via our WhatsApp.",
        ],
      },
    ],
  },
  {
    id: "komunikasi",
    judul: "Electronic Communications",
    isi: [
      "By shopping or creating an account, you agree that INYATIGA may send you messages by email and/or WhatsApp related to your order, such as order confirmations, payment instructions, shipping updates, email verification, and password resets.",
      "We only send promotions, new product news, and special offers if you have agreed to receive them (the promotions checkbox at sign-up or on your account page). You can stop receiving promotions at any time by unticking \"Send me INYATIGA promos\" on your account page, or by contacting us on WhatsApp.",
    ],
  },
  {
    id: "deskripsi-produk",
    judul: "Product Descriptions",
    isi: [
      "We always try to show product information, sizes, and colours on the website as accurately as possible. However, we cannot guarantee that the colours you see on your screen exactly match the actual product, as this depends on the quality and settings of your display.",
      "Stock availability is shown on the website and may change at any time. Sizes that are sold out cannot be selected. If an item turns out to be unavailable after you place an order, we will contact you to offer a replacement or a cancellation with a full refund.",
    ],
  },
  {
    id: "pemesanan-pembayaran",
    judul: "Orders and Payment",
    isi: [
      {
        list: [
          "All prices are shown in Indonesian Rupiah (Rp/IDR). Each order gets an order number in the format #INY-YYYYMMDD-XXX.",
          `Payment can currently be made via QRIS or by transfer to ${bank.bank} account ${bank.no} in the name of ${bank.nama}. Other payment methods, including third-party payment gateways, may be added and will be shown at checkout.`,
          "The payment total includes a 2-digit unique code (Rp1 to Rp99) in the last digits to help us verify payments. The unique code is REQUIRED: pay the exact amount shown, without rounding. The unique code is part of the payment total.",
          `After paying, send your proof of payment and order number via WhatsApp ${WA_TAMPIL}. Orders are processed once the payment has been verified.`,
          "Orders that are not paid within 24 hours of being placed may be cancelled automatically, and the stock is released.",
          "You may cancel an order only before it has been shipped, by contacting us on WhatsApp. Orders that have been paid and are cancelled before shipping receive a full refund to the account you specify.",
        ],
      },
    ],
  },
  {
    id: "voucher",
    judul: "Vouchers and Promotions",
    isi: [
      {
        list: [
          "Only one voucher code can be used per order.",
          "Each voucher has its own conditions, such as a minimum spend, a validity period, a usage quota, and a usage limit per WhatsApp number. A voucher only applies if all of its conditions are met when the order is confirmed.",
          "Voucher discounts are calculated from the product subtotal (excluding shipping) and cannot be exchanged for cash.",
          "If an order is cancelled, the voucher usage is restored.",
          "INYATIGA may cancel orders or discounts obtained through fraud or voucher abuse.",
        ],
      },
    ],
  },
  {
    id: "pengiriman",
    judul: "Shipping and Delivery Fees",
    isi: [
      {
        list: [
          `We currently ship to addresses within Indonesia via ${daftar(reguler.filter((c) => c.aktif).map((c) => c.label)) || "couriers shown at checkout"}.${instan.aktif ? " The Instant Courier is only available for addresses within Samarinda City." : ""}`,
          "You can also choose Store Pickup with no shipping fee. The pickup address and time are confirmed by our admin via WhatsApp after the payment has been verified.",
          "Shipping fees on the website are calculated from the destination address and the estimated package weight. If the courier's official rate differs, our admin will confirm with you via WhatsApp before the order is shipped.",
          gratisMin > 0
            ? `Free shipping applies to all provinces in Indonesia for product orders over ${rp(gratisMin)}, calculated after any voucher discount.`
            : "Free shipping applies to all orders, to all provinces in Indonesia.",
          gratisMin > 0 && instan.aktif && instan.subsidi > 0 && `For the Instant Courier, when the rate is above ${rp(instan.batasSubsidi)}, INYATIGA covers ${rp(instan.subsidi)} of the fee.`,
          "Estimated delivery times follow the courier's service and are not guaranteed by INYATIGA. The tracking number is sent by email and/or WhatsApp once the order has shipped.",
          "Please make sure the address, district, city, province, postal code, and WhatsApp number you enter are correct. INYATIGA is not responsible for delays or failed deliveries caused by incorrect address details.",
        ],
      },
    ],
  },
  {
    id: "risiko-kehilangan",
    judul: "Risk of Loss",
    isi: [
      "All items purchased from INYATIGA are shipped under a shipment contract. This means that the risk of loss and title to the items pass to you when we hand the items to the courier. If a package is lost or damaged in transit, we will help you with the claim process with the courier.",
    ],
  },
  {
    id: "pengembalian",
    judul: "Returns and Exchanges",
    isi: [
      {
        list: [
          "Return or size exchange requests must be made within 7 days of receiving the item.",
          "Items must be in their original condition: unworn, unwashed, and undamaged.",
          "All product labels/tags must still be attached.",
          "Items bought during a sale (clearance) cannot be returned.",
          "Size exchanges are subject to stock availability.",
          "Submit a return request via WhatsApp with your order number and photos or a video of the item.",
        ],
      },
      "Note: shipping and handling costs are non-refundable, unless the item you received has a manufacturing defect or does not match your order due to our mistake. In that case, INYATIGA covers the shipping cost for the exchange.",
    ],
  },
  {
    id: "privasi",
    judul: "Privacy Policy",
    isi: [
      "INYATIGA understands that privacy matters to our customers. The information you provide will not be misused or sold to anyone.",
      {
        list: [
          "Data we collect: name, WhatsApp number, email, shipping address (including district, city, province, and postal code), order details, and the payment information you send us.",
          "We use this data only to process and ship orders, provide account services and customer support, and, only if you have agreed, to send you promotions.",
          "Data is shared only as needed with courier companies for delivery, payment service providers, and the technology providers we use to run the website and store order data.",
          "This website records anonymous, aggregated visit statistics through Vercel Web Analytics, such as pages viewed, traffic sources, device type, browser, and country. We use these statistics to improve the website and our service, without cookies and without data that identifies you personally.",
          "Account passwords are stored in hashed form, so we cannot read them. Your browser stores a login session token so you stay signed in; it is removed when you sign out.",
          "Data is kept as long as needed for orders, customer support, and business records. In line with Indonesian Law No. 27 of 2022 on Personal Data Protection, you may request access to, correction of, or deletion of your personal data, and withdraw your consent to promotions, by contacting us.",
          "We apply reasonable security measures to protect your data, but no electronic system is entirely free of risk.",
          "If a data breach affects your personal data, we will notify you and the relevant authority in writing within 3 × 24 hours, as required by Law No. 27 of 2022, and tell you what happened and what we are doing about it.",
        ],
      },
    ],
  },
  {
    id: "ganti-rugi",
    judul: "Indemnification",
    isi: [
      "You agree to indemnify, defend, and hold INYATIGA harmless from any third-party claims, demands, losses, or costs (including reasonable legal fees) arising from or related to your use of this website in breach of these Terms & Conditions.",
    ],
  },
  {
    id: "penyangkalan",
    judul: "Disclaimer",
    isi: [
      "INYATIGA is not responsible for the accuracy, correctness, timeliness, or content of the material provided on this website. You should not assume that the material on this website is always up to date or contains the latest information. INYATIGA is not responsible for providing content or material that has expired or been removed from the website.",
    ],
  },
  {
    id: "hukum",
    judul: "Governing Law",
    isi: [
      "These Terms & Conditions are governed by and interpreted in accordance with the laws of the Republic of Indonesia. Any dispute will first be settled amicably through deliberation.",
    ],
  },
  {
    id: "pertanyaan",
    judul: "Questions and Feedback",
    isi: [
      "We welcome questions, comments, and feedback about privacy, the information we collect about you, or anything else. Please contact us:",
      {
        list: [
          `WhatsApp: ${WA_TAMPIL} (daily 08:00–22:00 WITA, GMT+8; replies may be slower outside these hours)`,
          "Instagram: @inyatiga",
        ],
      },
    ],
  },
];

export default function SyaratKetentuan() {
  const bahasa = useBahasa();
  const [toko, setToko] = useState(() => (katalogTersimpan() || KATALOG_AWAL).toko);
  useEffect(() => {
    muatKatalog().then((k) => k && setToko(k.toko));
  }, []);
  const BAGIAN = bahasa === "id" ? bagianId(toko, WA_TAMPIL) : bagian(toko);
  useEffect(() => {
    document.title = tr("Terms & Conditions | INYATIGA", "Syarat & Ketentuan | INYATIGA");
  }, [bahasa]);

  return (
    <div className="min-h-screen bg-white text-black font-sans">
      <header className="border-b border-neutral-200">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between">
          <a href="/" className="flex items-center gap-3" aria-label={tr("INYATIGA, go to home", "INYATIGA, ke beranda")}>
            <img src="/logo-inya.svg" alt="INYA" width="1339" height="191" className="h-[22px] w-auto" />
          </a>
          <div className="flex items-center gap-4">
            <PilihBahasa className="flex shrink-0" />
            <a href="/" className="text-[11px] tracking-[0.18em] uppercase hover:text-magenta-tua">
              ← <span className="hidden sm:inline">{tr("Back to shop", "Kembali ke toko")}</span>
              <span className="sm:hidden">{tr("Shop", "Toko")}</span>
            </a>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-10">
        <div className="font-mono text-[11px] tracking-widest text-neutral-500">INYATIGA</div>
        <h1 className="font-judul text-2xl md:text-4xl leading-tight mt-1">
          {tr("Terms & Conditions", "Syarat & Ketentuan")}
        </h1>
        <p className="text-sm text-neutral-500 mt-2">{tr("Effective", "Berlaku sejak")} {tr(...EFFECTIVE_DATE)}</p>

        <nav
          aria-label={tr("Table of contents", "Daftar isi")}
          className="mt-8 border border-neutral-200 bg-neutral-50 p-4 text-sm"
        >
          <div className="text-xs font-bold tracking-widest mb-2">{tr("CONTENTS", "DAFTAR ISI")}</div>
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
                      {x.list.filter(Boolean).map((t, k) => (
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
          <h2 className="font-bold">{tr("Legal Notice", "Informasi Hukum")}</h2>
          <p className="mt-1">
            {tr("INYATIGA is a brand owned by", "INYATIGA adalah merek milik")} {OWNER}, {tr(...DOMICILE)}.
          </p>
          <p>{tr("Copyright © 2026 INYATIGA. All rights reserved.", "Hak cipta © 2026 INYATIGA. Semua hak dilindungi.")}</p>
          <a
            href={waHref(tr("Hi INYATIGA 👋\nI have a question about the Terms & Conditions:\n\n[write your question]", "Halo INYATIGA 👋\nSaya mau tanya soal Syarat & Ketentuan:\n\n[tulis pertanyaanmu]"))}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block mt-5 bg-black text-white hover:bg-ungu font-bold px-4 py-2 text-sm"
          >
            {tr("Ask on WhatsApp", "Tanya lewat WhatsApp")}
          </a>
        </section>
      </main>
    </div>
  );
}
