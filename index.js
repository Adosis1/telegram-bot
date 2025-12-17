require("dotenv").config();
const { Telegraf, Markup } = require("telegraf");
const fs = require("fs");
const path = require("path");

const bot = new Telegraf(process.env.BOT_TOKEN);

const CONTACT_TAG = process.env.CONTACT_TAG || "@aps1sukes";
let ADMIN = Number(process.env.ADMIN_CHAT_ID || 0);

// Kainos (200 pakeista į 230=350)
const DEALS = [
  { key: "q50", qty: 50, price: 125 },
  { key: "q100", qty: 100, price: 200 },
  { key: "q230", qty: 230, price: 350 }
];

// Skoniai + paveiksliukai (rainbow tvarka)
const FLAVOURS = [
  { name: "Fizzy Cherry", slug: "fizzy_cherry" },                     // raudona
  { name: "Strawberry Raspberry Cherry", slug: "strawberry_raspberry_cherry" }, // raudona/rož
  { name: "Triple Mango", slug: "triple_mango" },                     // geltona
  { name: "Lemon & Lime", slug: "lemon_lime" },                       // geltona/žalia
  { name: "Menthol", slug: "menthol" },                               // žalia
  { name: "Watermelon Ice", slug: "watermelon_ice" },                 // žalia/cyan (foto jei įdėsi)
  { name: "Gummy Bear", slug: "gummy_bear" },                         // cyan
  { name: "Wicked Blue", slug: "wicked_blue" },                       // mėlyna
  { name: "Blueberry Sour Raspberry", slug: "blueberry_sour_raspberry" }, // mėlyna
  { name: "Wicked Pink", slug: "wicked_pink" }                        // rožinė/violet
];

const state = new Map(); // userId -> {lang, deal, shipping..., paymentMethod }

const T = {
  lt: {
    chooseLang: "Pasirink kalbą:",
    welcomeTitle: "Temp Tease • Didmena",
    subtitle: "20mg • Minimalus kiekis: 50 vnt • 🚚 Nemokamas siuntimas",
    menu: ["🛒 Didmena", "📦 Skoniai", "📞 Kontaktai"],
    contact: `Dėl klausimų rašykite čia: ${CONTACT_TAG}`,
    wholesalePick: "Pasirink kiekį:",
    shippingIntro: "Gerai. Dabar įvesk siuntimo duomenis.\n(jei paštomatas – parašyk paštomato pavadinimą/adresą)",
    askName: "1/6 Vardas Pavardė:",
    askPhone: "2/6 Tel. numeris:",
    askEmail: "3/6 El. paštas (jei neturi – parašyk “-”):",
    askCity: "4/6 Miestas:",
    askAddress: "5/6 Adresas arba Paštomatas (Omniva/LP/DPD):",
    askZip: "6/6 Pašto kodas:",
    paymentPick: "Pasirink apmokėjimą:",
    payCrypto: "Crypto",
    payPayPal: "PayPal",
    orderSummary: "🧾 Užsakymo santrauka",
    sendProof: "Atsiūsk TXID / screenshot (mokėjimo įrodymą) čia botui.",
    freeShip: "🚚 Nemokamas siuntimas",
    minimum: "Minimalus kiekis: 50 vnt"
  },
  en: {
    chooseLang: "Choose language:",
    welcomeTitle: "Temp Tease • Wholesale",
    subtitle: "20mg • Minimum order: 50 units • 🚚 Free shipping",
    menu: ["🛒 Wholesale", "📦 Flavours", "📞 Contact"],
    contact: `Questions: message here ${CONTACT_TAG}`,
    wholesalePick: "Choose quantity:",
    shippingIntro: "Great. Now enter shipping details.\n(If parcel locker – write locker name/address)",
    askName: "1/6 Full name:",
    askPhone: "2/6 Phone number:",
    askEmail: "3/6 Email (if none – type “-”):",
    askCity: "4/6 City:",
    askAddress: "5/6 Address or Parcel locker (Omniva/LP/DPD):",
    askZip: "6/6 ZIP / Post code:",
    paymentPick: "Choose payment:",
    payCrypto: "Crypto",
    payPayPal: "PayPal",
    orderSummary: "🧾 Order summary",
    sendProof: "Send TXID / screenshot (payment proof) here to the bot.",
    freeShip: "🚚 Free shipping",
    minimum: "Minimum order: 50 units"
  }
};

function getLang(ctx) {
  return state.get(ctx.from.id)?.lang || "lt";
}

function mainKeyboard(lang) {
  const m = T[lang].menu;
  return Markup.keyboard([[m[0], m[1]], [m[2]]]).resize();
}

function dealsKeyboard() {
  return Markup.inlineKeyboard(
    DEALS.map(d => [Markup.button.callback(`${d.qty} vnt – ${d.price}€`, d.key)])
  );
}

function paymentKeyboard(lang) {
  return Markup.inlineKeyboard([
    [Markup.button.callback(T[lang].payCrypto, "pay_crypto")],
    [Markup.button.callback(T[lang].payPayPal, "pay_paypal")]
  ]);
}

function langKeyboard() {
  return Markup.inlineKeyboard([
    [Markup.button.callback("🇱🇹 Lietuvių", "lang_lt")],
    [Markup.button.callback("🇬🇧 English", "lang_en")]
  ]);
}

function imagePathForSlug(slug) {
  const p = path.join(__dirname, "images", `${slug}.png`);
  return fs.existsSync(p) ? p : null;
}

bot.start(async (ctx) => {
  // atspausdinam tavo chat id konsolėj, kad galėtum įrašyt į .env
  console.log("User chat id:", ctx.chat.id, "username:", ctx.from.username);

  ctx.reply(T.lt.chooseLang + " / " + T.en.chooseLang, langKeyboard());
});

bot.action("lang_lt", async (ctx) => {
  state.set(ctx.from.id, { lang: "lt", step: "idle" });
  await ctx.answerCbQuery();
  await ctx.reply(`${T.lt.welcomeTitle}\n${T.lt.subtitle}`, mainKeyboard("lt"));
});

bot.action("lang_en", async (ctx) => {
  state.set(ctx.from.id, { lang: "en", step: "idle" });
  await ctx.answerCbQuery();
  await ctx.reply(`${T.en.welcomeTitle}\n${T.en.subtitle}`, mainKeyboard("en"));
});

// Skoniai / Flavours
bot.hears(["📦 Skoniai", "📦 Flavours"], async (ctx) => {
  const lang = getLang(ctx);
  const title = lang === "lt" ? "📦 Skoniai (20mg):" : "📦 Flavours (20mg):";
  await ctx.reply(`${title}\n${T[lang].freeShip}\n\n(jei nori – galiu pridėt kiekvienai prekei atskirą foto)`);

  // siunčiam po vieną foto, jei yra images folderyje
  for (const f of FLAVOURS) {
    const p = imagePathForSlug(f.slug);
    if (p) {
      await ctx.replyWithPhoto({ source: p }, { caption: f.name });
    } else {
      await ctx.reply(`• ${f.name}`);
    }
  }
});

// Kontaktai / Contact
bot.hears(["📞 Kontaktai", "📞 Contact"], (ctx) => {
  const lang = getLang(ctx);
  ctx.reply(T[lang].contact);
});

// Didmena / Wholesale
bot.hears(["🛒 Didmena", "🛒 Wholesale"], (ctx) => {
  const lang = getLang(ctx);
  const head =
    lang === "lt"
      ? `${T.lt.welcomeTitle}\n${T.lt.subtitle}\n\n${T.lt.wholesalePick}`
      : `${T.en.welcomeTitle}\n${T.en.subtitle}\n\n${T.en.wholesalePick}`;
  ctx.reply(head, dealsKeyboard());
});

bot.action(DEALS.map(d => d.key), async (ctx) => {
  const lang = getLang(ctx);
  const deal = DEALS.find(d => d.key === ctx.callbackQuery.data);
  const s = state.get(ctx.from.id) || { lang };
  state.set(ctx.from.id, { ...s, deal, step: "name" });
  await ctx.answerCbQuery();
  await ctx.reply(
    `${lang === "lt" ? "Pasirinkta" : "Selected"}: ${deal.qty} / ${deal.price}€\n\n${T[lang].shippingIntro}\n\n${T[lang].askName}`
  );
});

// formos žingsniai
bot.on("text", async (ctx) => {
  const s = state.get(ctx.from.id);
  if (!s || !s.step || s.step === "idle") return;

  const lang = s.lang || "lt";
  const text = ctx.message.text?.trim();

  if (s.step === "name") {
    s.name = text; s.step = "phone";
    state.set(ctx.from.id, s);
    return ctx.reply(T[lang].askPhone);
  }
  if (s.step === "phone") {
    s.phone = text; s.step = "email";
    state.set(ctx.from.id, s);
    return ctx.reply(T[lang].askEmail);
  }
  if (s.step === "email") {
    s.email = text; s.step = "city";
    state.set(ctx.from.id, s);
    return ctx.reply(T[lang].askCity);
  }
  if (s.step === "city") {
    s.city = text; s.step = "address";
    state.set(ctx.from.id, s);
    return ctx.reply(T[lang].askAddress);
  }
  if (s.step === "address") {
    s.address = text; s.step = "zip";
    state.set(ctx.from.id, s);
    return ctx.reply(T[lang].askZip);
  }
  if (s.step === "zip") {
    s.zip = text; s.step = "payment";
    state.set(ctx.from.id, s);
    return ctx.reply(T[lang].paymentPick, paymentKeyboard(lang));
  }

  // mokėjimo įrodymas (po pasirinkimo)
  if (s.step === "await_proof") {
    // jei vartotojas parašė kažką (txid ar pan)
    const orderId = s.orderId || ("TT-" + Date.now().toString().slice(-6));
    await ctx.reply(lang === "lt"
      ? `Gauta ✅ Užsakymas ${orderId} perduotas patvirtinimui.`
      : `Received ✅ Order ${orderId} sent for approval.`
    );

    if (ADMIN) {
      await ctx.telegram.sendMessage(
        ADMIN,
        `🧾 NEW ORDER ${orderId}\n` +
        `Deal: ${s.deal.qty} units / €${s.deal.price}\n` +
        `Shipping: FREE\n` +
        `Name: ${s.name}\nPhone: ${s.phone}\nEmail: ${s.email}\nCity: ${s.city}\nAddress/Locker: ${s.address}\nZIP: ${s.zip}\n` +
        `Payment: ${s.paymentMethod}\n` +
        `Proof: ${text}\n` +
        `User: @${ctx.from.username || "n/a"} (id ${ctx.from.id})`
      );
    } else {
      console.log("ADMIN_CHAT_ID not set. Order:", orderId, s);
    }

    s.step = "idle";
    state.set(ctx.from.id, s);
  }
});

bot.action("pay_crypto", async (ctx) => {
  const s = state.get(ctx.from.id);
  if (!s?.deal) return;
  const lang = s.lang || "lt";
  const orderId = "TT-" + Date.now().toString().slice(-6);

  s.paymentMethod = "CRYPTO";
  s.orderId = orderId;
  s.step = "await_proof";
  state.set(ctx.from.id, s);

  await ctx.answerCbQuery();
  await ctx.reply(
    `${T[lang].orderSummary}\n` +
    `ID: ${orderId}\n` +
    `${s.deal.qty} vnt / €${s.deal.price}\n` +
    `${T[lang].freeShip}\n\n` +
    (lang === "lt" ? process.env.CRYPTO_TEST_TEXT_LT : process.env.CRYPTO_TEST_TEXT_EN) +
    `\n\n${T[lang].sendProof}`
  );
});

bot.action("pay_paypal", async (ctx) => {
  const s = state.get(ctx.from.id);
  if (!s?.deal) return;
  const lang = s.lang || "lt";
  const orderId = "TT-" + Date.now().toString().slice(-6);

  s.paymentMethod = "PAYPAL";
  s.orderId = orderId;
  s.step = "await_proof";
  state.set(ctx.from.id, s);

  await ctx.answerCbQuery();
  await ctx.reply(
    `${T[lang].orderSummary}\n` +
    `ID: ${orderId}\n` +
    `${s.deal.qty} vnt / €${s.deal.price}\n` +
    `${T[lang].freeShip}\n\n` +
    (lang === "lt" ? process.env.PAYPAL_TEST_TEXT_LT : process.env.PAYPAL_TEST_TEXT_EN) +
    `\n\n${T[lang].sendProof}`
  );
});

bot.launch();
console.log("Bot running...");
