// Kanalga har kuni viktorina va botga taklif posti
const BOT_LINK = "https://t.me/Usmonov_Sertifikatbot";
export const postKanal = env => env.POST_KANAL || "@TARIXCHI_USMONOV";
const tg = async (env, method, body) => (await fetch("https://api.telegram.org/bot" + env.BOT_TOKEN + "/" + method,
  { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();
const fayl = async (env, nom) => (await env.ASSETS.fetch("https://assets.local/app/quiz/" + nom)).json();

export async function yubor(env, chat, tartib, reklama = true) {
  const soni = await fayl(env, "soni.json");
  // Katta qadam: savollar aralash keladi va hammasi tugamaguncha takrorlanmaydi
  let qadam = 7919;
  const ekub = (a, b) => b ? ekub(b, a % b) : a;
  while (ekub(qadam, soni) !== 1) qadam++;
  const n = (tartib * qadam) % soni;
  const [manba, q, variantlar, javob, izoh] = (await fayl(env, Math.floor(n / 200) + ".json"))[n % 200];
  const v = variantlar.map((text, i) => ({ text, togri: i === javob }));
  for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; }
  const r = await tg(env, "sendPoll", {
    chat_id: chat, question: ("🏛 Kun savoli · " + manba + "\n\n" + q).slice(0, 300), options: v.map(x => ({ text: x.text })),
    type: "quiz", correct_option_ids: [v.findIndex(x => x.togri)], is_anonymous: true, ...(izoh ? { explanation: izoh } : {})
  });
  if (!r.ok) return r.description || "Viktorina yuborilmadi";
  if (!reklama) return "";
  const s = await tg(env, "sendMessage", {
    chat_id: chat, text: "📚 Har kuni yangi savol!\n\nKoʻproq testlarni botda yeching: mavzulashgan testlar, mock testlar va reyting.\n\n🗓 Amaldagi 11 ta darslik boʻyicha Yil/Asr, Atamalar, Islohotlar, Kashfiyotlar va Poytaxtlar haqidagi testlar endi bitta platformada: @Yilni_topbot\n\n✍️ Muallif: Javohir Usmonov",
    reply_markup: { inline_keyboard: [
      [{ text: "📚 Tarix milliy sertifikat testlari", url: BOT_LINK }],
      [{ text: "🗓 Yilni top testlari", url: "https://t.me/Yilni_topbot" }]
    ] }
  });
  return s.ok ? "" : s.description || "Xabar yuborilmadi";
}

// Bot kanalga post yoza oladimi
export async function huquqBor(env) {
  try {
    const r = await tg(env, "getChatMember", { chat_id: postKanal(env), user_id: Number(env.BOT_TOKEN.split(":")[0]) });
    return !!(r.ok && (r.result.status === "creator" || (r.result.status === "administrator" && r.result.can_post_messages)));
  } catch (e) { return false; }
}

// Har soatda chaqiriladi; tanlangan soatlarda yuboradi (Toshkent, UTC+5)
export async function autopost(env, db, now = Date.now()) {
  const t = new Date(now + 5 * 36e5), kun = t.toISOString().slice(0, 10), soat = t.getUTCHours();
  const n = await db.postNavbat(kun, soat);
  if (!n) return;
  let xato;
  try { xato = await yubor(env, postKanal(env), n.tartib, n.reklama); } catch (e) { xato = String(e.message || e); }
  await db.postXato(xato);
}
