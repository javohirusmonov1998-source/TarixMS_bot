// AI ustoz: savolga darslik bazasidan mos ma'lumot topib, serverdagi AI'ga yuboradi
const USTOZ_FANLAR = ["tarix", "huquq", "tanqidiy", "onatili"];
const ustozChat = {};
let ustozBand = false;

const ozaklar = t => (String(t).toLowerCase().replace(/[‘’ʻʼ'`]/g, "").match(/[\p{L}\p{N}]{3,}/gu) || []).map(w => w.slice(0, 5));
function ustozBaza(fanId) {
  return BOOKS.filter(b => (b.fan || "tarix") === fanId).flatMap(b => b.mavzular.flatMap(m => {
    const manba = (b.sinf ? b.sinf + "-sinf " : "") + b.nom + ", " + m.nom;
    return (m.savollar || []).map(([q, a]) => [manba, q, a])
      .concat((m.testlar || []).map(([q, v, j]) => [manba, q, v[j]]));
  }));
}
// Savolga eng yaqin yozuvlar: kam uchraydigan so'z mos kelsa, og'irligi katta
function ustozTop(fanId, savol) {
  const baza = ustozBaza(fanId), matnlar = baza.map(x => new Set(ozaklar(x[1] + " " + x[2])));
  const soz = [...new Set(ozaklar(savol))];
  const ogirlik = soz.map(w => Math.log(1 + baza.length / (1 + matnlar.filter(s => s.has(w)).length)));
  return matnlar.map((s, i) => [soz.reduce((n, w, k) => n + (s.has(w) ? ogirlik[k] : 0), 0), i])
    .filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, 60).map(x => baza[x[1]]).filter((x, i, all) => all.findIndex(y => y[1] === x[1] && y[2] === x[2]) === i).slice(0, 12);
}
const ustozMatn = list => list.map(([manba, q, a]) => manba + ": " + q + " — " + a).join("\n").slice(0, 4000);

function aiKarta() {
  const x = btn("", "daily second", () => ustozPage());
  x.append(el("i", "", "🤖"), el("div", "", el("b", "", "AI ustoz"), el("span", "", "Savol bering, tushuntirib beradi")), el("em", "", "›"));
  return x;
}

function ustozPage(fanId = fan) {
  if (!USTOZ_FANLAR.includes(fanId)) fanId = "tarix";
  if (!ruxsat(fanId)) return fanYopiq(fanId);
  const chat = ustozChat[fanId] || (ustozChat[fanId] = []);
  const nom = FANLAR.find(f => f[0] === fanId)[2];
  const oqim = el("div", "");
  const maydon = input("Savolingizni yozing...", "", "textarea");
  const chiz = () => {
    oqim.replaceChildren(...chat.map(x => {
      const c = card(el("b", "", x.r === "u" ? "🙋 Siz" : "🤖 Ustoz"), el("div", "", x.t));
      c.lastChild.style.whiteSpace = "pre-wrap";
      return c;
    }), ...(ustozBand ? [card(muted("Ustoz o'ylayapti..."))] : []));
  };
  const yubor = async (savol, korinadi, top) => {
    savol = savol.trim();
    if (!savol || ustozBand) return;
    const oldin = chat.slice(-6);
    // Qisqa davom savollari uchun oldingi savol ham qidiruvga qo'shiladi
    const avval = [...chat].reverse().find(x => x.r === "u");
    const baza = ustozMatn(top || ustozTop(fanId, savol + " " + (avval ? avval.t : "") + " " + (oldin.length ? oldin[oldin.length - 1].t : "")));
    const yozuv = { r: "u", t: korinadi || savol };
    chat.push(yozuv); ustozBand = true; maydon.value = ""; chiz(); window.scrollTo(0, document.body.scrollHeight);
    const r = await api("ustoz", { fan: fanId, savol, oldin, baza });
    ustozBand = false;
    if (r.javob) chat.push({ r: "a", t: r.javob });
    else { chat.splice(chat.indexOf(yozuv), 1); toast(r.xato || "Javob kelmadi"); }
    if (oqim.isConnected) { if (!r.javob) maydon.value = korinadi ? "" : savol; chiz(); }
    else if (r.javob) toast("🤖 Ustoz javob berdi");
  };
  const savolBer = () => {
    const baza = ustozBaza(fanId), at = Math.floor(Math.random() * baza.length);
    yubor("Menga quyidagi ma'lumotlar asosida bitta savol ber. Javobini aytma, javobimni kut.", "Menga savol ber", baza.slice(at, at + 3));
  };
  chiz();
  page(0, back(home), el("h1", "", "🤖 AI ustoz · " + nom),
    muted("Kuniga 10 ta savol. AI adashishi mumkin, muhim ma'lumotni darslikdan tekshiring. Shaxsiy ma'lumot yozmang."),
    oqim, maydon, btn("Yuborish", "main wide", () => yubor(maydon.value)), btn("❓ Menga savol ber", "opt wide", savolBer),
    btn("🗑 Suhbatni tozalash", "opt wide", () => { if (!ustozBand) { chat.length = 0; chiz(); } }));
}
