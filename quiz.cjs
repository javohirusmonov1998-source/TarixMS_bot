// Tarix bazasidan Telegram viktorinasiga sig'adigan savollarni 200 tadan bo'lib yozadi
const fs = require("fs");
global.window = {};
for (const f of ["tarix6.js", "tarix7_11.js"]) eval(fs.readFileSync(f, "utf8"));
const mavzular = [...window.TARIX6.map(m => ["6-sinf Qadimgi dunyo tarixi", m])];
for (const [sinf, kitoblar] of Object.entries(window.TARIX))
  for (const b of kitoblar) for (const m of b.mavzular) mavzular.push([sinf + "-sinf " + b.nom, m]);
const all = [], bor = new Set();
for (const [manba, m] of mavzular) for (const [q, v, j, izoh] of m.testlar || []) {
  if (q.length > 230 || v.length < 2 || v.some(x => !x || x.length > 100) || new Set(v).size !== v.length || !(j >= 0 && j < v.length) || bor.has(q)) continue;
  bor.add(q); all.push([manba, q, v, j, (izoh || "").slice(0, 200)]);
}
const dir = "public/app/quiz";
fs.mkdirSync(dir, { recursive: true });
for (let i = 0; i < all.length; i += 200) fs.writeFileSync(dir + "/" + i / 200 + ".json", JSON.stringify(all.slice(i, i + 200)));
fs.writeFileSync(dir + "/soni.json", String(all.length));
console.log("quiz: " + all.length);
