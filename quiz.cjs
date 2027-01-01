// Har fan bazasidan Telegram viktorinasiga sig'adigan savollarni 200 tadan bo'lib yozadi
const fs = require("fs");
global.window = {};
for (const f of ["tarix6.js", "tarix7_11.js", "huquq.js", "tanqidiy.js"]) eval(fs.readFileSync(f, "utf8"));
const tarix = window.TARIX6.map(m => ["6-sinf Qadimgi dunyo tarixi", m]);
for (const [sinf, kitoblar] of Object.entries(window.TARIX))
  for (const b of kitoblar) for (const m of b.mavzular) tarix.push([sinf + "-sinf " + b.nom, m]);
const huquq = window.HUQUQ.flatMap(b => b.mavzular.map(m => [b.sinf + "-sinf " + b.nom, m]));
const tanqidiy = window.TANQIDIY.flatMap(b => b.mavzular.map(m => [b.nom, m]));
for (const [fan, mavzular] of Object.entries({ tarix, huquq, tanqidiy })) {
  const all = [], bor = new Set();
  for (const [manba, m] of mavzular) for (const t of m.testlar || []) {
    const [q, v, j] = t, izoh = t[4] || t[3] || "", kalit = q + v.join("|");
    // Rasmli (diagramma) savol viktorinada rasmsiz tushunarsiz
    if (/\.(png|jpe?g|webp|svg)$/i.test(t[3] || "") || q.length > 230 || v.length < 2 || v.some(x => !x || x.length > 100) || new Set(v).size !== v.length || !(j >= 0 && j < v.length) || bor.has(kalit)) continue;
    bor.add(kalit); all.push([manba, q, v, j, String(izoh).slice(0, 200)]);
  }
  const dir = "public/app/quiz/" + fan;
  fs.mkdirSync(dir, { recursive: true });
  for (let i = 0; i < all.length; i += 200) fs.writeFileSync(dir + "/" + i / 200 + ".json", JSON.stringify(all.slice(i, i + 200)));
  fs.writeFileSync(dir + "/soni.json", String(all.length));
  const q = require("./qollanma.cjs")(fan, mavzular, JSON.parse(fs.readFileSync(fan === "huquq" ? "venn_huquq.json" : "venn.json", "utf8")));
  for (let i = 0; i < q.length; i += 50) fs.writeFileSync(dir + "/q" + i / 50 + ".json", JSON.stringify(q.slice(i, i + 50)));
  fs.writeFileSync(dir + "/qsoni.json", String(q.length));
  console.log("quiz " + fan + ": " + all.length + ", qollanma: " + q.length);
}
