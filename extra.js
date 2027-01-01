// Server bilan ishlaydigan bo'limlar: mock testlar, sertifikat, esse, profil, taklif, reyting
const API = window.TEKSHIR_URL ? new URL("/api", window.TEKSHIR_URL).href : "";
let me = null;
async function api(act, extra) {
  if (!API) return { xato: "Server ulanmagan" };
  try { return await (await fetch(API, { method: "POST", body: JSON.stringify({ ...extra, act, initData: (tg && tg.initData) || "" }) })).json().then(r => { if (r.yopiq) locked(r.yopiq); return r; }); }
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
  page(2, back(mocks), el("h1", "", "Testlarni boshqarish"), btn("➕ Yangi mock test", "main wide", newMock), btn("✍️ Tekshirilmagan esselar", "opt", pending), btn("📊 Foydalanuvchilar statistikasi", "opt", statsPage),
    later(box, api("mocks"), r => r.list.length ? r.list.map(m => card(el("b", "", m.title + " · kod: " + m.code), muted((m.open ? "🟢 Ochiq" : "🔴 Yopiq") + " · " + m.n + " kishi · " + m.minutes + " daqiqa"),
      el("div", "seg",
        btn(m.open ? "To'xtatish" : "Ochish", "", async () => { await api("toggle", { code: m.code, open: !m.open }); adminMocks(); }),
        btn("Natijalar", "", () => mockTable(m)),
        btn("O'chirish", "", async () => { if (confirm(m.title + " va uning natijalari o'chirilsinmi?")) { await api("delete", { code: m.code }); adminMocks(); } }))))
      : [card(muted("Hali test yo'q."))]));
}
// ---------- Faollik statistikasi (admin) ----------
const DAVR = [[1, "Bugun"], [7, "7 kun"], [30, "30 kun"], [0, "Hammasi"]];
const foiz = (a, b) => b ? Math.round(a / b * 100) : 0;
const fanNomi = id => (FANLAR.find(f => f[0] === id) || [id, "", id])[2];
const vaqt = ms => new Date(ms).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
// Bitta qator: nom, foiz, chiziq va izoh
function ulush(title, pct, note) {
  const name = el("div", "row", el("span", "", title), el("b", "", pct + "%")), line = bar(pct);
  name.style.display = "flex"; name.style.gap = "8px"; name.style.justifyContent = "space-between"; name.style.marginTop = "12px"; line.style.margin = "4px 0 2px"; line.style.height = "10px";
  return el("div", "", name, line, note ? muted(note) : null);
}
const davrChips = (days, go) => { const row = el("div", "chips", ...DAVR.map(([d, n]) => btn(n, d === days ? "on" : "", () => go(d)))); row.style.flexWrap = "wrap"; return row; };
const natija = x => "o'rtacha natija " + foiz(x.ok, x.total) + "%";
function reportPage(days = 0) {
  page(0, back(home), el("h1", "", "Faollik statistikasi"), davrChips(days, reportPage), later(el("div"), api("report", { days }), r => {
    const tests = r.all.n || 0, books = r.books.reduce((a, x) => a + x.n, 0), found = el("div"), search = input("🔍 O'quvchi ismi yoki username");
    search.type = "search"; let shown = 30;
    const fio = u => ((u.fam || "") + " " + (u.ism || "")).trim() || u.name || "Ismsiz";
    const draw = () => {
      const q = search.value.trim().toLowerCase(), list = r.people.filter(u => !q || (fio(u) + " " + u.name + " " + u.username).toLowerCase().includes(q));
      found.replaceChildren(...list.slice(0, shown).map((u, i) => item(i + 1 + ". " + fio(u), u.n + " ta test · " + natija(u) + " · " + vaqt(u.last), () => personPage(u.id, fio(u), days))),
        ...(list.length > shown ? [btn("Yana ko'rsatish", "main wide", () => { shown += 30; draw(); })] : []),
        ...(list.length ? [] : [card(muted("Bu davrda test ishlagan o'quvchi yo'q"))]));
    };
    search.oninput = () => { shown = 30; draw(); };
    draw();
    return [
      card(el("b", "", "📈 Umumiy faollik"), muted("Jami " + r.users + " kishi · tanlangan davrda " + tests + " ta test ishlandi"),
        ulush("Bugun kirganlar", foiz(r.today, r.users), r.today + " kishi"),
        ulush("7 kunda kirganlar", foiz(r.week, r.users), r.week + " kishi"),
        ulush("30 kunda kirganlar", foiz(r.month, r.users), r.month + " kishi"),
        ulush("Test ishlaganlar (" + DAVR.find(d => d[0] === days)[1].toLowerCase() + ")", foiz(r.people.length, r.users), r.people.length + " kishi"),
        tests ? muted("Umumiy " + natija(r.all)) : null),
      card(el("b", "", "📚 Fanlar bo'yicha"), ...(r.fans.length ? r.fans.map(x => ulush(fanNomi(x.fan), foiz(x.n, tests), x.n + " ta test · " + x.users + " kishi · " + natija(x))) : [muted("Hali ma'lumot yo'q")])),
      card(el("b", "", "📘 Darsliklar bo'yicha"), ...(r.books.length ? r.books.map(x => ulush(x.kitob + (x.kitob.includes(fanNomi(x.fan)) ? "" : " · " + fanNomi(x.fan)), foiz(x.n, books), x.n + " ta test · " + x.users + " kishi · " + natija(x))) : [muted("Hali ma'lumot yo'q")])),
      el("h2", "", "👤 O'quvchilar"), search, found];
  }));
}
function personPage(id, name, days) {
  page(0, back(() => reportPage(days)), el("h1", "", name), davrChips(days, d => personPage(id, name, d)), later(el("div"), api("report", { id, days }), r => {
    const n = r.fans.reduce((a, x) => a + x.n, 0);
    if (!n) return [card(muted("Bu davrda test ishlamagan"))];
    return [card(el("b", "", "Fanlar bo'yicha faolligi"), ...r.fans.map(x => ulush(fanNomi(x.fan), foiz(x.n, n), x.n + " ta test · " + natija(x)))),
      el("h2", "", "Ishlagan testlari"), ...r.list.map(x => card(el("b", "", x.nom), muted(fanNomi(x.fan) + (x.kitob ? " · " + x.kitob : "")),
        el("div", foiz(x.ok, x.total) >= 60 ? "ok" : "bad", foiz(x.ok, x.total) + "% · " + x.ok + "/" + x.total), muted(vaqt(x.ts))))];
  }));
}
const STAT_COLORS = ["#2563eb", "#16a34a", "#f59e0b", "#7c3aed", "#dc2626", "#0891b2"];
function percentCard(title, list, total) {
  return card(el("b", "", title), ...(list.length ? list.flatMap((x, i) => {
    const pct = Math.round(x.n / total * 100), line = bar(pct), name = el("div", "row", el("span", "", x.k), el("b", "", pct + "% · " + x.n));
    line.firstChild.style.background = STAT_COLORS[i % STAT_COLORS.length];
    name.style.justifyContent = "space-between"; name.style.marginTop = "10px"; line.style.margin = "4px 0 0"; line.style.height = "12px";
    return [name, line];
  }) : [muted("Hali ma'lumot yo'q")]));
}
// Admin uchun foydalanuvchilar ro'yxati: qidiruv, holat bo'yicha saralash, ochish va bloklash
const holat = u => u.access === "blocked" ? "blok" : u.access === "open" || u.fans || u.bonus.length ? "ochiq" : u.left ? "sinov" : "tugadi";
const HOLAT = { sinov: "⏳ Sinovda", tugadi: "🔒 Tugagan", ochiq: "✅ Ochiq", blok: "🚫 Blok" };
function usersPage() {
  const search = input("🔍 Ism, username, hudud yoki ID"), box = el("div");
  search.type = "search";
  page(0, back(home), el("h1", "", "Foydalanuvchilar ro'yxati"), search, later(box, api("users"), r => {
    const found = el("div"); let shown = 50, filter = "";
    const fio = u => ((u.fam || "") + " " + (u.ism || "")).trim() || u.name || "Ismsiz";
    const isMe = u => String(u.username || "").toLowerCase() === ADMIN.toLowerCase();
    const set = async (u, access, ask) => {
      if (!confirm(fio(u) + ": " + ask)) return;
      const x = await api("access", { id: u.id, access });
      if (x.xato) return toast(x.xato);
      u.access = access; draw(); toast("Saqlandi ✅");
    };
    // Har bir o'quvchiga fanlar alohida ochiladi
    const opened = u => u.access === "open" ? PULLIK.map(f => f[0]) : String(u.fans || "").split(",").filter(Boolean);
    const toggle = async (u, id, nom) => {
      const list = opened(u).filter(f => f !== id);
      if (!confirm(fio(u) + ": " + nom + " yopilsinmi?")) return;
      const x = await api("fans", { id: u.id, fans: list });
      if (x.xato) return toast(x.xato);
      u.fans = list.join(","); if (u.access === "open") u.access = "";
      draw(); toast("Saqlandi ✅");
    };
    const sana = ms => new Date(ms).toLocaleDateString("ru-RU", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit" });
    const timed = (u, id) => u.bonus.find(b => b.fan === id);
    // 30 kunlik ochish (to'lov bo'yicha): ochish, uzaytirish, yopish
    const month = async (u, id, nom, off) => {
      if (!confirm(fio(u) + ": " + nom + (off ? " yopilsinmi?" : " 30 kunga ochilsinmi?"))) return;
      const x = await api("month", { id: u.id, fan: id, off });
      if (x.xato) return toast(x.xato);
      u.bonus = x.bonus; draw(); toast("Saqlandi ✅");
    };
    const wrap = kids => { const row = el("div", "chips", ...kids); row.style.flexWrap = "wrap"; return row; };
    const fanRow = u => wrap(PULLIK.map(([id, , nom]) => {
      const w = timed(u, id), forever = opened(u).includes(id);
      if (forever) return btn("✅ " + nom, "on", () => toggle(u, id, nom));
      return w ? btn("✅ " + nom + " · " + sana(w.until), "on", () => month(u, id, nom, true)) : btn("➕ " + nom, "", () => month(u, id, nom));
    }));
    const extend = u => u.bonus.length ? wrap(PULLIK.filter(f => timed(u, f[0]) && !opened(u).includes(f[0]))
      .map(([id, , nom]) => btn("🔁 " + nom + " +30 kun", "", () => month(u, id, nom)))) : null;
    const label = u => holat(u) !== "ochiq" ? HOLAT[holat(u)] + (holat(u) === "sinov" ? " · " + u.left + " kun qoldi" : "")
      : u.access === "open" ? "✅ Hamma fan ochiq"
      : "✅ Ochiq: " + FANLAR.filter(f => opened(u).includes(f[0]) || timed(u, f[0])).map(f => f[2] + (opened(u).includes(f[0]) ? "" : " (" + (timed(u, f[0]).src ? "" : "🎁 ") + sana(timed(u, f[0]).until) + " gacha)")).join(", ");
    const actions = u => isMe(u) ? [] : [muted("30 kunga ochish:"), fanRow(u), extend(u),
      u.access !== "open" ? btn("✅ Hamma fanni ochish", "opt", () => set(u, "open", "kirish ochilsinmi?")) : btn("↩️ Ochiqlikni bekor qilish", "opt", () => set(u, "", "ochiqlik bekor qilinsinmi?")),
      u.access !== "blocked" ? btn("🚫 Bloklash", "opt", () => set(u, "blocked", "bloklansinmi?")) : btn("🔓 Blokdan chiqarish", "opt", () => set(u, "", "blokdan chiqarilsinmi?"))];
    // Hammaga birdaniga ochish (aksiya, bayram): muddat tugagach har kim o'z holatiga qaytadi
    const ommaviy = el("div");
    const ochHamma = async kun => {
      if (!confirm(kun ? "HAMMAGA " + kun + " kunga barcha testlar ochilsinmi?" : "Hammaga ochiqlik to'xtatilsinmi?")) return;
      const x = await api("hammaga", { kun });
      if (x.xato) return toast(x.xato);
      r.hammaga = x.hammaga; ommaviyChiz(); toast("Saqlandi ✅");
    };
    const ommaviyChiz = () => {
      const row = el("div", "chips", ...[1, 3, 7, 30].map(k => btn(k + " kun", "", () => ochHamma(k))));
      row.style.flexWrap = "wrap";
      ommaviy.replaceChildren(card(el("b", "", "🎁 Hammaga birdaniga ochish"),
        muted(r.hammaga ? "✅ Hozir hammaga ochiq: " + new Date(r.hammaga).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent", dateStyle: "short", timeStyle: "short" }) + " gacha"
          : "Bosilgan muddatga barcha obunachilarga (yangilariga ham) ochiladi. Bloklanganlarga ochilmaydi."),
        row, r.hammaga ? btn("⏹ To'xtatish", "opt wide", () => ochHamma(0)) : null));
    };
    ommaviyChiz();
    const draw = () => {
      const q = search.value.trim().toLowerCase();
      const list = r.list.filter(u => (!filter || holat(u) === filter) && (!q || [fio(u), u.name, u.username, u.region, u.district, u.status, u.goal, u.id].join(" ").toLowerCase().includes(q)));
      found.replaceChildren(el("div", "chips", ...[["", "Hammasi"], ...Object.entries(HOLAT)].map(([k, n]) =>
          btn(n + " " + r.list.filter(u => !k || holat(u) === k).length, k === filter ? "on" : "", () => { filter = k; shown = 50; draw(); }))),
        muted(list.length + " kishi · oxirgi kirganlar tepada"), ...list.slice(0, shown).map((u, i) => card(
        el("b", "", i + 1 + ". " + fio(u)),
        muted(isMe(u) ? "👑 Admin" : label(u)),
        u.region || u.district ? muted("📍 " + [u.region, u.district].filter(Boolean).join(", ")) : null,
        u.status ? muted("👤 " + u.status) : muted("Anketa to'ldirilmagan"),
        u.goal ? muted("🎯 " + u.goal) : null,
        u.seen ? muted("🕒 " + new Date(u.seen).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent", dateStyle: "short", timeStyle: "short" })) : null,
        u.username ? btn("✈️ @" + u.username, "opt", () => openUrl("https://t.me/" + u.username)) : null,
        ...actions(u))),
        ...(list.length > shown ? [btn("Yana ko'rsatish", "main wide", () => { shown += 50; draw(); })] : []));
    };
    search.oninput = () => { shown = 50; draw(); };
    draw();
    return [ommaviy, found];
  }));
}
function statsPage() {
  page(2, back(adminMocks), el("h1", "", "Statistika"), btn("👥 Ro'yxatni ko'rish", "main wide", usersPage), later(el("div"), api("stats"), r => [card(el("b", "", "Jami: " + r.total + " kishi")),
    ...[["🎯 Maqsadi bo'yicha", r.goal], ["👤 Holati bo'yicha", r.status], ["📍 Hududlar bo'yicha", r.region]].map(([n, list]) => percentCard(n, list, r.answered || r.total))]));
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
    return [btn("📅 Rejam", "opt wide", planPage), btn("📝 Hudud, holat va maqsad", "opt wide", onboarding),
    card(el("b", "", "Ism-familiya"), muted("Reyting va sertifikatda ko'rsatiladi."), fam, ism, ota, btn("Saqlash", "main wide", async () => {
      const r = await api("save", { fam: fam.value, ism: ism.value, ota: ota.value });
      if (!r.xato) { data.set.fio = [fam.value, ism.value, ota.value].filter(Boolean).join(" "); save(); }
      toast(r.xato || "Saqlandi ✅");
    })),
    inviteCard(me, profile)];
  });
}

function invitePage() {
  page(4, back(home), el("h1", "", "Do'st taklif qilish"), later(el("div"), loadMe(), () => [inviteCard(me, invitePage)]));
}

// Taklif kartasi: havola, faol do'stlar soni va mukofotni olish
function inviteCard(r, done) {
  const url = BOT + "?start=ref_" + r.id, step = r.available ? r.need : r.activeRefs % r.need;
  const claim = async (id, nom) => {
    if (!confirm(nom + " fani " + r.days + " kunga ochilsinmi?")) return;
    const x = await api("claim", { fan: id });
    if (x.xato) return toast(x.xato);
    allowed = x.fans;
    if (!data.set.subjects.includes(id)) data.set.subjects.push(id);
    fan = id; save();
    if (me) Object.assign(me, x.ref);
    toast("Ochildi ✅"); done();
  };
  const chips = el("div", "chips", ...PULLIK.map(([id, icon, nom]) => btn(icon + " " + nom, "", () => claim(id, nom))));
  chips.style.flexWrap = "wrap";
  return card(el("b", "", "🤝 " + r.need + " ta do'st = 1 fan " + r.days + " kun bepul"),
    muted("Do'stingiz havolangiz orqali birinchi marta kirib, bitta testda kamida 10 ta savolga javob bersa, hisobga o'tadi."),
    el("b", "", "Faol do'stlar: " + step + " / " + r.need), bar(step / r.need * 100),
    muted("Jami taklif: " + r.invited + " · faoli: " + r.activeRefs),
    ...r.rewards.map(w => muted((w.src ? "✅ " : "🎁 ") + FANLAR.find(f => f[0] === w.fan)[2] + " ochiq: " + new Date(w.until).toLocaleDateString("ru-RU", { timeZone: "Asia/Tashkent" }) + " gacha")),
    ...(r.available ? [el("b", "", "🎉 Mukofot tayyor! Fanni tanlang:"), chips] : []),
    el("div", "url lat", url),
    el("div", "seg", btn("📤 Ulashish", "on", () => link("https://t.me/share/url?url=" + encodeURIComponent(url) + "&text=" + encodeURIComponent("Milliy sertifikatga birga tayyorlanamiz!"))),
      btn("📋 Nusxalash", "", () => navigator.clipboard ? navigator.clipboard.writeText(url).then(() => toast("Nusxalandi"), () => toast("Havolani bosib turib nusxalang")) : toast("Havolani bosib turib nusxalang"))));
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

// ---------- Ro'yxatdan o'tish (4 qadam) ----------
const REGIONS = ["Andijon", "Buxoro", "Farg'ona", "Jizzax", "Xorazm", "Namangan", "Navoiy", "Qashqadaryo", "Qoraqalpog'iston", "Samarqand", "Sirdaryo", "Surxondaryo", "Toshkent viloyati", "Toshkent shahri"];
const STATUSES = ["O'quvchi", "Abituriyent", "Talaba", "O'qituvchi"];
const GOALS = ["Milliy sertifikat", "Attestatsiya", "Vazir jamg'armasi", "Olimpiada", "OTMga kirish"];
async function start() {
  screen(card("Yuklanmoqda..."));
  const r = await Promise.race([loadMe(), new Promise(done => setTimeout(done, 6000, { xato: "kutildi" }))]);
  if (r.yopiq) return;
  if (r.xato) return home();
  data.set.status = r.status; save();
  api("progress", { done: doneTopics() });
  r.region ? home() : onboarding();
}
function onboarding() {
  const p = { fam: me.fam || (user && user.last_name) || "", ism: me.ism || (user && user.first_name) || "", region: me.region || "", district: me.district || "", status: me.status || "", goal: me.goal || "" };
  const step = n => {
    const next = () => step(n + 1);
    const choose = (key, list, after) => el("div", "tiles", ...list.map(v => btn(v, "tile" + (p[key] === v ? " on" : ""), () => { p[key] = v; after(); })));
    const finish = async () => {
      const r = await api("onboard", p);
      if (r.xato) return toast(r.xato);
      data.set.status = p.status; data.set.fio = (p.fam + " " + p.ism).trim(); save(); me = { ...me, ...p };
      home(); toast("Ma'lumotlaringiz saqlandi ✅");
    };
    let body;
    if (n === 1) {
      const fam = input("Familiya", p.fam), ism = input("Ism", p.ism);
      body = [el("h2", "", "Tanishaylik"), fam, ism, btn("Davom etish", "main wide", () => { p.fam = fam.value.trim(); p.ism = ism.value.trim(); if (!p.ism) return toast("Ismingizni yozing"); next(); })];
    } else if (n === 2) {
      const district = input("Tuman yoki shahar", p.district); district.oninput = () => p.district = district.value;
      body = [el("h2", "", "Qaysi hududdansiz?"), district, choose("region", REGIONS, next)];
    } else if (n === 3) body = [el("h2", "", "Siz kimsiz?"), choose("status", STATUSES, next)];
    else {
      // Bir nechta maqsad tanlash mumkin
      const picked = new Set(p.goal ? p.goal.split(", ") : []);
      body = [el("h2", "", "Maqsadingiz nima?"), muted("Bir nechtasini tanlash mumkin."),
        el("div", "tiles", ...GOALS.map(v => btn(v, "tile" + (picked.has(v) ? " on" : ""), e => {
          picked.has(v) ? picked.delete(v) : picked.add(v); e.currentTarget.classList.toggle("on");
          p.goal = GOALS.filter(g => picked.has(g)).join(", ");
        }))),
        btn("Saqlash", "main wide", () => p.goal ? finish() : toast("Kamida bitta maqsad tanlang"))];
    }
    screen(muted(n + " / 4"), bar(n / 4 * 100), ...body,
      muted("Ma'lumotlar statistika va sertifikat uchun ishlatiladi, ustoz ko'radi."),
      n > 1 ? back(() => step(n - 1)) : null, btn("Keyinroq", "", home));
  };
  step(1);
}

// ---------- Kunlik / oylik reja ----------
function planPage() {
  const box = el("div");
  page(0, back(home), el("h1", "", "📅 Rejam"), muted("Mavzu testida 80% va undan yuqori olsangiz, mavzu bajarilgan hisoblanadi."),
    later(box, loadMe(), () => {
      const plan = me.plan;
      let type = plan ? plan.type : "kun", target = plan ? plan.target : "";
      const per = input("Nechta mavzu?", plan ? String(plan.per) : "1"); per.inputMode = "numeric";
      const note = input("Rejangizni yozing (masalan: kechqurun 8-sinf huquq)", plan ? plan.note : "", "textarea");
      const date = el("input", "field"); date.type = "date"; date.value = plan ? plan.exam : data.set.exam;
      const pick = (list, on, set) => { const seg = el("div", "seg", ...list.map(([id, n]) => btn(n, id === on ? "on" : "", e => { set(id); seg.querySelectorAll("button").forEach(x => x.classList.remove("on")); e.currentTarget.classList.add("on"); }))); return seg; };
      return [
        plan ? card(el("b", "", plan.behind ? "⚠️ " + plan.behind + " ta mavzu orqadasiz" : "✅ Rejadasiz"),
          muted((plan.type === "kun" ? "Kuniga " : "Oyiga ") + plan.per + " mavzu · bajarildi: " + Math.max(0, plan.done - plan.base) + " · kerak edi: " + (plan.expected - plan.base))) : null,
        card(el("b", "", plan ? "Rejani yangilash" : "Yangi reja"),
          pick([["kun", "Kunlik"], ["oy", "Oylik"]], type, v => type = v), per, note,
          muted("Imtihon sanasi"), date, muted("Qaysi darajani olmoqchisiz?"),
          pick(["C", "C+", "B", "B+", "A", "A+"].map(x => [x, x]), target, v => target = v),
          muted("Orqada qolsangiz, bot soat 20:00 da eslatadi."),
          btn("Saqlash", "main wide", async () => {
            const r = await api("plan", { type, per: per.value, note: note.value, exam: date.value, target });
            if (r.xato) return toast(r.xato);
            data.set.exam = date.value; save(); planPage(); toast("Reja saqlandi ✅");
          }),
          plan ? btn("Rejani o'chirish", "opt wide", async () => { if (confirm("Reja o'chirilsinmi?")) { await api("plan", { off: true }); planPage(); } }) : null)
      ];
    }));
}

// ---------- Bo'limlar yo'li (sovg'alar bilan) va sinflar xaritasi ----------
const fanTopics = () => (fan === "tanqidiy" ? BOOKS.filter(fanniki) : shelf()).flatMap(b => b.mavzular);
const node = (m, i, next, again) => btn(bestOf(m) >= 80 ? "✓" : String(i + 1), "node" + (bestOf(m) >= 80 ? " done" : m === next ? " next" : ""), () => openTopic(m, again));
function road() {
  const topics = fanTopics(), next = nextTopic(), out = [];
  data.gifts = data.gifts || {};
  for (let from = 0; from < topics.length; from += 5) {
    const part = topics.slice(from, from + 5), done = part.filter(m => bestOf(m) >= 80).length, key = fan + ":" + part[0].nom;
    out.push(el("h2", "", (from / 5 + 1) + "-bo'lim · " + done + "/" + part.length));
    part.forEach((m, j) => { const x = node(m, from + j, next, road); x.style.marginLeft = [0, 90, 130, 90, 0][j] + "px"; out.push(x); });
    const ready = done === part.length && !data.gifts[key];
    out.push(btn(data.gifts[key] ? "✅" : "🎁", "gift" + (ready ? " ready" : ""), () => {
      if (data.gifts[key]) return toast("Bu sovg'a ochilgan");
      if (!ready) return toast("Sovg'a uchun bo'limdagi barcha mavzularda 80% oling");
      data.gifts[key] = 1; data.xp += 20; save(); road(); toast("🎁 +20 ball!");
    }));
  }
  page(1, back(home), el("h1", "", "Mavzu zanjiri"), muted(fanNom()), out.length ? el("div", "road", ...out) : card(muted("Mavzular tayyorlanmoqda.")));
}
function classMap() {
  const next = nextTopic();
  page(1, back(home), el("h1", "", "Sinflar jadvali"), muted(fanNom()), ...shelf().map(b => card(
    el("b", "", b.sinf + "-sinf · " + b.nom + " — " + b.mavzular.filter(m => bestOf(m) >= 80).length + "/" + b.mavzular.length),
    b.mavzular.length ? el("div", "strip", ...b.mavzular.map((m, i) => node(m, i, next, classMap))) : muted("Tayyorlanmoqda"))));
}

// ---------- Materiallar (tarix) ----------
const openUrl = url => /^https:\/\/t\.me\//.test(url) && tg && tg.openTelegramLink ? tg.openTelegramLink(url) : link_(url);
// Havolalar: admin ilovaning o'zidan qo'shadi (video, Telegram post, katta fayl)
function linkList(dir) {
  const box = el("div"), draw = async () => {
    const r = await api("links", { dir });
    if (!box.isConnected) return;
    const admin = isAdmin();
    const name = input("Nomi (masalan: 1-dars videosi)"), url = input("Havola: https://t.me/...");
    box.replaceChildren(...(r.list || []).flatMap(l => [item("🔗 " + l.title, "Ochish", () => openUrl(l.url)),
      admin ? btn("🗑 «" + l.title + "» ni o'chirish", "opt", async () => { if (confirm("O'chirilsinmi?")) { await api("delLink", { id: l.id }); draw(); } }) : null]).filter(Boolean),
      ...(admin ? [card(el("b", "", "➕ Havola qo'shish"), name, url, btn("Qo'shish", "main wide", async () => {
        const x = await api("addLink", { dir, title: name.value, url: url.value.trim() });
        if (x.xato) return toast(x.xato);
        draw(); toast("Qo'shildi ✅");
      }))] : []));
  };
  setTimeout(draw);
  return box;
}
function folder(name, dir, from) {
  page(1, back(from), el("h1", "", name), linkList(dir), el("h2", "", "PDF fayllar"), pdfList(dir),
    isAdmin() ? btn("➕ PDF joylash", "main", () => link_(REPO + "/upload/main/pdf/" + dir)) : null);
}
const TEXTBOOKS = [[6, "", "Qadimgi dunyo tarixi", "darslik-6"],
  ...[7, 8, 9, 10, 11].flatMap(g => [[g, "ozb", "O'zbekiston tarixi", "darslik-" + g + "-ozb"], [g, "jahon", "Jahon tarixi", "darslik-" + g + "-jahon"]])];
const PARTS = [["📖", "Universal qo'llanma", "universal"], ["▶️", "Tushuntirish videolari", "video"], ["✅", "Mavzulashgan testlar", "testlar"],
  ["🏛", "Sertifikat (mavzuli)", "sertifikat"], ["🕰", "Super xronologiya", "xronologiya"], ["📘", "Muhim qo'llanmalar", "muhim"],
  ["📚", "Tarix kitoblari", "kitob"], ["📈", "Tahlil (mavzuli)", "tahlil"], ["💬", "Savol-javob", "savol"]];
// Darslik mavzulari: faylda qism ("ozb" yoki "jahon") ko'rsatilmagan bo'lsa, O'zbekiston tarixiga kiradi
const bookTopics = (g, qism) => BOOKS.filter(b => (b.fan || "tarix") === "tarix" && b.sinf === g).flatMap(b =>
  b.bolimlar ? b.bolimlar[qism === "jahon" ? 1 : 0].mavzular : !qism || (b.qism || "ozb") === qism ? b.mavzular : []);
function textbook(t) {
  const [g, qism, name, dir] = t, title = g + "-sinf · " + name, again = () => textbook(t);
  const topics = bookTopics(g, qism), tests = topics.filter(m => (m.testlar || []).length || m.savollar.length);
  const tiles = PARTS.map(([icon, label, part]) => {
    const state = el("span", "", "Hozircha bo'sh"), key = dir + "/" + part;
    const x = btn("", "tile", () => {
      if (part === "testlar") return page(1, back(again), el("h1", "", label), muted(title), ...tests.map(m => topicItem(m, () => textbook(t))),
        linkList(key), pdfList(key), isAdmin() ? btn("➕ PDF joylash", "main", () => link_(REPO + "/upload/main/pdf/" + key)) : null);
      if (part === "savol") return page(1, back(again), el("h1", "", label), muted(title + " · Bilaman · Takrorlayman"), ...topics.filter(m => m.savollar.length).map(cardItem),
        linkList(key), pdfList(key), isAdmin() ? btn("➕ PDF joylash", "main", () => link_(REPO + "/upload/main/pdf/" + key)) : null);
      folder(label, key, again);
    });
    x.append(el("i", "", icon), el("b", "", label), state);
    return { x, state, key, fixed: part === "testlar" ? tests.length : part === "savol" ? topics.filter(m => m.savollar.length).length : 0 };
  });
  page(1, back(materials), el("h1", "", title), el("div", "tiles three-col", ...tiles.map(z => z.x)));
  // Har bo'limda nechta material borligi
  Promise.all([api("linkCounts", { dir: dir + "/" }), loadPdfs()]).then(([r]) => tiles.forEach(z => {
    const n = z.fixed + ((r.list || []).find(l => l.dir === z.key) || { n: 0 }).n + (pdfs || []).filter(f => f.startsWith("/pdf/" + z.key + "/")).length;
    if (n) z.state.textContent = n + " ochiq";
  }));
}
function materials() {
  if (!ruxsat("tarix")) return fanYopiq("tarix");
  page(1, back(home), el("h1", "", "📚 Materiallar"), el("h2", "", "Tarix darsliklari"),
    el("div", "grid", ...TEXTBOOKS.map(t => { const x = btn("", "book", () => textbook(t)); x.append(el("b", "", t[0] + "-sinf"), el("div", "", t[2])); return x; })),
    el("h2", "", "Umumiy materiallar"),
    ...[["🏛", "Milliy sertifikat (umumiy)", "umumiy-material"], ["🗺", "Xaritalar", "xarita"], ["📈", "Tahlillar", "tahlil"], ["📋", "Imtihonda tushgan savollar", "tushgan"]]
      .map(([i, n, dir]) => item(i + " " + n, "Ochish", () => folder(n, dir, materials))));
}

applyLook();
gate();
