// Cloudflare Worker: majburiy obuna, mock testlar, reyting, taklif, esse, postlar va eslatmalar.
// Settings > Variables and Secrets: BOT_TOKEN (Secret), KALIT (Secret), APP_URL (Text), KANAL (Text, masalan @kanalim)
// Ixtiyoriy: AI_KEY (Secret, Gemini API kaliti) - bo'lmasa esse ustozga yuboriladi; ADMIN (Text, username)
import { Db } from "./db.js";
import { baho, soz } from "./esse.js";
import { ustozJavob } from "./ai.js";
import { autopost, yubor, yozaOladi, postKanal, fanlar } from "./post.js";
export { Db };
const enc = new TextEncoder();

async function hmac(key, data) {
  const k = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}

// Ilovadan kelgan ma'lumot haqiqatan Telegramdanmi
async function userId(initData, token) {
  const p = new URLSearchParams(initData), hash = p.get("hash");
  p.delete("hash");
  const text = [...p].map(([k, v]) => k + "=" + v).sort().join("\n");
  const sign = await hmac(await hmac(enc.encode("WebAppData"), token), text);
  if ([...sign].map(b => b.toString(16).padStart(2, "0")).join("") !== hash) return null;
  if (Date.now() / 1000 - Number(p.get("auth_date")) > 86400) return null;
  const user = JSON.parse(p.get("user") || "{}");
  return user.id ? user : null;
}

const CORS = { "content-type": "application/json", "access-control-allow-origin": "*" };
const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: CORS });
const isAdmin = (env, u) => String(u.username || "").toLowerCase() === String(env.ADMIN || "Usmonov_Javohirbek").toLowerCase();
const store = env => env.DB.get(env.DB.idFromName("asosiy"));
const tgUrl = (env, method) => `${env.TG_API || "https://api.telegram.org"}/bot${env.BOT_TOKEN}/${method}`;

// Admin kiritgan mock test kalitini tekshirib, tartibga soladi
function mockKey(b) {
  const letters = (t, set) => [...String(t || "").toUpperCase().replace(/\d+/g, "").replace(/[^A-Z]/g, "")].map(c => set.includes(c) ? c : "?");
  const closed = letters(b.closed, "ABCD"), match = letters(b.match, "ABCDEF");
  const written = String(b.written || "").split("\n").map(l => l.replace(/^\s*\d+\s*[a-bA-B]?\s*[).]\s*/, "").trim()).filter(Boolean)
    .map(l => l.split(/[|\/;]/).map(x => x.trim()).filter(Boolean).slice(0, 4));
  if (closed.includes("?")) return { xato: "Yopiq javoblarda faqat A, B, C, D bo'lsin" };
  if (match.includes("?")) return { xato: "Moslashtirishda faqat A–F bo'lsin" };
  if (closed.length + match.length + written.length < 1 || written.length > 60 || closed.length > 100 || match.length > 20) return { xato: "Javoblar kaliti bo'sh yoki juda katta" };
  return { k: { closed, match, written } };
}

const limitText = "Kuniga 3 tagacha esse yuborish mumkin";

// Varaqqa yozilgan esse: sun'iy intellekt o'qib baholaydi, kalit bo'lmasa yoki ishlamasa rasmlar ustozga yuboriladi
async function photoEssay(env, db, u, admin, topic, list) {
  const images = list.map(x => /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(x))?.[1]);
  if (!topic) return reply({ xato: "Mavzuni yozing" });
  if (images.length > 4 || images.some(x => !x || x.length > 1.8e6)) return reply({ xato: "1 tadan 4 tagacha rasm yuklang" });
  if (await db.essayCount(u.id) >= 3 && !admin) return reply({ xato: limitText });
  if (env.AI_KEY) {
    try {
      const r = await baho(env, topic, "", images);
      if (r.unreadable) return reply({ xato: "Rasmni o'qib bo'lmadi. Yorug' joyda, tekis holda qayta suratga oling." });
      await db.addEssay(u.id, topic, r.matn, r.total, r.comment, "ai");
      return reply({ total: r.total, comment: r.comment, by: "ai", read: r.matn });
    } catch (e) {}
  }
  const teacher = await db.adminId(env.ADMIN || "Usmonov_Javohirbek");
  if (!teacher) return reply({ xato: "Hozircha rasmni tekshirib bo'lmaydi. Matnni yozib yuboring." });
  const eid = await db.addEssay(u.id, topic, `📷 ${images.length} ta rasm bot chatingizga yuborildi.`, null, "", "");
  for (const [i, data] of images.entries()) {
    const form = new FormData();
    form.set("chat_id", String(teacher));
    form.set("caption", `Esse · ${[u.first_name, u.last_name].filter(Boolean).join(" ")} · ${i + 1}/${images.length}\n${topic}`.slice(0, 900));
    form.set("photo", new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type: "image/jpeg" }), "esse.jpg");
    const r = await (await fetch(tgUrl(env, "sendPhoto"), { method: "POST", body: form })).json();
    if (!r.ok) { await db.dropEssay(eid); return reply({ xato: "Rasm yuborilmadi. Qayta urinib ko'ring." }); }
  }
  return reply({ total: null, comment: "", by: "" });
}

async function handleApi(request, env) {
  let b;
  const size = Number(request.headers.get("content-length") || 0);
  if (size > 8e6) return reply({ xato: "Juda katta so'rov" }, 413);
  try { b = await request.json(); } catch (e) { return reply({ xato: "So'rov noto'g'ri" }, 400); }
  const u = await userId(String(b.initData || ""), env.BOT_TOKEN);
  if (!u) return reply({ xato: "Ilovani Telegram ichida qayta oching" }, 401);
  const db = store(env), admin = isAdmin(env, u), str = (v, n) => String(v ?? "").trim().slice(0, n);
  await db.seen(u);
  const yopiq = admin ? "" : await db.lock(u.id);
  // Muddati tugagan foydalanuvchi ham taklif mukofotini ola oladi
  if (yopiq && !(yopiq === "tugadi" && b.act === "claim")) return reply({ xato: "Kirish yopilgan", yopiq }, 403);
  const fans = admin ? null : await db.fansOf(u.id);
  const send = (method, body) => fetch(tgUrl(env, method), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

  switch (b.act) {
    case "profile": return reply({ ...(await db.profile(u.id)), id: u.id, admin, ai: !!env.AI_KEY });
    case "save": await db.saveProfile(u.id, str(b.fam, 40), str(b.ism, 40), str(b.ota, 40)); return reply({ ok: true });
    case "onboard": {
      const p = { fam: str(b.fam, 40), ism: str(b.ism, 40), region: str(b.region, 30), district: str(b.district, 40), status: str(b.status, 20), goal: str(b.goal, 120) };
      if (!p.ism || !p.region || !p.status || !p.goal) return reply({ xato: "Barcha savollarga javob bering" });
      await db.onboard(u.id, p); return reply({ ok: true });
    }
    case "plan": {
      if (b.off) { await db.setPlan(u.id, null); return reply({ ok: true }); }
      const type = b.type === "oy" ? "oy" : "kun", per = parseInt(b.per);
      if (!(per >= 1 && per <= (type === "kun" ? 20 : 300))) return reply({ xato: type === "kun" ? "Kuniga 1 dan 20 tagacha mavzu" : "Oyiga 1 dan 300 tagacha mavzu" });
      await db.setPlan(u.id, { type, per, note: str(b.note, 300), target: str(b.target, 3), exam: str(b.exam, 10) });
      return reply({ ok: true });
    }
    case "progress": await db.progress(u.id, Math.min(2000, Math.max(0, parseInt(b.done) || 0))); return reply({ ok: true });
    case "remind": await db.setRemind(u.id, ["16:00", "19:00", "21:00"].includes(b.time) ? b.time : ""); return reply({ ok: true });
    case "tested": await db.tested(u.id); return reply({ ok: true });
    case "active": await db.activate(u.id); return reply({ ok: true });
    case "result": {
      const total = parseInt(b.total), ok = parseInt(b.ok);
      if (!["tarix", "huquq", "tanqidiy", "onatili"].includes(b.fan) || !(total >= 1 && total <= 500 && ok >= 0 && ok <= total)) return reply({ xato: "Natija noto'g'ri" });
      await db.addResult(u.id, { fan: b.fan, kitob: str(b.kitob, 60), nom: str(b.nom, 150), ok, total });
      return reply({ ok: true });
    }
    case "claim": {
      if (!["tarix", "huquq", "tanqidiy", "onatili"].includes(b.fan)) return reply({ xato: "Fanni tanlang" });
      if (!(await db.claim(u.id, b.fan))) return reply({ xato: "Hozircha mukofot yo'q" });
      return reply({ ok: true, ref: await db.refInfo(u.id), fans: admin ? null : await db.fansOf(u.id) });
    }
    case "open": return reply(await db.openMock(u.id, str(b.code, 20).toUpperCase(), fans));
    case "submit": return reply(await db.submit(u.id, str(b.code, 20).toUpperCase(), b.answers));
    case "history": return reply({ list: await db.history(u.id) });
    case "rating": return reply(await db.rating(u.id, str(b.period, 8)));
    case "popular": return reply({ list: await db.popular(String(env.ADMIN || "Usmonov_Javohirbek"), str(b.fan, 12)) });
    case "links": return reply({ list: await db.links(str(b.dir, 60)) });
    case "linkCounts": return reply({ list: await db.linkCounts(str(b.dir, 60)) });
    case "ustoz": {
      const fan = ["tarix", "huquq", "tanqidiy", "onatili"].includes(b.fan) ? b.fan : "";
      const savol = str(b.savol, 700);
      if (!fan || !savol) return reply({ xato: "Savol yozing" });
      if (fans && !fans.includes(fan)) return reply({ xato: "Bu fan sizga ochilmagan" });
      if (!env.AI_KEY) return reply({ xato: "AI ustoz hali ulanmagan" });
      if (!(await db.ustozOl(u.id, admin ? 200 : 10))) return reply({ xato: "Bugungi savollar tugadi. Ertaga yana so'rang." });
      const oldin = (Array.isArray(b.oldin) ? b.oldin : []).slice(-6).map(x => ({ r: x && x.r === "a" ? "a" : "u", t: str(x && x.t, 1500) })).filter(x => x.t);
      try { return reply({ javob: await ustozJavob(env, fan, savol, oldin, str(b.baza, 4000)) }); }
      catch (e) {
        await db.ustozQaytar(u.id);
        const band = e.status === 429 || e.status >= 500;
        return reply({ xato: admin ? "AI xatosi: " + String(e.message).slice(0, 200) : band ? "Ustoz hozir band. Birozdan keyin urinib ko'ring." : "AI ustoz vaqtincha ishlamayapti" });
      }
    }
    case "essays": return reply({ list: await db.myEssays(u.id) });
    case "essay": {
      if (fans && !fans.includes("onatili")) return reply({ xato: "Ona tili fani sizga ochilmagan" });
      if (Array.isArray(b.images) && b.images.length) return photoEssay(env, db, u, admin, str(b.topic, 600), b.images);
      const topic = str(b.topic, 600), text = str(b.text, 8000);
      if (!topic || !text) return reply({ xato: "Mavzu va esse matnini yozing" });
      if (await db.essayCount(u.id) >= 3 && !admin) return reply({ xato: limitText });
      let total = null, comment = "", by = "";
      if (soz(text) < 100) { total = 2; comment = "Esse 100 so'zdan kam, shuning uchun mezonga ko'ra tekshirilmaydi va 2 ball."; by = "qoida"; }
      else if (env.AI_KEY) {
        try { ({ total, comment } = await baho(env, topic, text)); by = "ai"; } catch (e) { total = null; }
      }
      await db.addEssay(u.id, topic, text, total, comment, by);
      return reply({ total, comment, by });
    }
    case "certificate": {
      const m = /^data:image\/png;base64,(.+)$/.exec(String(b.image || ""));
      if (!m) return reply({ xato: "Rasm yo'q" });
      const form = new FormData();
      form.set("chat_id", String(u.id));
      form.set("caption", "Sertifikat namunasi (rasmiy emas)");
      form.set("document", new Blob([Uint8Array.from(atob(m[1]), c => c.charCodeAt(0))], { type: "image/png" }), "sertifikat-rasmiy-emas.png");
      const r = await (await fetch(tgUrl(env, "sendDocument"), { method: "POST", body: form })).json();
      return reply(r.ok ? { ok: true } : { xato: "Yuborilmadi. Botda /start bosing." });
    }
  }
  if (!admin) return reply({ xato: "Ruxsat yo'q" }, 403);
  switch (b.act) {
    case "post": {
      const fan = fanlar(env).includes(b.fan) ? b.fan : fanlar(env)[0];
      if (!fan) return reply({ xato: "Bu botda viktorina bazasi yo'q" });
      let p = await db.post(fan);
      if (b.on !== undefined) {
        const soatlar = [...new Set((Array.isArray(b.soatlar) ? b.soatlar : []).map(Number))].sort((x, y) => x - y);
        if (!soatlar.length || soatlar.length > 3 || !soatlar.every(h => Number.isInteger(h) && h >= 6 && h <= 22)) return reply({ xato: "1 tadan 3 tagacha soat tanlang" });
        const kanal = b.kanal === undefined ? p.kanal : str(b.kanal, 40).replace(/^(https:\/\/)?t\.me\//, "@");
        if (kanal && !/^@[A-Za-z0-9_]{4,32}$/.test(kanal)) return reply({ xato: "Kanalni @nomi ko'rinishida yozing" });
        const manzil = postKanal(env, fan, kanal);
        if (b.on && !(await yozaOladi(env, manzil))) return reply({ xato: "Avval botni " + manzil + " kanaliga admin qiling (xabar yozish huquqi bilan)" });
        await db.setPost(fan, !!b.on, soatlar, kanal);
        p = await db.post(fan);
      }
      const manzil = postKanal(env, fan, p.kanal);
      const yoqilgan = {};
      for (const f of fanlar(env)) yoqilgan[f] = (await db.post(f)).on;
      return reply({ ...p, fan, yoqilgan, kanal: manzil, huquq: await yozaOladi(env, manzil) });
    }
    case "postSinov": {
      const fan = fanlar(env).includes(b.fan) ? b.fan : fanlar(env)[0];
      if (!fan) return reply({ xato: "Bu botda viktorina bazasi yo'q" });
      const x = await yubor(env, fan, u.id, await db.postTartib(fan));
      return reply(x ? { xato: x } : { ok: true });
    }
    case "addLink": {
      const dir = str(b.dir, 60), title = str(b.title, 100), url = str(b.url, 300);
      if (!dir || !title || !/^https:\/\/\S+$/.test(url)) return reply({ xato: "Nom va https:// bilan boshlanadigan havola yozing" });
      await db.addLink(dir, title, url); return reply({ ok: true });
    }
    case "delLink": await db.delLink(Number(b.id) || 0); return reply({ ok: true });
    case "stats": return reply(await db.stats());
    case "users": return reply({ list: await db.userList(), hammaga: await db.hammaga() });
    case "hammaga": {
      if (![0, 1, 3, 7, 30].includes(b.kun)) return reply({ xato: "Muddat noto'g'ri" });
      return reply({ ok: true, hammaga: await db.setHammaga(b.kun) });
    }
    case "report": return reply(await db.report(String(env.ADMIN || "Usmonov_Javohirbek"), [0, 1, 7, 30].includes(b.days) ? b.days : 0, Number(b.id) || 0));
    case "setNarx": {
      const sum = Number(b.sum);
      if (!["tarix", "huquq", "tanqidiy", "onatili"].includes(b.fan) || !Number.isInteger(sum) || sum < 0 || sum > 10000000) return reply({ xato: "Narx noto'g'ri" });
      await db.setNarx(b.fan, sum); return reply({ ok: true, narx: await db.narx() });
    }
    case "month": {
      if (!["tarix", "huquq", "tanqidiy", "onatili"].includes(b.fan)) return reply({ xato: "Fanni tanlang" });
      const id = Number(b.id) || 0;
      if (b.off) await db.revoke(id, b.fan); else await db.grant(id, b.fan, "admin");
      return reply({ ok: true, bonus: await db.rewards(id) });
    }
    case "fans": {
      const list = ["tarix", "huquq", "tanqidiy", "onatili"].filter(f => Array.isArray(b.fans) && b.fans.includes(f));
      await db.setFans(Number(b.id) || 0, list); return reply({ ok: true });
    }
    case "access": {
      const access = ["", "open", "blocked"].includes(b.access) ? b.access : null;
      if (access === null) return reply({ xato: "Noto'g'ri amal" }, 400);
      await db.setAccess(Number(b.id) || 0, access); return reply({ ok: true });
    }
    case "mocks": return reply({ list: await db.adminMocks() });
    case "newMock": {
      const key = mockKey(b);
      if (key.xato) return reply(key);
      const code = str(b.code, 20).toUpperCase(), title = str(b.title, 80);
      if (!code || !title) return reply({ xato: "Test nomi va kodini yozing" });
      const ok = await db.saveMock({ code, title, fan: str(b.fan, 12), k: key.k, minutes: Math.min(300, Math.max(1, parseInt(b.minutes) || 150)), pdf: str(b.pdf, 300) });
      return reply(ok ? { ok: true, n: key.k.closed.length + key.k.match.length + key.k.written.length } : { xato: "Bu kod band" });
    }
    case "toggle": await db.toggleMock(str(b.code, 20), !!b.open); return reply({ ok: true });
    case "delete": await db.deleteMock(str(b.code, 20)); return reply({ ok: true });
    case "results": return reply({ list: await db.mockResults(str(b.code, 20)) });
    case "pending": return reply({ list: await db.pendingEssays() });
    case "grade": {
      const total = Math.min(24, Math.max(0, Number(b.total) || 0)), comment = str(b.comment, 2000);
      const e = await db.gradeEssay(Number(b.id), total, comment);
      if (e) await send("sendMessage", { chat_id: e.uid, text: `✍️ Essengiz tekshirildi: ${total}/24\nMavzu: ${e.topic.slice(0, 100)}\n\n${comment}` });
      return reply({ ok: true });
    }
  }
  return reply({ xato: "Noma'lum amal" }, 400);
}

export default {
  async scheduled(event, env) {
    await store(env).reminders();
    await autopost(env, store(env));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    // Webhook kaliti berilmagan bo'lsa, bot tokenidan hosil qilinadi
    const kalit = !env.BOT_TOKEN ? "" : env.KALIT || [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("webhook:" + env.BOT_TOKEN)))].map(x => x.toString(16).padStart(2, "0")).join("");
    if (url.pathname === "/api") {
      if (request.method !== "POST") return reply({ ok: false }, 405);
      return handleApi(request, env);
    }
    // PDF'ni telefonga saqlash: fayl "yuklab olinadigan" sarlavha bilan beriladi
    if (url.pathname.startsWith("/yukla/pdf/") && /\.pdf$/i.test(url.pathname)) {
      const f = await env.ASSETS.fetch(new URL("/app" + url.pathname.slice(6), url));
      if (!f.ok) return new Response("Fayl topilmadi", { status: 404 });
      return new Response(f.body, { headers: {
        "content-type": "application/pdf",
        "content-disposition": "attachment; filename*=UTF-8''" + url.pathname.split("/").pop(),
        "access-control-allow-origin": "https://web.telegram.org"
      } });
    }
    const api = async (method, body) => (await fetch(tgUrl(env, method), {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
    })).json();

    // Majburiy kanallar: KANAL va (bo'lsa) QOSHIMCHA_KANAL (vergul bilan bir nechta). Hammasiga a'zo bo'lish shart.
    const kanallar = [env.KANAL, ...(env.QOSHIMCHA_KANAL || "").split(",")].map(k => (k || "").trim()).filter(Boolean);
    const azo = async (kanal, id) => {
      const r = await api("getChatMember", { chat_id: kanal, user_id: id });
      if (!r.ok) return false; // bot kanalda admin bo'lmasa ham shu yerga tushadi
      const m = r.result;
      return ["creator", "administrator", "member"].includes(m.status) || (m.status === "restricted" && m.is_member);
    };
    const obuna = async id => (await Promise.all(kanallar.map(k => azo(k, id)))).every(Boolean);
    const links = () => kanallar.map(k => "https://t.me/" + k.replace("@", ""));

    // Botni Telegramga ulaydi (o'rnatishdan keyin GitHub o'zi chaqiradi)
    if (url.pathname === "/setup") {
      // Ochiq qoldirilgan: faqat shu worker manzilini o'z kaliti bilan Telegramga ulaydi
      if (!kalit) return new Response("BOT_TOKEN yo'q", { status: 500 });
      const r = await api("setWebhook", { url: url.origin, secret_token: kalit, allowed_updates: ["message", "callback_query"] });
      // Bot menyu tugmasi ham yangi manzilni ochadi
      if (env.APP_URL) r.menu = await api("setChatMenuButton", { menu_button: { type: "web_app", text: "Ilova", web_app: { url: env.APP_URL } } });
      return new Response(JSON.stringify(r));
    }

    // Ilova shu manzil orqali obunani tekshiradi
    if (url.pathname === "/tekshir") {
      if (request.method !== "POST") return reply({ ok: false }, 405);
      const u = await userId(await request.text(), env.BOT_TOKEN);
      if (!u) return reply({ ok: false, xato: "Ilovani Telegram ichida qayta oching" }, 401);
      await store(env).seen(u);
      const yopiq = isAdmin(env, u) ? "" : await store(env).lock(u.id);
      if (yopiq) return reply({ ok: false, yopiq, narx: await store(env).narx(), id: u.id, ref: yopiq === "tugadi" ? await store(env).refInfo(u.id) : null });
      return reply({ ok: await obuna(u.id), narx: await store(env).narx(), kanal: links()[0] || "", kanallar: links(), fans: isAdmin(env, u) ? null : await store(env).fansOf(u.id) });
    }

    if (request.method !== "POST" || !kalit ||
        request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== kalit) return new Response("OK");

    const update = await request.json();
    const blocked = async from => !isAdmin(env, from) && (await store(env).lock(from.id)) === "blok";
    const stop = chat => api("sendMessage", { chat_id: chat, text: "🚫 Sizga botdan foydalanish yopilgan. Savol bo'lsa: @" + (env.ADMIN || "Usmonov_Javohirbek") });
    const welcome = (chat, name) => api("sendMessage", {
      chat_id: chat,
      text: `Assalomu alaykum, ${name}!\nTestlar va imtihonga tayyorgarlik bir joyda.\nBoshlash uchun tugmani bosing.`,
      reply_markup: { inline_keyboard: [[{ text: "Ilovani ochish", web_app: { url: env.APP_URL } }]] }
    });

    const cb = update.callback_query;
    if (cb && cb.data === "tekshir") {
      const ok = await obuna(cb.from.id);
      await api("answerCallbackQuery", { callback_query_id: cb.id, show_alert: !ok, text: ok ? "Rahmat!" : "Siz hali barcha kanallarga obuna bo'lmagansiz." });
      if (ok) await (await blocked(cb.from) ? stop(cb.from.id) : welcome(cb.from.id, cb.from.first_name));
      return new Response("OK");
    }

    // Admin posti: tasdiqlangach hammaga yuboriladi
    if (cb && /^post:/.test(cb.data || "") && isAdmin(env, cb.from)) {
      const [, id] = cb.data.split(":");
      const n = id === "0" ? -1 : await store(env).broadcast(Number(id));
      await api("answerCallbackQuery", { callback_query_id: cb.id });
      await api("editMessageText", { chat_id: cb.message.chat.id, message_id: cb.message.message_id,
        text: n < 0 ? "Bekor qilindi." : n ? `✅ ${n} kishiga yuborilmoqda.` : "Yuboriladigan hech kim yo'q yoki bu post allaqachon yuborilgan." });
      return new Response("OK");
    }

    const msg = update.message;
    if (msg && msg.chat.type === "private") {
      const ref = /^\/start ref_(\d+)/.exec(msg.text || "");
      await store(env).seen(msg.from, { started: true, ref: ref ? Number(ref[1]) : null });
      if (await blocked(msg.from)) { await stop(msg.chat.id); return new Response("OK"); }
      if (isAdmin(env, msg.from) && !(msg.text || "").startsWith("/")) {
        const id = await store(env).draft(msg.chat.id, msg.message_id);
        await api("sendMessage", { chat_id: msg.chat.id, reply_to_message_id: msg.message_id, text: "Shu post barcha foydalanuvchilarga yuborilsinmi?",
          reply_markup: { inline_keyboard: [[{ text: "✅ Ha, yuborilsin", callback_data: "post:" + id }, { text: "❌ Yo'q", callback_data: "post:0" }]] } });
        return new Response("OK");
      }
    }
    if (msg && msg.chat.type === "private" && msg.text && msg.text.startsWith("/start")) {
      if (await obuna(msg.from.id)) await welcome(msg.chat.id, msg.from.first_name);
      else await api("sendMessage", {
        chat_id: msg.chat.id,
        text: "Botdan foydalanish uchun quyidagi kanal(lar)ga obuna bo'ling, so'ng «✅ Obuna bo'ldim — tekshirish» tugmasini bosing.",
        reply_markup: { inline_keyboard: [
          ...links().map(url => [{ text: "📢 " + url.split("/").pop(), url }]),
          [{ text: "✅ Obuna bo'ldim — tekshirish", callback_data: "tekshir" }]
        ] }
      });
    }
    return new Response("OK");
  }
};
