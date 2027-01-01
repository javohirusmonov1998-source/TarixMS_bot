// Har fanning o'z kanaliga viktorina va botga taklif posti
const BOT_LINK = "https://t.me/TarixMilliySertifikat_testbot";
export const FANLAR = {
  tarix: { kanal: "@TARIXCHI_USMONOV", belgi: "🏛", tugma: "📚 Tarix milliy sertifikat testlari", matn: "Tarixdan koʻproq testlarni botda yeching: mavzulashgan testlar, mock testlar va reyting.\n\n🗓 Amaldagi 11 ta darslik boʻyicha Yil/Asr, Atamalar, Islohotlar, Kashfiyotlar va Poytaxtlar haqidagi testlar endi bitta platformada: @Yilni_topbot",
    qoshimcha: [["🗓 Yilni top testlari", "https://t.me/Yilni_topbot"]] },
  huquq: { kanal: "@HUQUQCHI_USMONOV", belgi: "⚖️", tugma: "⚖️ Huquq testlari", matn: "Huquqdan koʻproq testlarni botda yeching: mavzulashgan testlar va reyting." },
  tanqidiy: { kanal: "@tanqidiy_test", belgi: "🧠", tugma: "🧠 Tanqidiy fikrlash testlari", matn: "Tanqidiy fikrlashdan koʻproq testlarni botda yeching: mavzulashgan testlar va reyting." }
};
// Alohida fan botida (env.FAN) faqat o'sha fan
export const fanlar = env => Object.keys(FANLAR).filter(f => env.FAN ? f === env.FAN : !env.FANLAR || env.FANLAR.split(",").includes(f));
const tg = async (env, method, body) => (await fetch("https://api.telegram.org/bot" + env.BOT_TOKEN + "/" + method,
  { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
const fayl = async (env, yol) => (await env.ASSETS.fetch("https://assets.local/app/quiz/" + yol)).json();

// Taklif posti: kuniga bir marta
const taklif = async (env, f, chat) => {
  const s = await tg(env, "sendMessage", {
    chat_id: chat, text: "📚 Har kuni yangi savol!\n\n" + f.matn + "\n\n✍️ Muallif: Javohir Usmonov",
    reply_markup: { inline_keyboard: [[f.tugma, env.BOT_LINK || BOT_LINK], ...(f.qoshimcha || [])].map(([text, url]) => [{ text, url }]) }
  });
  return s.ok ? "" : s.description || "Xabar yuborilmadi";
};

// Eyler-Venn, moslashtirish, xronologiya: javobi yashirin (spoyler) matnli post
async function qollanma(env, fan, chat, tartib) {
  const soni = await fayl(env, fan + "/qsoni.json");
  const n = (tartib + (env.FAN ? 100 : 0)) % soni;
  const text = (await fayl(env, fan + "/q" + Math.floor(n / 50) + ".json"))[n % 50];
  const r = await tg(env, "sendMessage", { chat_id: chat, text, parse_mode: "HTML",
    reply_markup: { inline_keyboard: [[{ text: "📚 Testlarni yechish", url: env.BOT_LINK || BOT_LINK }]] } });
  return r.ok ? "" : r.description || "Qo'llanma yuborilmadi";
}

export async function yubor(env, fan, chat, tartib, reklama = true) {
  const f = FANLAR[fan];
  // Qo'llanmasi yo'q fanda faqat viktorina
  const bor = Number(await fayl(env, fan + "/qsoni.json")) > 0;
  // Navbat almashib turadi: toq - viktorina, juft - qo'llanma
  if (bor && tartib % 2 === 0) {
    const x = await qollanma(env, fan, chat, tartib / 2 - 1);
    return x || (reklama ? taklif(env, f, chat) : "");
  }
  const soni = await fayl(env, fan + "/soni.json");
  // Katta qadam: savollar aralash keladi va hammasi tugamaguncha takrorlanmaydi
  let qadam = 7919;
  const ekub = (a, b) => b ? ekub(b, a % b) : a;
  while (ekub(qadam, soni) !== 1) qadam++;
  // Alohida fan boti umumiy bot tashlagan savollarni qaytarmasligi uchun navbatni keyinroqdan boshlaydi
  const n = ((tartib + (env.FAN ? 200 : 0)) * qadam) % soni;
  const [manba, q, variantlar, javob, izoh] = (await fayl(env, fan + "/" + Math.floor(n / 200) + ".json"))[n % 200];
  const v = variantlar.map((text, i) => ({ text, togri: i === javob }));
  for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; }
  const r = await tg(env, "sendPoll", {
    chat_id: chat, question: (f.belgi + " Kun savoli · " + manba + "\n\n" + q).slice(0, 300), options: v.map(x => ({ text: x.text })),
    type: "quiz", correct_option_ids: [v.findIndex(x => x.togri)], is_anonymous: true, ...(izoh ? { explanation: izoh } : {})
  });
  if (!r.ok) return r.description || "Viktorina yuborilmadi";
  return reklama ? taklif(env, f, chat) : "";
}

// Bot kanalga post yoza oladimi
export async function yozaOladi(env, kanal) {
  try {
    const r = await tg(env, "getChatMember", { chat_id: kanal, user_id: Number(env.BOT_TOKEN.split(":")[0]) });
    return !!(r.ok && (r.result.status === "creator" || (r.result.status === "administrator" && r.result.can_post_messages)));
  } catch (e) { return false; }
}

export const postKanal = (env, fan, saqlangan) => saqlangan || (fan === "tarix" && env.POST_KANAL) || FANLAR[fan].kanal;

// Har soatda chaqiriladi; tanlangan soatlarda yuboradi (Toshkent, UTC+5)
export async function autopost(env, db, now = Date.now()) {
  const t = new Date(now + 5 * 36e5), kun = t.toISOString().slice(0, 10), soat = t.getUTCHours();
  for (const fan of fanlar(env)) {
    const n = await db.postNavbat(fan, kun, soat);
    if (!n) continue;
    let xato;
    try { xato = await yubor(env, fan, postKanal(env, fan, n.kanal), n.tartib, n.reklama); } catch (e) { xato = String(e.message || e); }
    await db.postXato(fan, xato);
  }
}
