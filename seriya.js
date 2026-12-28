// ---------- Kunlik seriya va Mashhur testlar ----------
const OYLAR = ["Yanvar", "Fevral", "Mart", "Aprel", "May", "Iyun", "Iyul", "Avgust", "Sentabr", "Oktabr", "Noyabr", "Dekabr"];
const NISHON = [3, 7, 14, 30, 60, 100, 200, 365];
const kunSana = k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
// Faol kunlar ro'yxati; birinchi ochilganda avvalgi natija va seriyadan tiklanadi
function faolKunlar() {
  if (!data.days) {
    data.days = {};
    data.results.forEach(r => { if (r.day) data.days[r.day] = 1; });
    if (data.day) { const d = kunSana(data.day); for (let i = 0; i < data.streak; i++, d.setDate(d.getDate() - 1)) data.days[dayKey(d)] = 1; }
  }
  return data.days;
}
function olov(katta) {
  const i = el("i", "olov" + (katta ? " katta" : ""));
  i.innerHTML = '<svg viewBox="0 0 64 80"><path fill="#f07a2b" d="M34 2C38 20 60 28 60 52C60 68 48 78 32 78S4 68 4 52C4 40 10 32 17 24C18 32 22 36 26 36C24 22 28 12 34 2Z"/><path fill="#ffc38a" d="M33 36C36 47 47 52 47 62C47 71 40 76 32 76S17 71 17 62C17 54 24 50 26 44C28 49 30 51 32 51C31 46 31 41 33 36Z"/><circle cx="32" cy="66" r="6" fill="#fff3e6"/></svg>';
  return i;
}
function seriyaKarta() {
  const x = btn("", "yumshoq shaftoli qator", seriyaPage);
  x.append(olov(), el("div", "", el("b", "", streakNow() + " kunlik seriya"), el("span", "", faolKunlar()[today()] ? "Bugun bajarildi ✅" : "Bugungi testni yeching")), el("em", "", "↗"));
  return x;
}
// Bugungi test: tarixda 5 savollik kun sinovi, variant yo'q fanlarda navbatdagi mavzu
function bugungiTest() {
  if (VARIANTS.filter(fanniki).flatMap(v => v.yopiq || []).length >= 5) return dailyFive();
  const m = nextTopic();
  if (m) return m.testlar && m.testlar.length ? topicTest(m) : openTopic(m, home);
  toast("Bu fanda testlar tayyorlanmoqda");
}
function seriyaPage(oy) {
  const hozir = new Date(), ko = oy instanceof Date ? oy : new Date(hozir.getFullYear(), hozir.getMonth(), 1);
  const kunlar = faolKunlar(), n = streakNow(), keyingi = NISHON.find(x => x > n) || n + 100;
  const birinchi = Math.min(...Object.keys(kunlar).map(k => +kunSana(k)), +new Date().setHours(0, 0, 0, 0));
  const y = ko.getFullYear(), m = ko.getMonth(), soni_ = new Date(y, m + 1, 0).getDate(), bosh = (ko.getDay() + 6) % 7;
  let faol = 0;
  const kataklar = [...["Du", "Se", "Ch", "Pa", "Ju", "Sh", "Ya"].map(h => el("span", "hafta", h)), ...Array.from({ length: bosh }, () => el("span"))];
  for (let d = 1; d <= soni_; d++) {
    const sana_ = new Date(y, m, d), k = dayKey(sana_), bor = kunlar[k];
    if (bor) faol++;
    const otgan = sana_ < new Date().setHours(0, 0, 0, 0);
    kataklar.push(el("span", "kun" + (bor ? " faol" : otgan && sana_ >= birinchi ? " qoldi" : "") + (k === today() ? " bugun" : ""), String(d)));
  }
  const oldinga = btn("›", "dumaloq", () => seriyaPage(new Date(y, m + 1, 1)));
  oldinga.disabled = y === hozir.getFullYear() && m === hozir.getMonth();
  const ulashish = () => link_("https://t.me/share/url?url=" + encodeURIComponent(BOT) + "&text=" + encodeURIComponent("🔥 Mening seriyam " + n + " kun! Siz ham sinab ko'ring."));
  page(0, el("div", "sarlavha", btn("←", "dumaloq", home), el("h1", "", "Seriyangiz"), btn("↥", "dumaloq", ulashish)),
    el("div", "yumshoq shaftoli",
      el("div", "seriya", olov(true), el("div", "", el("strong", "", String(n)), el("b", "", "kunlik seriya"), el("span", "", "Eng yaxshisi: " + data.longest + " kun"))),
      el("div", "maqsad", el("b", "", keyingi + " kunlik nishon"), el("em", "", n + "/" + keyingi), bar(n / keyingi * 100)),
      NISHON.some(x => x <= data.longest) ? el("div", "nishonlar", "Olingan nishonlar: " + NISHON.filter(x => x <= data.longest).map(x => "🏅" + x).join("  ")) : null),
    card(el("div", "sarlavha", el("div", "", el("h2", "", OYLAR[m] + " " + y), muted(faol + " faol kun")),
      el("div", "row", btn("‹", "dumaloq", () => seriyaPage(new Date(y, m - 1, 1))), oldinga)), el("div", "taqvim", ...kataklar)),
    btn("🔥 " + (kunlar[today()] ? "Yana test yechish" : "Bugungi testni yechish"), "qora", bugungiTest));
}
const marta = n => n ? String(n).replace(/\B(?=(\d{3})+$)/g, " ") + " marta yechilgan" : "Hali yechilmagan";
function testKarta(i, nom, izoh, n, fn) {
  const x = btn("", "yumshoq tkarta " + ["shaftoli", "siyoh", "moviy"][i % 3], fn);
  x.append(el("div", "", el("b", "", nom), el("span", "", izoh), el("strong", "", marta(n))), el("em", "", "↗"));
  return x;
}
// Server faqat soni beradi; test ilovadagi mavzu, variant yoki darslik mockiga bog'lanadi
function testTop(r) {
  if (r.nom.endsWith(" (test)")) {
    const nom = r.nom.slice(0, -7), b = BOOKS.filter(fanniki).find(b => kitobNomi(b) === r.kitob && b.mavzular.some(m => m.nom === nom));
    const m = b && b.mavzular.find(m => m.nom === nom);
    return m && m.testlar && { nom, izoh: m.testlar.length + " ta savol · " + m.testlar.length + " daqiqa" + (r.kitob ? " · " + r.kitob : ""), fn: () => topicTest(m) };
  }
  const v = VARIANTS.filter(fanniki).find(v => v.nom === r.nom);
  if (v) return { nom: v.nom, izoh: variantIzoh(v), fn: () => variant(v) };
  const b = shelf().find(b => b.sinf + "-sinf " + b.nom + " (mock)" === r.nom);
  return b && { nom: r.nom, izoh: "30 tagacha savol", fn: () => mock(b) };
}
const variantIzoh = v => ((v.yopiq || []).length + (v.ochiq || []).length) + " ta savol · " + (v.daqiqa || 90) + " daqiqa";
const mashhurKesh = {};
async function mashhurOl(f) {
  if (!mashhurKesh[f]) { const r = await api("popular", { fan: f }); if (!r.list) return []; mashhurKesh[f] = r.list; }
  return mashhurKesh[f];
}
function mashhurList(box, soniMax) {
  const f = fan;
  mashhurOl(f).then(list => {
    if (f !== fan) return;
    const top = list.map(r => { const t = testTop(r); return t && { ...t, n: r.n }; }).filter(Boolean);
    // Hali natija kam bo'lsa, variantlar bilan to'ldiriladi
    VARIANTS.filter(fanniki).forEach(v => { if (top.length < 3 && !top.some(t => t.nom === v.nom)) top.push({ nom: v.nom, izoh: variantIzoh(v), n: 0, fn: () => variant(v) }); });
    shelf().slice().reverse().forEach(b => { if (top.length < 3 && b.mavzular.some(m => (m.testlar || []).length)) top.push({ nom: b.sinf + "-sinf " + b.nom + " (mock)", izoh: "30 ta savol · 30 daqiqa", n: 0, fn: () => mock(b) }); });
    box.replaceChildren(...(top.length ? top.slice(0, soniMax).map((t, i) => testKarta(i, t.nom, t.izoh, t.n, t.fn)) : [muted("Hozircha yechilgan test yo'q.")]));
  });
  return box;
}
function mashhurPage() { page(2, el("div", "sarlavha", btn("←", "dumaloq", home), el("h1", "", "Mashhur testlar"), el("span")), mashhurList(el("div"), 20)); }
const mashhurBlok = () => el("div", "mashhur", el("div", "sarlavha", el("h2", "", "🔥 Mashhur testlar"), btn("Barchasi", "matn", mashhurPage)), mashhurList(el("div"), 3));
