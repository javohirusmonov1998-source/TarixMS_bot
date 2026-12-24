// Server bilan ishlaydigan bo'limlar: mock testlar, sertifikat, esse, profil, taklif, reyting
const API = window.TEKSHIR_URL ? new URL("/api", window.TEKSHIR_URL).href : "";
let me = null;
async function api(act, extra) {
  if (!API) return { xato: "Server ulanmagan" };
  try { return await (await fetch(API, { method: "POST", body: JSON.stringify({ ...extra, act, initData: (tg && tg.initData) || "" }) })).json(); }
  catch (e) { return { xato: "Internet bilan aloqa yo'q. Qayta urinib ko'ring." }; }
}
const loadMe = async () => { const r = await api("profile"); if (!r.xato) me = r; return r; };
const input = (placeholder, value = "", tag = "input") => {
  const x = el(tag, "field"); if (tag === "input") x.type = "text"; x.placeholder = placeholder; x.value = value; return x;
};
const back = fn => btn("← Orqaga", "", fn);
// So'rov kelguncha boshqa sahifaga o'tilgan bo'lsa, javob chizilmaydi
function later(box, promise, draw) {
  box.replaceChildren(card(muted("Yuklanmoqda...")));
  promise.then(r => { if (!box.isConnected) return; box.replaceChildren(...(r.xato ? [card(muted(r.xato))] : draw(r).filter(Boolean))); });
  return box;
}

// ---------- Kun hikmati ----------
const QUOTES = [
  ["Kuch — adolatdadir.", "Amir Temur"],
  ["Odami ersang, demagil odami,\nOniki yo'q xalq g'amidin g'ami.", "Alisher Navoiy"],
  ["Har kimki vafo qilsa, vafo topqusidur,\nHar kimki jafo qilsa, jafo topqusidur.", "Zahiriddin Muhammad Bobur"],
  ["Haq olinur, berilmas.", "Mahmudxo'ja Behbudiy"],
  ["Tarbiya bizlar uchun yo hayot — yo mamot, yo najot — yo halokat, yo saodat — yo falokat masalasidur.", "Abdulla Avloniy"],
  ["Tarix — hayot muallimi.", "Sitseron"],
  ["Xalq farovonligi — oliy qonun.", "Sitseron"],
  ["Erkin bo'lish uchun hammamiz qonunlarga bo'ysunamiz.", "Sitseron"],
  ["Erkinlik — qonunlar ruxsat bergan hamma ishni qilish huquqidir.", "Sharl Monteskyo"],
  ["Qonun — ehtirosdan xoli aqldir.", "Arastu"],
  ["Fikr yuritmasdan o'qish behuda, o'qimasdan fikr yuritish xatarli.", "Konfutsiy"]
];
function quote() {
  const [text, who] = QUOTES[Math.floor((Date.now() + 5 * 36e5) / 864e5) % QUOTES.length];
  return el("div", "card quote", muted("📜 Kun hikmati"), el("div", "", "«" + text + "»"), el("b", "", "— " + who));
}

// ---------- Sertifikat (rasmiy emas) ----------
const levelOf = ball => ball >= 70 ? "A+" : ball >= 65 ? "A" : ball >= 60 ? "B+" : ball >= 55 ? "B" : ball >= 50 ? "C+" : ball >= 46 ? "C" : "";
const fullName = () => (me && [me.fam, me.ism, me.ota].filter(Boolean).join(" ")) || data.set.fio || (user ? [user.first_name, user.last_name].filter(Boolean).join(" ") : "O'quvchi");
function certImage(title, subject, ball, level) {
  const c = el("canvas"); c.width = 1200; c.height = 850;
  const x = c.getContext("2d"), t = s => data.set.script === "kirill" ? cyr(s) : s;
  const write = (s, y, font, color = "#3b2f1e") => {
    x.font = font; x.fillStyle = color; x.textAlign = "center"; let size = parseInt(font.match(/(\d+)px/)[1]);
    while (x.measureText(t(s)).width > 1040 && size > 14) x.font = font.replace(/\d+px/, (size -= 2) + "px");
    x.fillText(t(s), 600, y);
  };
  x.fillStyle = "#fbf5e6"; x.fillRect(0, 0, 1200, 850);
  x.strokeStyle = "#b8902f"; x.lineWidth = 14; x.strokeRect(30, 30, 1140, 790); x.lineWidth = 3; x.strokeRect(58, 58, 1084, 734);
  write("TARIXCHI USMONOV", 140, "bold 34px serif", "#8a6a1c");
  write("SERTIFIKAT", 230, "bold 76px serif");
  write(fullName(), 340, "bold 52px serif");
  write(subject + " fanidan " + title + " natijasi", 405, "30px serif");
  write(level, 540, "bold 120px serif", "#0f766e");
  write("Ball: " + ball + " / 75", 600, "34px serif");
  write("Sana: " + new Date().toLocaleDateString("ru-RU") + " · Muallif: Javohir Usmonov", 665, "26px serif");
  write("RASMIY EMAS", 735, "bold 46px sans-serif", "#c2413b");
  write("Mashq uchun. Ball to'g'ri javoblar ulushidan taxminiy hisoblangan.", 775, "22px sans-serif", "#7a6a55");
  return c.toDataURL("image/png");
}
function certificateView(title, subject, ball, level) {
  closeZoom();
  const url = certImage(title, subject, ball, level), img = el("img", "pic"); img.src = url;
  const send = btn("📩 Chatga yuborish", "opt", async () => {
    send.disabled = true; const r = await api("certificate", { image: url });
    toast(r.ok ? "Bot chatiga yuborildi ✅" : r.xato); send.disabled = false;
  });
  const name = input("Familiya va ism (sertifikat uchun)", fullName());
  name.onchange = () => { data.set.fio = name.value.trim(); me = me && { ...me, fam: "", ism: "", ota: "" }; save(); certificateView(title, subject, ball, level); };
  document.body.append(el("div", "modal", img, name, send, btn("Yopish", "main", closeZoom)));
}
function certButton(title, subject, ball) {
  const level = levelOf(ball);
  return level ? btn("🎓 Sertifikat (" + level + ")", "main wide", () => certificateView(title, subject, ball, level))
    : card(muted("Sertifikat 46 balldan beriladi. Sizda: " + ball + " ball."));
}

// ---------- Mock testlar (kod bilan) ----------
const fanName = id => (FANLAR.find(f => f[0] === id) || [0, 0, "Tarix"])[2];
function mocks() {
  const code = input("Test kodi"), box = el("div");
  code.oninput = () => code.value = code.value.toUpperCase().replace(/\s/g, "");
  const open = () => code.value && openMock(code.value);
  page(2, back(home), el("h1", "", "Mock testlar"), card(el("b", "", "Test kodi"), muted("Ustoz bergan kodni kiriting."), code, btn("Testni ochish →", "main wide", open)),
    me && me.admin ? btn("🛠 Testlarni boshqarish", "opt", adminMocks) : null,
    el("h2", "", "Natijalarim"), later(box, api("history"), r => r.list.length
      ? r.list.map(a => item(a.title, a.correct + "/" + a.total + " · " + a.ball + " ball" + (a.level ? " · " + a.level : ""), () => openMock(a.code)))
      : [card(muted("Hali topshirilgan mock yo'q."))]));
  if (!me) loadMe().then(() => me && me.admin && box.isConnected && mocks());
}
async function openMock(code) {
  screen(card("Tekshirilmoqda..."));
  const m = await api("open", { code });
  if (m.xato) { mocks(); return toast(m.xato); }
  if (m.result) return mockResult(m);
  sheet(m);
}
function sheet(m) {
  const key = "mock-" + m.code, n = m.closed + m.match + m.open_n, end = Date.now() + m.left * 1000;
  let ans = [];
  try { ans = JSON.parse(localStorage.getItem(key)) || []; } catch (e) {}
  const count = el("b", ""), clock = el("b", "");
  const set = (i, v) => { ans[i] = v; count.textContent = ans.filter(Boolean).length + "/" + n + " javob"; try { localStorage.setItem(key, JSON.stringify(ans)); } catch (e) {} };
  const row = (i, letters) => el("div", "line lat", el("span", "num", String(i + 1)), ...[...letters].map(l => {
    const b = btn(l, "dot" + (ans[i] === l.toUpperCase() ? " on" : ""), () => { set(i, l.toUpperCase()); b.parentNode.querySelectorAll(".dot").forEach(d => d.classList.toggle("on", d === b)); });
    return b;
  }));
  const writeRow = j => {
    const i = m.closed + m.match + j, pair = m.open_n % 2 === 0;
    const x = input("JAVOB", ans[i] || ""); x.classList.add("lat"); x.autocapitalize = "characters"; x.autocomplete = "off";
    x.oninput = () => { x.value = x.value.toUpperCase().replace(/\s/g, ""); set(i, x.value); };
    const num = m.closed + m.match + (pair ? Math.floor(j / 2) : j) + 1;
    return el("div", "line lat", el("span", "num", pair && j % 2 ? "" : String(num)), pair ? el("b", "", j % 2 ? "b)" : "a)") : null, x);
  };
  const submit = async auto => {
    if (!auto && !confirm("Testni yakunlaysizmi? Javobsiz: " + (n - ans.filter(Boolean).length))) return;
    const r = await api("submit", { code: m.code, answers: Array.from({ length: n }, (_, i) => ans[i] || "") });
    if (r.xato) return toast(r.xato);
    try { localStorage.removeItem(key); } catch (e) {}
    data.tests++; touch(r.result.correct); save(); mockResult(r);
  };
  const range = (from, len) => Array.from({ length: len }, (_, i) => from + i);
  screen(el("div", "sticky", el("div", "row head", btn("✕", "", () => { if (confirm("Chiqasizmi? Vaqt to'xtamaydi.")) mocks(); }), el("b", "", m.title), clock), count),
    m.pdf ? btn("📄 Savollar (PDF)", "opt", () => link_(m.pdf)) : null,
    m.closed ? card(el("h2", "", "Yopiq testlar"), ...range(0, m.closed).map(i => row(i, "ABCD"))) : null,
    m.match ? card(el("h2", "", "Moslashtirish"), ...range(m.closed, m.match).map(i => row(i, "abcdef"))) : null,
    m.open_n ? card(el("h2", "", "Yozma topshiriqlar"), muted("Katta harflar bilan, probelsiz. Masalan: AMIRHAYDAR"), ...range(0, m.open_n).map(writeRow)) : null,
    btn("✓ Testni yakunlash", "main wide", () => submit(false)));
  set(0, ans[0]);
  const tick = () => {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    clock.textContent = "⏱ " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0");
    if (!left) submit(true); else timers.push(setTimeout(tick, 1000));
  };
  tick();
}
// Javob tartib raqamini varaqadagi savol raqamiga aylantiradi (masalan 36 a)
function qLabel(m, i) {
  const j = i - m.closed - m.match;
  if (j < 0 || m.open_n % 2) return String(i + 1);
  return (m.closed + m.match + Math.floor(j / 2) + 1) + (j % 2 ? " b)" : " a)");
}
function mockResult(m) {
  const r = m.result, subject = fanName(m.fan);
  page(2, back(mocks), el("h1", "", m.title), card(el("h1", "", r.ball + " ball" + (r.level ? " · " + r.level : "")), r.correct + " / " + r.total + " to'g'ri"),
    ["tarix", "huquq", "onatili"].includes(m.fan) ? certButton(m.title, subject, r.ball) : null,
    el("h2", "", "Xatolar tahlili (" + r.wrong.length + ")"),
    m.open && r.wrong.length ? card(muted("To'g'ri javoblar test yopilgandan keyin ko'rinadi. Shunda shu kodni qayta kiriting.")) : null,
    ...r.wrong.map(w => card(el("b", "", qLabel(m, w.i) + "-savol"), el("div", "bad lat", "❌ Siz: " + (w.mine || "javob yo'q")), w.right === null ? null : el("div", "ok lat", "✅ To'g'ri: " + w.right))),
    r.wrong.length ? null : card("Xato yo'q. Barakalla! 🎉"));
}

// ---------- Admin: testlar va esselar ----------
function adminMocks() {
  const box = el("div");
  page(2, back(mocks), el("h1", "", "Testlarni boshqarish"), btn("➕ Yangi mock test", "main wide", newMock), btn("✍️ Tekshirilmagan esselar", "opt", pending),
    later(box, api("mocks"), r => r.list.length ? r.list.map(m => card(el("b", "", m.title + " · kod: " + m.code), muted((m.open ? "🟢 Ochiq" : "🔴 Yopiq") + " · " + m.n + " kishi · " + m.minutes + " daqiqa"),
      el("div", "seg",
        btn(m.open ? "To'xtatish" : "Ochish", "", async () => { await api("toggle", { code: m.code, open: !m.open }); adminMocks(); }),
        btn("Natijalar", "", () => mockTable(m)),
        btn("O'chirish", "", async () => { if (confirm(m.title + " va uning natijalari o'chirilsinmi?")) { await api("delete", { code: m.code }); adminMocks(); } }))))
      : [card(muted("Hali test yo'q."))]));
}
function newMock() {
  const title = input("Test nomi (masalan: 2-mock)"), code = input("Kod (masalan: 1224)"), minutes = input("Vaqt, daqiqa", "150");
  const closed = input("Yopiq javoblar ketma-ket: ABCDDA...", "", "textarea"), match = input("Moslashtirish javoblari: BDE", "");
  const written = input("Har qatorga bitta yozma javob. Muqobillar | bilan (4 tagacha):\nAMIR HAYDAR|HAYDAR\nMUSHRIFONA", "", "textarea");
  const pdf = input("Savollar PDF havolasi (ixtiyoriy)");
  let subject = "tarix";
  const seg = el("div", "seg", ...FANLAR.map(([id, icon, nom]) => btn(nom, id === subject ? "on" : "", e => {
    subject = id; seg.querySelectorAll("button").forEach(x => x.classList.remove("on")); e.currentTarget.classList.add("on");
  })));
  page(2, back(adminMocks), el("h1", "", "Yangi mock test"), seg, title, code, minutes,
    el("h2", "", "Javoblar kaliti"), closed, match, written, pdf,
    btn("Saqlash", "main wide", async () => {
      const r = await api("newMock", { title: title.value, code: code.value.replace(/\s/g, ""), minutes: minutes.value, closed: closed.value, match: match.value, written: written.value, pdf: pdf.value, fan: subject });
      if (r.xato) return toast(r.xato);
      adminMocks(); toast("Saqlandi: " + r.n + " ta javob. Kodni o'quvchilarga bering.");
    }));
}
function mockTable(m) {
  page(2, back(adminMocks), el("h1", "", m.title), later(el("div"), api("results", { code: m.code }), r => r.list.length
    ? r.list.map((a, i) => card(el("b", "", (i + 1) + ". " + ((a.fam + " " + a.ism).trim() || a.name)), muted(a.correct + "/" + a.total + " · " + a.ball + " ball" + (a.level ? " · " + a.level : "") + (a.username ? " · @" + a.username : ""))))
    : [card(muted("Hali hech kim topshirmagan."))]));
}
function pending() {
  page(2, back(adminMocks), el("h1", "", "Esselar"), later(el("div"), api("pending"), r => r.list.length ? r.list.map(e => {
    const total = input("Ball (0–24)"), comment = input("Izoh", "", "textarea");
    return card(el("b", "", (e.fam + " " + e.ism).trim() || e.name), muted(e.topic), el("div", "q", e.body), total, comment,
      btn("Bahoni yuborish", "main wide", async () => { if (total.value === "") return toast("Ball yozing"); await api("grade", { id: e.id, total: total.value, comment: comment.value }); pending(); }));
  }) : [card(muted("Tekshirilmagan esse yo'q."))]));
}

// ---------- Esse ----------
const words = t => (t.match(/[\p{L}\p{N}ʻʼ‘’'-]+/gu) || []).length;
let draft = { topic: "", text: "", mode: "yozish", photos: [], read: "" };
// Rasm yuborishdan oldin kichraytiriladi
const shrink = file => new Promise((ok, fail) => {
  const img = new Image(), url = URL.createObjectURL(file);
  img.onload = () => {
    const k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = el("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.75));
  };
  img.onerror = () => { URL.revokeObjectURL(url); fail(); };
  img.src = url;
});
function essay() {
  const photo = draft.mode === "rasm";
  const topic = input("Esse mavzusi (topshiriq matni)", draft.topic, "textarea");
  topic.oninput = () => draft.topic = topic.value;
  const mode = el("div", "seg", ...[["yozish", "✍️ Shu yerda yozish"], ["rasm", "📷 Rasm yuklash"]].map(([id, n]) => btn(n, id === draft.mode ? "on" : "", () => { draft.mode = id; essay(); })));
  let body;
  if (photo) {
    const pick = el("input"); pick.type = "file"; pick.accept = "image/*"; pick.multiple = true; pick.hidden = true;
    pick.onchange = async () => {
      for (const f of [...pick.files]) {
        if (draft.photos.length >= 4) { toast("Ko'pi bilan 4 ta rasm"); break; }
        try { draft.photos.push(await shrink(f)); } catch (e) { toast("Bu rasm ochilmadi"); }
      }
      essay();
    };
    body = [card(muted("Varaqni yorug' joyda, tepadan, butun sahifa ko'rinadigan qilib suratga oling. 1–4 ta rasm, tartib bilan.")),
      ...draft.photos.map((src, i) => { const img = el("img", "pic"); img.src = src; return card(el("b", "", (i + 1) + "-sahifa"), img, btn("🗑 Olib tashlash", "opt", () => { draft.photos.splice(i, 1); essay(); })); }),
      pick, btn("➕ Rasm qo'shish", "opt wide", () => pick.click())];
  } else {
    const text = input("Essengizni shu yerga yozing", draft.text, "textarea"), count = muted(words(draft.text) + " so'z");
    text.rows = 12;
    text.oninput = () => { draft.text = text.value; count.textContent = words(text.value) + " so'z"; };
    body = [text, count];
  }
  const send = btn("Tekshirishga yuborish", "main wide", async () => {
    if (!draft.topic.trim()) return toast("Mavzuni yozing");
    if (photo && !draft.photos.length) return toast("Avval rasm qo'shing");
    send.disabled = true; send.textContent = "Tekshirilmoqda...";
    const r = await api("essay", photo ? { topic: draft.topic, images: draft.photos } : { topic: draft.topic, text: draft.text });
    if (r.xato) { send.disabled = false; send.textContent = "Tekshirishga yuborish"; return toast(r.xato); }
    draft = { topic: "", text: "", mode: draft.mode, photos: [], read: r.read || "" };
    if (send.isConnected) essay();
    toast(r.total === null ? "Essengiz ustozga yuborildi" : "Baho: " + r.total + "/24");
  });
  page(2, back(home), el("h1", "", "✍️ Esse tekshirish"),
    card(el("b", "", "Talablar"), muted("Publitsistik uslub, kirish, kamida 3 xatboshili asosiy qism va xulosa. Ikki qarash va o'z fikringiz. Reja va epigraf yo'q. Kamida 100 so'z. 24 ballik mezon."),
      muted("Baho taxminiy, rasmiy ekspert bahosi emas. Ko'chirmakashlik tekshirilmaydi. Matn yoki rasm tekshirish uchun sun'iy intellekt xizmatiga yoki ustozga yuboriladi.")),
    mode, topic, ...body, send,
    draft.read ? card(el("b", "", "Rasmdan o'qilgan matn"), muted("Noto'g'ri o'qilgan bo'lsa, baho ham noaniq. Aniqroq surat bilan qayta yuboring."), el("div", "note", draft.read)) : null,
    el("h2", "", "Esselarim"),
    later(el("div"), api("essays"), r => r.list.length ? r.list.map(e => card(el("b", "", e.total === null ? "⏳ Tekshirilmoqda" : e.total + " / 24" + (e.by === "ai" ? " · sun'iy intellekt" : e.by === "ustoz" ? " · ustoz" : "")),
      muted(e.topic), e.comment ? el("div", "note", e.comment) : null)) : [card(muted("Hali esse yubormadingiz."))]));
}

// ---------- Profil: ism-familiya va taklif ----------
function nameCard() {
  const box = el("div");
  return later(box, loadMe(), () => {
    const fam = input("Familiya", me.fam), ism = input("Ism", me.ism), ota = input("Otasining ismi (ixtiyoriy)", me.ota);
    const url = BOT + "?start=ref_" + me.id;
    return [card(el("b", "", "Ism-familiya"), muted("Reyting va sertifikatda ko'rsatiladi."), fam, ism, ota, btn("Saqlash", "main wide", async () => {
      const r = await api("save", { fam: fam.value, ism: ism.value, ota: ota.value });
      if (!r.xato) { data.set.fio = [fam.value, ism.value, ota.value].filter(Boolean).join(" "); save(); }
      toast(r.xato || "Saqlandi ✅");
    })),
    card(el("b", "", "🤝 Do'stlarni taklif qiling"), muted("Shu havola sizniki. U orqali botga birinchi marta kirgan har bir do'stingiz hisobga olinadi."), el("div", "url lat", url),
      el("div", "seg", btn("📤 Ulashish", "on", () => link("https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent("Milliy sertifikatga birga tayyorlanamiz!"))),
        btn("📋 Nusxalash", "", () => navigator.clipboard ? navigator.clipboard.writeText(url).then(() => toast("Nusxalandi"), () => toast("Havolani bosib turib nusxalang")) : toast("Havolani bosib turib nusxalang"))),
      muted("Taklif qilganlar: " + me.invited + " · test topshirgani: " + me.invitedTested))];
  });
}

// ---------- Reyting ----------
let period = "hafta";
function rating() {
  const tabs = el("div", "seg", ...[["hafta", "Haftalik"], ["oy", "Oylik"], ["taklif", "Takliflar"]].map(([id, n]) => btn(n, id === period ? "on" : "", () => { period = id; rating(); })));
  const row = r => card(el("b", "", (["🥇", "🥈", "🥉"][r.place - 1] || r.place + ".") + " " + r.name + (r.me ? " (siz)" : "")),
    muted(period === "taklif" ? r.score + " ta taklif · " + r.extra + " tasi test topshirgan" : r.score + " ball · " + r.extra + " ta mock"));
  page(3, el("h1", "", "Reyting"), tabs, muted(period === "taklif" ? "Havolasini eng ko'p ulashganlar" : "Kod bilan topshirilgan mock testlar ballari"),
    later(el("div"), api("rating", { period }), r => r.list.length ? [...r.list.map(row), r.me && r.me.place > r.list.length ? row(r.me) : null]
      : [card(muted("Hali natija yo'q. Birinchi bo'ling!"))]), btn("Mock testlarga o'tish", "main wide", mocks));
}

applyLook();
gate();
