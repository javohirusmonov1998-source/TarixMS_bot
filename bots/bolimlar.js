// Fan bo'limlari: darsliklar, mavzulashgan testlar, milliy sertifikat, attestatsiya, qo'llanmalar
function bolimItems() {
  return [["📗", "Darsliklar", "Sinflar bo'yicha kitoblar", darsliklar],
    ["🎯", "Mavzulashgan testlar", "Sinf va mavzu bo'yicha", mavzulashgan],
    ["🎓", "Milliy sertifikat testlari", "Mock va variantlar", certificate],
    ["📋", "Attestatsiya testlari", "Ustoz-o'qituvchilar uchun", attest],
    ["📘", "Qo'llanmalar", "Qo'shimcha materiallar", () => folder("Qo'llanmalar", fan + "-qollanma", home)]
  ].map(([icon, nom, izoh, fn]) => item(icon + " " + nom, izoh, fn));
}
function bolimJavon() { page(1, el("h1", "", "Javon"), ...bolimItems()); }
function darsliklar() {
  const jild = g => {
    const x = el("div", "jild"), t = btn("", "", () => folder(g + "-sinf darsligi", fan + "-darslik-" + g, darsliklar)), i = el("img");
    i.src = "img/muqova/" + fan + "-" + g + ".jpg?v=1"; i.alt = g + "-sinf darsligi"; t.append(i);
    x.append(t, el("span", "", g + "-sinf"));
    return x;
  };
  page(1, btn("← Orqaga", "", home), el("h1", "", "📗 Darsliklar"), el("div", "javon3", ...grades().map(jild)),
    BOOKS.some(b => b.mavzular.some(m => (m.savollar || []).length)) ? item("🃏 Darslik kartochkalari", "Bilaman · Takrorlayman", qa) : null);
}
function mavzulashgan() {
  page(1, btn("← Orqaga", "", home), el("h1", "", "🎯 Mavzulashgan testlar"), ...grades().map(g => {
    const n = BOOKS.filter(b => b.sinf === g).flatMap(b => b.mavzular).reduce((t, m) => t + (m.testlar || []).length, 0);
    return item("📗 " + g + "-sinf", n ? n + " test" : "Ochish", () => mavzuSinf(g));
  }));
}
function mavzuSinf(g) {
  const dir = fan + "-test-" + g;
  page(1, btn("← Orqaga", "", mavzulashgan), el("h1", "", g + "-sinf testlari"),
    ...BOOKS.filter(b => b.sinf === g).flatMap(b => topicList(b, () => mavzuSinf(g))),
    linkList(dir), el("h2", "", "PDF fayllar"), pdfList(dir),
    isAdmin() ? btn("➕ PDF joylash", "main", () => link_(REPO + "/upload/main/pdf/" + dir)) : null);
}
function milliy() {
  page(1, btn("← Orqaga", "", home), el("h1", "", "🎓 Milliy sertifikat testlari"),
    btn("📝 Kod bilan mock test", "main wide", mocks), fan === "onatili" ? btn("✍️ Esse tekshirish", "opt wide", essay) : null,
    item("📝 Umumiy Mock testlar", "Ochish", () => folder("Umumiy Mock testlar", fan + "-umumiy-mock", milliy)),
    item("🎯 Mavzulashgan Mock testlar", "Ochish", () => folder("Mavzulashgan Mock testlar", fan + "-mavzu-mock", milliy)));
}
function attest() {
  const dir = fan + "-attestatsiya";
  page(1, btn("← Orqaga", "", home), el("h1", "", "📋 Attestatsiya testlari"), btn("📝 Kod bilan mock test", "main wide", mocks),
    linkList(dir), el("h2", "", "PDF fayllar"), pdfList(dir),
    isAdmin() ? btn("➕ PDF joylash", "main", () => link_(REPO + "/upload/main/pdf/" + dir)) : null);
}
