// Cloudflare Worker: majburiy obuna.
// Settings > Variables and Secrets: BOT_TOKEN (Secret), KALIT (Secret), APP_URL (Text), KANAL (Text, masalan @kanalim)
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
  return JSON.parse(p.get("user") || "{}").id || null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const api = async (method, body) => (await fetch(`https://api.telegram.org/bot${env.BOT_TOKEN}/${method}`, {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body)
    })).json();

    const obuna = async id => {
      const r = await api("getChatMember", { chat_id: env.KANAL, user_id: id });
      if (!r.ok) return false; // bot kanalda admin bo'lmasa ham shu yerga tushadi
      const m = r.result;
      return ["creator", "administrator", "member"].includes(m.status) || (m.status === "restricted" && m.is_member);
    };
    const link = () => "https://t.me/" + env.KANAL.replace("@", "");

    // Botni Telegramga ulaydi (o'rnatishdan keyin GitHub o'zi chaqiradi)
    if (url.pathname === "/setup") {
      // Ochiq qoldirilgan: faqat shu worker manzilini o'z kaliti bilan Telegramga ulaydi
      if (!env.KALIT || !env.BOT_TOKEN) return new Response("BOT_TOKEN yoki KALIT yo'q", { status: 500 });
      const r = await api("setWebhook", { url: url.origin, secret_token: env.KALIT, allowed_updates: ["message", "callback_query"] });
      return new Response(JSON.stringify(r));
    }

    // Ilova shu manzil orqali obunani tekshiradi
    if (url.pathname === "/tekshir") {
      const reply = (body, status = 200) => new Response(JSON.stringify(body), {
        status, headers: { "content-type": "application/json", "access-control-allow-origin": "*" }
      });
      if (request.method !== "POST") return reply({ ok: false }, 405);
      const id = await userId(await request.text(), env.BOT_TOKEN);
      if (!id) return reply({ ok: false, xato: "Ilovani Telegram ichida qayta oching" }, 401);
      return reply({ ok: await obuna(id), kanal: link() });
    }

    if (request.method !== "POST" || !env.KALIT ||
        request.headers.get("X-Telegram-Bot-Api-Secret-Token") !== env.KALIT) return new Response("OK");

    const update = await request.json();
    const welcome = (chat, name) => api("sendMessage", {
      chat_id: chat,
      text: `Assalomu alaykum, ${name}!\nTestlar va imtihonga tayyorgarlik bir joyda.\nBoshlash uchun tugmani bosing.`,
      reply_markup: { inline_keyboard: [[{ text: "Ilovani ochish", web_app: { url: env.APP_URL } }]] }
    });

    const cb = update.callback_query;
    if (cb && cb.data === "tekshir") {
      const ok = await obuna(cb.from.id);
      await api("answerCallbackQuery", { callback_query_id: cb.id, show_alert: !ok, text: ok ? "Rahmat!" : "Siz hali kanalga obuna bo'lmagansiz." });
      if (ok) await welcome(cb.from.id, cb.from.first_name);
      return new Response("OK");
    }

    const msg = update.message;
    if (msg && msg.chat.type === "private" && msg.text && msg.text.startsWith("/start")) {
      if (await obuna(msg.from.id)) await welcome(msg.chat.id, msg.from.first_name);
      else await api("sendMessage", {
        chat_id: msg.chat.id,
        text: "Botdan foydalanish uchun kanalimizga obuna bo'ling, so'ng «✅ Obuna bo'ldim — tekshirish» tugmasini bosing.",
        reply_markup: { inline_keyboard: [
          [{ text: "📢 Telegram kanal", url: link() }],
          [{ text: "✅ Obuna bo'ldim — tekshirish", callback_data: "tekshir" }]
        ] }
      });
    }
    return new Response("OK");
  }
};
