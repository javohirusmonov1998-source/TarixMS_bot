// Kanal uchun boy topshiriqlar (Eyler-Venn, moslashtirish, xronologiya). Hammasi darslik savollaridan.
const HARF = "abcdefgh", esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// Takrorlanadigan tasodif: har yig'ishda bir xil postlar chiqadi
const rng = seed => () => (seed = (seed * 48271) % 2147483647) / 2147483647;
const arala = (a, r) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// To'g'ri javob va 3 ta boshqacha variant
function variantlar(togri, yasa, r) {
  const bor = new Set([togri]);
  for (let i = 0; i < 200 && bor.size < 4; i++) bor.add(yasa());
  const v = arala([...bor], r);
  return { matn: v.map((x, i) => "ABCD"[i] + ") " + x).join("\n"), javob: "ABCD"[v.indexOf(togri)] };
}
const post = (sarlavha, topshiriq, v, izoh, manba) =>
  `${sarlavha}\n\n${topshiriq}\n\n${v.matn}\n\n👇 Javob (bosib oching):\n<tg-spoiler>✅ ${v.javob}\n${izoh}</tg-spoiler>\n\n📖 ${esc(manba)}`;

function venn(t, seed) {
  const r = rng(seed), hammasi = arala([...t.x.map(s => [s, 0]), ...t.y.map(s => [s, 1]), ...t.umumiy.map(s => [s, 2])], r);
  const yoz = g => ["I", "II", "III"].map((n, i) => n + "-" + g[i].join(", ")).join("; ");
  const asl = [0, 1, 2].map(k => hammasi.map((x, i) => [x[1], HARF[i]]).filter(x => x[0] === k).map(x => x[1]));
  const v = variantlar(yoz(asl), () => {
    const g = asl.map(a => a.slice()), a = Math.floor(r() * 3), b = (a + 1 + Math.floor(r() * 2)) % 3;
    const i = Math.floor(r() * g[a].length), j = Math.floor(r() * g[b].length);
    [g[a][i], g[b][j]] = [g[b][j], g[a][i]];
    return yoz(g.map(x => x.sort()));
  }, r);
  const izoh = [[t.i, t.x], [t.ii, t.y], ["Umumiy", t.umumiy]].map(([n, l]) => "▪️ " + esc(n) + ": " + l.map(esc).join("; ")).join("\n");
  return post(`⭕️ <b>EYLER-VENN | ${esc(t.i)} va ${esc(t.ii)}</b>`,
    `Ma'lumotlarni Eyler-Venn diagrammasiga joylashtiring.\n\n⭕️ I – <b>${esc(t.i)}</b>\n⭕️ II – <b>${esc(t.ii)}</b>\n🔘 III – ikkalasiga umumiy\n\n` +
    hammasi.map((x, i) => HARF[i] + ") " + esc(x[0])).join("\n"), v, izoh, t.manba);
}

const yaroqli = ([q, a]) => q && a && q.length >= 30 && q.length <= 140 &&
  !/^\s*(ikkinchi|keyingi|shu|bunday|ular|uning|unda|agar)/i.test(q) && !/ariza(ni|si)/i.test(q) && String(a).length <= 60 && /\?$/.test(q.trim()) &&
  !/(quyidagi|mazkur|ushbu|\bbu\b|\bu\b|to[‘'ʻ’]g[‘'ʻ’]ri|noto|qaysi javob|rasm|jadval)/i.test(q);
const past = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "");

function moslash(manba, savollar, seed) {
  const r = rng(seed), out = [], tanlangan = [];
  for (const [q, a] of arala(savollar.filter(yaroqli), r)) {
    const p = past(a);
    if (p.length < 2 || tanlangan.some(([q2, a2]) => past(a2).includes(p) || p.includes(past(a2)) || past(q).includes(past(a2)) || past(q2).includes(p))) continue;
    tanlangan.push([q, a]);
    if (tanlangan.length < 4) continue;
    const joy = arala([0, 1, 2, 3], r); // joy[i] - i-harfdagi javob qaysi savolniki
    const yoz = p2 => p2.map((h, i) => i + 1 + "-" + h).join(", ");
    const togri = [0, 1, 2, 3].map(i => HARF[joy.indexOf(i)]);
    const v = variantlar(yoz(togri), () => yoz(arala(togri, r)), r);
    out.push(post("🧩 <b>MOSLASHTIRING</b>",
      tanlangan.map((x, i) => i + 1 + ". " + esc(x[0])).join("\n") + "\n\n" + joy.map((k, i) => HARF[i] + ") " + esc(tanlangan[k][1])).join("\n"),
      v, tanlangan.map((x, i) => i + 1 + " – " + esc(x[1])).join("\n"), manba));
    tanlangan.length = 0;
    if (out.length === 2) break;
  }
  return out;
}

function xronologiya(manba, savollar, seed) {
  const r = rng(seed), out = [], yillar = new Map();
  for (const [q, a] of savollar.filter(yaroqli)) {
    const m = String(a).match(/^(\d{3,4})-yil(?!lar)/);
    if (m && /qachon|qaysi yil/i.test(q) && !/\d{3}/.test(q) && !yillar.has(+m[1])) yillar.set(+m[1], [q, a, +m[1]]);
  }
  const hovuz = arala([...yillar.values()], r);
  for (let i = 0; i + 4 <= hovuz.length && out.length < 6; i += 4) {
    const t = hovuz.slice(i, i + 4), tartib = t.map((x, k) => k).sort((x, y) => t[x][2] - t[y][2]);
    const yoz = l => l.map(k => HARF[k]).join(" → ");
    const v = variantlar(yoz(tartib), () => yoz(arala(tartib, r)), r);
    out.push(post("⏳ <b>XRONOLOGIYA</b>",
      "Savollarning javobi boʻlgan voqealarni eng qadimgisidan boshlab tartiblang.\n\n" + t.map((x, k) => HARF[k] + ") " + esc(x[0])).join("\n"),
      v, tartib.map(k => HARF[k] + ") " + esc(t[k][1])).join("\n"), manba));
  }
  return out;
}

// Huquqiy vaziyat (kazus): darslik testidagi holat, javob izohi bilan
function kazus(manba, testlar, seed) {
  const r = rng(seed), out = [];
  for (const [q, v, j, , izoh] of testlar) {
    if (!izoh || q.length < 70 || !/^Vaziyat|[.!]\s+\S.*\?$/.test(q.trim()) || v.length !== 4) continue;
    if ([...v, izoh].some(x => /\b[A-D]( va |\)|-variant)/.test(x))) continue;
    const a = arala(v, r);
    out.push(post("⚖️ <b>HUQUQIY VAZIYAT</b>", esc(q.replace(/^Vaziyat:\s*/, "")),
      { matn: a.map((x, i) => "ABCD"[i] + ") " + esc(x)).join("\n"), javob: "ABCD"[a.indexOf(v[j])] }, "💡 " + esc(izoh), manba));
  }
  return out;
}

// mavzular: [manba, mavzu][]
module.exports = function qollanmalar(fan, mavzular, vennlar) {
  const juft = (m) => m.savollar || (m.testlar || []).map(t => [t[0], t[1][t[2]]]);
  const mos = [], xro = [], kitob = new Map();
  mavzular.forEach(([manba, m], i) => {
    mos.push(...moslash(manba + ", " + String(m.nom || ""), juft(m), 1000 + i));
    kitob.set(manba, (kitob.get(manba) || []).concat(juft(m)));
  });
  if (fan !== "tanqidiy") [...kitob].forEach(([manba, s], i) => xro.push(...xronologiya(manba, s, 5000 + i)));
  const r = rng(77), ev = (fan === "tanqidiy" ? [] : vennlar).map((t, i) => venn(t, 300 + i));
  const a = arala(mos, r), b = arala(xro, r), out = [];
  // Huquqda har to'rttadan biri Eyler-Venn (takrorlanib turadi), yana biri vaziyat
  if (fan === "huquq") {
    const kz = arala(mavzular.flatMap(([manba, m], i) => kazus(manba + ", " + String(m.nom || ""), m.testlar || [], 9000 + i)), r);
    for (let i = 0; i < kz.length; i++) {
      out.push(ev[i % ev.length], kz[i]);
      if (a[i]) out.push(a[i]);
      out.push(b.length && i % 2 ? b[(i >> 1) % b.length] : kz[(i + (kz.length >> 1)) % kz.length]);
    }
    return out.filter(x => x.length <= 3500);
  }
  // Navbat: Eyler-Venn, moslashtirish, xronologiya, moslashtirish ...
  for (let i = 0, j = 0, k = 0; i < a.length;) {
    if (j < ev.length) out.push(ev[j++]);
    out.push(a[i++]);
    if (k < b.length) out.push(b[k++]);
    if (i < a.length) out.push(a[i++]);
  }
  return out.filter(x => x.length <= 3500);
};
