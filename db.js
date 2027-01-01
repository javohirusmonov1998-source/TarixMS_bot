// Ma'lumotlar ombori (Cloudflare Durable Object + SQLite) va xabar navbati
import { DurableObject } from "cloudflare:workers";

const DAY = 864e5, TRIAL = 3 * DAY;
// Taklif mukofoti: har REF_NEED ta faol do'st uchun 1 ta fan REF_DAYS kunga
const REF_NEED = 7, REF_DAYS = 30;
// Toshkent vaqti (UTC+5)
const local = (t = Date.now()) => new Date(t + 5 * 36e5);
export const daraja = ball => ball >= 70 ? "A+" : ball >= 65 ? "A" : ball >= 60 ? "B+" : ball >= 55 ? "B" : ball >= 50 ? "C+" : ball >= 46 ? "C" : "";
// Yozma javob: katta harf, probel va tinish belgilarisiz
export const toza = t => String(t ?? "").toUpperCase().replace(/[^\p{L}\p{N}]/gu, "").replace(/[ʻʼ]/g, "");

const dayNo = (t = Date.now()) => Math.floor((t + 5 * 36e5) / DAY);
// Reja holati: bugundan oldingi kunlar bo'yicha qancha mavzu bo'lishi kerak edi
export function rejaHolati(json) {
  if (!json) return null;
  const p = JSON.parse(json), days = Math.max(0, dayNo() - p.start);
  const expected = p.base + Math.floor(days * (p.type === "kun" ? p.per : p.per / 30));
  return { ...p, expected, behind: Math.max(0, expected - p.done) };
}

export class Db extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    [`users(id INTEGER PRIMARY KEY, name TEXT, username TEXT, fam TEXT DEFAULT '', ism TEXT DEFAULT '', ota TEXT DEFAULT '', ref INTEGER, tested INTEGER DEFAULT 0, seen INTEGER, reminded INTEGER DEFAULT 0, remind TEXT DEFAULT '', started INTEGER DEFAULT 0)`,
      `mocks(code TEXT PRIMARY KEY, title TEXT, fan TEXT, k TEXT, minutes INTEGER, open INTEGER, pdf TEXT, created INTEGER)`,
      `attempts(code TEXT, uid INTEGER, started INTEGER, ts INTEGER, answers TEXT, wrong TEXT, correct INTEGER, total INTEGER, ball REAL, PRIMARY KEY(code, uid))`,
      `essays(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, topic TEXT, body TEXT, total REAL, comment TEXT, by TEXT, ts INTEGER)`,
      `queue(id INTEGER PRIMARY KEY AUTOINCREMENT, method TEXT, body TEXT)`,
      `rewards(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, fan TEXT, until INTEGER)`,
      `results(id INTEGER PRIMARY KEY AUTOINCREMENT, uid INTEGER, fan TEXT, kitob TEXT, nom TEXT, ok INTEGER, total INTEGER, ts INTEGER)`,
      `links(id INTEGER PRIMARY KEY AUTOINCREMENT, dir TEXT, title TEXT, url TEXT)`,
      `settings(k TEXT PRIMARY KEY, v TEXT)`,
      `drafts(id INTEGER PRIMARY KEY AUTOINCREMENT, chat INTEGER, msg INTEGER)`
    ].forEach(t => this.sql.exec("CREATE TABLE IF NOT EXISTS " + t));
    const have = this.all("PRAGMA table_info(users)").map(c => c.name);
    ["region TEXT DEFAULT ''", "district TEXT DEFAULT ''", "status TEXT DEFAULT ''", "goal TEXT DEFAULT ''", "plan TEXT DEFAULT ''", "done INTEGER DEFAULT 0", "since INTEGER", "access TEXT DEFAULT ''", "fans TEXT DEFAULT ''", "active INTEGER DEFAULT 0"]
      .filter(c => !have.includes(c.split(" ")[0])).forEach(c => this.sql.exec("ALTER TABLE users ADD COLUMN " + c));
    if (!this.all("PRAGMA table_info(rewards)").some(c => c.name === "src")) this.sql.exec("ALTER TABLE rewards ADD COLUMN src TEXT DEFAULT ''");
    // Oldin test ishlagan do'stlar ham faol hisoblanadi
    if (!have.includes("active")) this.sql.exec("UPDATE users SET active=1 WHERE tested=1");
  }
  all(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  one(q, ...a) { return this.all(q, ...a)[0] || null; }

  // ---------- Foydalanuvchi ----------
  seen(u, { ref, started } = {}) {
    const old = this.one("SELECT id FROM users WHERE id=?", u.id);
    const name = [u.first_name, u.last_name].filter(Boolean).join(" ");
    if (!old) this.sql.exec("INSERT INTO users(id,name,username,ref,seen) VALUES(?,?,?,?,?)", u.id, name, u.username || "", ref && ref !== u.id ? ref : null, Date.now());
    else this.sql.exec("UPDATE users SET name=?, username=?, seen=? WHERE id=?", name, u.username || "", Date.now(), u.id);
    if (started) this.sql.exec("UPDATE users SET started=1 WHERE id=?", u.id);
    // Bepul 3 kun birinchi kirishdan boshlanadi (eski foydalanuvchilarda ham keyingi kirishidan)
    this.sql.exec("UPDATE users SET since=? WHERE id=? AND since IS NULL", Date.now(), u.id);
  }
  // Admin hammaga birdaniga ochgan muddat (tugash vaqti) yoki 0
  hammaga() { const t = Number(this.get("hammaga") || 0); return t > Date.now() ? t : 0; }
  setHammaga(kun) { this.put("hammaga", kun ? Date.now() + kun * DAY : 0); return this.hammaga(); }
  // Kirish holati: "" ochiq, "blok" bloklangan, "tugadi" bepul 3 kun tugagan
  lock(id) {
    const u = this.one("SELECT since,access,fans FROM users WHERE id=?", id);
    if (u.access === "blocked") return "blok";
    if (this.hammaga()) return "";
    return u.access !== "open" && !u.fans && !this.rewards(id).length && Date.now() - u.since > TRIAL ? "tugadi" : "";
  }
  // Hozir amalda turgan muddatli fanlar (to'lov yoki taklif mukofoti)
  rewards(id) { return this.all("SELECT fan, MAX(until) until, MAX(src) src FROM rewards WHERE uid=? AND until>? GROUP BY fan", id, Date.now()); }
  refInfo(id) {
    const r = this.one("SELECT COUNT(*) n, COALESCE(SUM(active),0) a FROM users WHERE ref=?", id);
    const used = this.one("SELECT COUNT(*) n FROM rewards WHERE uid=? AND src=''", id).n;
    return { invited: r.n, activeRefs: r.a, need: REF_NEED, days: REF_DAYS, available: Math.max(0, Math.floor(r.a / REF_NEED) - used), rewards: this.rewards(id) };
  }
  claim(id, fan) {
    if (!this.refInfo(id).available) return false;
    this.grant(id, fan, "");
    return true;
  }
  // 30 kunga ochadi; shu fan hali amalda bo'lsa, muddat ustiga qo'shiladi
  grant(id, fan, src) {
    const from = this.rewards(id).find(r => r.fan === fan)?.until || Date.now();
    this.sql.exec("INSERT INTO rewards(uid,fan,until,src) VALUES(?,?,?,?)", id, fan, from + REF_DAYS * DAY, src);
  }
  // Muddatli ochishni yopadi (yozuv qoladi: ishlatilgan mukofot qaytib kelmaydi)
  revoke(id, fan) { this.sql.exec("UPDATE rewards SET until=0 WHERE uid=? AND fan=?", id, fan); }
  activate(id) { this.sql.exec("UPDATE users SET active=1 WHERE id=?", id); }
  // Ochiq fanlar: null - hammasi. Admin fan tanlagan bo'lsa, bepul muddatda ham faqat o'shalar
  fansOf(id) {
    const u = this.one("SELECT since,access,fans FROM users WHERE id=?", id);
    if (u.access === "open" || this.hammaga()) return null;
    // Admin ochgan fanlar ham, taklif mukofoti ham qo'shiladi; bepul muddatda (admin tanlamagan bo'lsa) hammasi
    const timed = this.rewards(id);
    if (!u.fans && !timed.some(r => r.src === "admin") && Date.now() - u.since <= TRIAL) return null;
    const ochiq = new Set([...u.fans.split(",").filter(Boolean), ...timed.map(r => r.fan)]);
    // Umumiy botda tanqidiy fikrlash tarix obunasiga qo'shib beriladi
    if (!this.env.FAN && ochiq.has("tarix")) ochiq.add("tanqidiy");
    return [...ochiq];
  }
  setFans(id, fans) { this.sql.exec("UPDATE users SET fans=?, access=CASE WHEN access='open' THEN '' ELSE access END WHERE id=?", fans.join(","), id); }
  setAccess(id, access) { this.sql.exec("UPDATE users SET access=? WHERE id=?", access, id); }
  profile(id) {
    const p = this.one("SELECT fam,ism,ota,remind,region,district,status,goal,plan FROM users WHERE id=?", id);
    p.plan = rejaHolati(p.plan);
    return { ...p, ...this.refInfo(id) };
  }
  saveProfile(id, fam, ism, ota) { this.sql.exec("UPDATE users SET fam=?, ism=?, ota=? WHERE id=?", fam, ism, ota, id); }
  onboard(id, p) {
    this.sql.exec("UPDATE users SET fam=?, ism=?, region=?, district=?, status=?, goal=? WHERE id=?", p.fam, p.ism, p.region, p.district, p.status, p.goal, id);
  }
  setPlan(id, p) {
    if (!p) return this.sql.exec("UPDATE users SET plan='' WHERE id=?", id) && null;
    const done = this.one("SELECT done FROM users WHERE id=?", id).done;
    const plan = JSON.stringify({ ...p, start: dayNo(), base: done, done });
    this.sql.exec("UPDATE users SET plan=? WHERE id=?", plan, id);
  }
  progress(id, done) {
    this.sql.exec("UPDATE users SET done=MAX(done,?) WHERE id=?", done, id);
    const u = this.one("SELECT plan,done FROM users WHERE id=?", id);
    if (u.plan) this.sql.exec("UPDATE users SET plan=? WHERE id=?", JSON.stringify({ ...JSON.parse(u.plan), done: u.done }), id);
  }
  stats() {
    const by = col => this.all(`SELECT ${col} k, COUNT(*) n FROM users WHERE ${col}<>'' GROUP BY ${col} ORDER BY n DESC`);
    // Maqsad bir nechta bo'lishi mumkin ("A, B") — har biri alohida sanaladi
    const rows = this.all("SELECT goal FROM users WHERE goal<>''"), count = {};
    rows.forEach(r => r.goal.split(", ").forEach(g => count[g] = (count[g] || 0) + 1));
    const goal = Object.entries(count).map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n);
    return { total: this.one("SELECT COUNT(*) n FROM users").n, answered: rows.length, region: by("region"), status: by("status"), goal };
  }
  userList() {
    return this.all("SELECT id,name,username,fam,ism,region,district,status,goal,seen,since,access,fans FROM users ORDER BY seen DESC LIMIT 3000")
      .map(u => ({ ...u, bonus: this.rewards(u.id), left: u.since ? Math.max(0, Math.ceil((u.since + TRIAL - Date.now()) / DAY)) : 3 }));
  }
  // ---------- Narxlar (30 kunlik, so'mda). 0 — hali belgilanmagan ----------
  narx() {
    const p = { tarix: 59000, huquq: 0, tanqidiy: 99000, onatili: 0 };
    this.all("SELECT k,v FROM settings WHERE k LIKE 'narx:%'").forEach(r => p[r.k.slice(5)] = Number(r.v));
    return p;
  }
  // ---------- Kanalga avtopost ----------
  get(k) { const r = this.all("SELECT v FROM settings WHERE k=?", k)[0]; return r ? r.v : ""; }
  put(k, v) { this.sql.exec("INSERT OR REPLACE INTO settings(k,v) VALUES(?,?)", k, String(v)); }
  pk(fan, nom) { return (fan === "tarix" ? "post:" : "post:" + fan + ":") + nom; }
  post(fan) {
    const g = nom => this.get(this.pk(fan, nom));
    return { on: g("on") === "1", soatlar: (g("soatlar") || "9,14,20").split(",").map(Number), kanal: g("kanal"), xato: g("xato") };
  }
  setPost(fan, on, soatlar, kanal) {
    this.put(this.pk(fan, "on"), on ? 1 : 0); this.put(this.pk(fan, "soatlar"), soatlar.join(",")); this.put(this.pk(fan, "kanal"), kanal);
  }
  postTartib(fan) { const k = this.pk(fan, "soni"), n = Number(this.get(k) || 0) + 1; this.put(k, n); return n; }
  // Belgilangan soat bo'lsa navbat raqamini beradi (har soatga bir marta); taklif posti kuniga bir marta
  postNavbat(fan, kun, soat) {
    const p = this.post(fan), vaqt = kun + ":" + soat, k = nom => this.pk(fan, nom);
    if (!p.on || !p.soatlar.includes(soat) || this.get(k("kun")) === vaqt) return null;
    this.put(k("kun"), vaqt);
    const reklama = this.get(k("reklama")) !== kun;
    this.put(k("reklama"), kun);
    return { tartib: this.postTartib(fan), reklama, kanal: p.kanal };
  }
  postXato(fan, x) { this.put(this.pk(fan, "xato"), x); }
  setNarx(fan, sum) { this.sql.exec("INSERT OR REPLACE INTO settings(k,v) VALUES(?,?)", "narx:" + fan, String(sum)); }
  // ---------- Test natijalari va faollik statistikasi ----------
  addResult(uid, r) { this.sql.exec("INSERT INTO results(uid,fan,kitob,nom,ok,total,ts) VALUES(?,?,?,?,?,?,?)", uid, r.fan, r.kitob, r.nom, r.ok, r.total, Date.now()); }
  // days: 1 bugun, 7, 30; 0 - hamma vaqt. Kodli mock testlar ham qo'shiladi, admin hisoblanmaydi
  report(admin, days, uid) {
    const start = n => n ? dayNo() * DAY - 5 * 36e5 - (n - 1) * DAY : 0, from = start(days);
    const all = `WITH x AS (SELECT uid,fan,kitob,nom,ok,total,ts FROM results
      UNION ALL SELECT a.uid,m.fan,'',m.title || ' (kodli mock)',a.correct,a.total,a.ts FROM attempts a JOIN mocks m ON m.code=a.code WHERE a.ts IS NOT NULL),
      r AS (SELECT x.* FROM x JOIN users u ON u.id=x.uid WHERE lower(u.username)<>lower(?) AND x.ts>=?) `;
    const q = (sql, ...a) => this.all(all + sql, admin, from, ...a), sum = "COUNT(*) n, COUNT(DISTINCT uid) users, SUM(ok) ok, SUM(total) total";
    const fans = w => q(`SELECT fan, ${sum} FROM r ${w} GROUP BY fan ORDER BY n DESC`, ...(w ? [uid] : []));
    if (uid) return { fans: fans("WHERE uid=?"), list: q("SELECT fan,kitob,nom,ok,total,ts FROM r WHERE uid=? ORDER BY ts DESC LIMIT 200", uid) };
    const count = n => this.one("SELECT COUNT(*) n FROM users WHERE lower(username)<>lower(?) AND seen>=?", admin, start(n)).n;
    return {
      users: count(0), today: count(1), week: count(7), month: count(30), all: q(`SELECT ${sum} FROM r`)[0], fans: fans(""),
      books: q(`SELECT fan, kitob, ${sum} FROM r WHERE kitob<>'' GROUP BY fan, kitob ORDER BY n DESC`),
      people: q("SELECT r.uid id, u.fam, u.ism, u.name, u.username, COUNT(*) n, SUM(r.ok) ok, SUM(r.total) total, MAX(r.ts) last FROM r JOIN users u ON u.id=r.uid GROUP BY r.uid ORDER BY n DESC LIMIT 1000")
    };
  }
  // Eng ko'p yechilgan testlar (admin hisoblanmaydi); 10 daqiqa xotirada turadi
  popular(admin, fan) {
    this.pop = this.pop || {};
    const c = this.pop[fan];
    if (c && Date.now() - c.t < 6e5) return c.list;
    const list = this.all("SELECT r.kitob, r.nom, COUNT(*) n FROM results r JOIN users u ON u.id=r.uid WHERE r.fan=? AND lower(u.username)<>lower(?) AND r.nom NOT LIKE 'Kun sinovi%' GROUP BY r.kitob, r.nom ORDER BY n DESC LIMIT 40", fan, admin);
    this.pop[fan] = { t: Date.now(), list };
    return list;
  }
  setRemind(id, time) { this.sql.exec("UPDATE users SET remind=? WHERE id=?", time, id); }
  tested(id) { this.sql.exec("UPDATE users SET tested=1 WHERE id=?", id); }

  // ---------- Mock testlar ----------
  saveMock(m) {
    if (this.one("SELECT code FROM mocks WHERE code=?", m.code)) return false;
    this.sql.exec("INSERT INTO mocks VALUES(?,?,?,?,?,1,?,?)", m.code, m.title, m.fan, JSON.stringify(m.k), m.minutes, m.pdf, Date.now());
    return true;
  }
  toggleMock(code, open) {
    this.sql.exec("UPDATE mocks SET open=? WHERE code=?", open ? 1 : 0, code);
  }
  deleteMock(code) { this.sql.exec("DELETE FROM mocks WHERE code=?", code); this.sql.exec("DELETE FROM attempts WHERE code=?", code); }
  adminMocks() {
    return this.all("SELECT code,title,fan,minutes,open,(SELECT COUNT(*) FROM attempts a WHERE a.code=m.code AND ts IS NOT NULL) n FROM mocks m ORDER BY created DESC");
  }
  mockResults(code) {
    return this.all("SELECT u.fam,u.ism,u.name,u.username,a.correct,a.total,a.ball FROM attempts a JOIN users u ON u.id=a.uid WHERE a.code=? AND a.ts IS NOT NULL ORDER BY a.correct DESC, a.ts-a.started LIMIT 200", code)
      .map(r => ({ ...r, level: daraja(r.ball) }));
  }
  view(m, a) {
    const k = JSON.parse(m.k);
    const out = { code: m.code, title: m.title, fan: m.fan, minutes: m.minutes, open: !!m.open, pdf: m.pdf, closed: k.closed.length, match: k.match.length, open_n: k.written.length };
    if (a && a.ts) {
      const wrong = JSON.parse(a.wrong), answers = JSON.parse(a.answers);
      out.result = { correct: a.correct, total: a.total, ball: a.ball, level: daraja(a.ball), ts: a.ts,
        // To'g'ri javoblar faqat test yopilgach ko'rsatiladi
        wrong: wrong.map(i => ({ i, mine: answers[i] || "", right: m.open ? null : [...k.closed, ...k.match, ...k.written.map(x => x.join(" / "))][i] })) };
    } else if (a) out.left = Math.max(0, Math.round((a.started + m.minutes * 6e4 - Date.now()) / 1000));
    return out;
  }
  openMock(id, code, fans) {
    const m = this.one("SELECT * FROM mocks WHERE code=?", code);
    if (!m) return { xato: "Bunday kodli test topilmadi" };
    if (fans && !fans.includes(m.fan || "tarix")) return { xato: "Bu fan sizga ochilmagan. Admin bilan bog'laning." };
    let a = this.one("SELECT * FROM attempts WHERE code=? AND uid=?", code, id);
    if (!a || !a.ts) {
      if (!m.open) return { xato: "Bu test hozircha yopiq" };
      if (!a) {
        this.sql.exec("INSERT INTO attempts(code,uid,started) VALUES(?,?,?)", code, id, Date.now());
        a = this.one("SELECT * FROM attempts WHERE code=? AND uid=?", code, id);
      }
    }
    return this.view(m, a);
  }
  submit(id, code, answers) {
    const m = this.one("SELECT * FROM mocks WHERE code=?", code);
    const a = this.one("SELECT * FROM attempts WHERE code=? AND uid=?", code, id);
    if (!m || !a) return { xato: "Avval test kodini kiriting" };
    if (a.ts) return this.view(m, a);
    if (!m.open) return { xato: "Test yopilgan, javob qabul qilinmaydi" };
    const k = JSON.parse(m.k), keys = [...k.closed.map(x => [x]), ...k.match.map(x => [x]), ...k.written];
    // Vaqt tugaganidan 3 daqiqadan keyin kelgan javoblar hisoblanmaydi
    const late = Date.now() > a.started + (m.minutes + 3) * 6e4;
    const given = keys.map((_, i) => late ? "" : String(answers?.[i] ?? "").slice(0, 80));
    const wrong = keys.map((alts, i) => alts.some(x => toza(x) === toza(given[i])) ? -1 : i).filter(i => i >= 0);
    const correct = keys.length - wrong.length, ball = Math.round(correct / keys.length * 750) / 10;
    this.sql.exec("UPDATE attempts SET ts=?, answers=?, wrong=?, correct=?, total=?, ball=? WHERE code=? AND uid=?",
      Date.now(), JSON.stringify(given), JSON.stringify(wrong), correct, keys.length, ball, code, id);
    this.tested(id);
    if (given.filter(Boolean).length >= 10) this.activate(id);
    return this.view(m, this.one("SELECT * FROM attempts WHERE code=? AND uid=?", code, id));
  }
  history(id) {
    return this.all("SELECT m.code,m.title,a.correct,a.total,a.ball,a.ts FROM attempts a JOIN mocks m ON m.code=a.code WHERE a.uid=? AND a.ts IS NOT NULL ORDER BY a.ts DESC LIMIT 30", id)
      .map(r => ({ ...r, level: daraja(r.ball) }));
  }

  // ---------- Reyting ----------
  rating(id, period) {
    let rows;
    if (period === "taklif") {
      rows = this.all("SELECT u.id, u.fam, u.ism, u.name, COUNT(*) score, SUM(f.tested) extra FROM users f JOIN users u ON u.id=f.ref GROUP BY u.id ORDER BY score DESC, extra DESC");
    } else {
      const d = local();
      const start = period === "oy" ? Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) - 5 * 36e5
        : Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - (d.getUTCDay() + 6) % 7) - 5 * 36e5;
      rows = this.all("SELECT u.id, u.fam, u.ism, u.name, ROUND(SUM(a.ball),1) score, COUNT(*) extra FROM attempts a JOIN users u ON u.id=a.uid WHERE a.ts>=? GROUP BY u.id ORDER BY score DESC, extra DESC", start);
    }
    const list = rows.map((r, i) => ({ place: i + 1, name: (r.fam + " " + r.ism).trim() || r.name, score: r.score, extra: r.extra, me: r.id === id }));
    return { list: list.slice(0, 50), me: list.find(r => r.me) || null };
  }

  // ---------- Materiallarga qo'shilgan havolalar ----------
  links(dir) { return this.all("SELECT id,title,url FROM links WHERE dir=? ORDER BY id", dir); }
  linkCounts(prefix) { return this.all("SELECT dir, COUNT(*) n FROM links WHERE substr(dir,1,?)=? GROUP BY dir", prefix.length, prefix); }
  addLink(dir, title, url) { this.sql.exec("INSERT INTO links(dir,title,url) VALUES(?,?,?)", dir, title, url); }
  delLink(id) { this.sql.exec("DELETE FROM links WHERE id=?", id); }

  // ---------- Esse ----------
  // AI ustoz: kunlik savol limiti (Toshkent vaqti)
  ustozOl(id, limit) {
    const kun = local().toISOString().slice(0, 10), k = "ustoz:" + id, [d, n] = this.get(k).split("|");
    const soni = d === kun ? Number(n) : 0;
    if (soni >= limit) return false;
    this.put(k, kun + "|" + (soni + 1)); return true;
  }
  ustozQaytar(id) {
    const k = "ustoz:" + id, [d, n] = this.get(k).split("|");
    if (d) this.put(k, d + "|" + Math.max(0, Number(n) - 1));
  }
  essayCount(id) { return this.one("SELECT COUNT(*) n FROM essays WHERE uid=? AND ts>?", id, Date.now() - DAY).n; }
  addEssay(id, topic, body, total, comment, by) {
    this.sql.exec("INSERT INTO essays(uid,topic,body,total,comment,by,ts) VALUES(?,?,?,?,?,?,?)", id, topic, body, total, comment, by, Date.now());
    return this.one("SELECT last_insert_rowid() id").id;
  }
  adminId(username) { return this.one("SELECT id FROM users WHERE lower(username)=lower(?)", username)?.id || null; }
  dropEssay(eid) { this.sql.exec("DELETE FROM essays WHERE id=?", eid); }
  myEssays(id) { return this.all("SELECT id,topic,total,comment,by,ts FROM essays WHERE uid=? ORDER BY id DESC LIMIT 10", id); }
  pendingEssays() { return this.all("SELECT e.id,e.topic,e.body,u.fam,u.ism,u.name FROM essays e JOIN users u ON u.id=e.uid WHERE e.total IS NULL ORDER BY e.id LIMIT 20"); }
  gradeEssay(eid, total, comment) {
    this.sql.exec("UPDATE essays SET total=?, comment=?, by='ustoz' WHERE id=?", total, comment, eid);
    return this.one("SELECT uid,topic FROM essays WHERE id=?", eid);
  }

  // ---------- Postlar va eslatmalar ----------
  draft(chat, msg) {
    this.sql.exec("INSERT INTO drafts(chat,msg) VALUES(?,?)", chat, msg);
    return this.one("SELECT MAX(id) id FROM drafts").id;
  }
  async broadcast(draftId) {
    const d = this.one("SELECT * FROM drafts WHERE id=?", draftId);
    if (!d) return 0; // ikki marta bosilsa qayta yuborilmaydi
    this.sql.exec("DELETE FROM drafts WHERE id=?", draftId);
    const users = this.all("SELECT id FROM users WHERE access<>'blocked' AND started=1 AND id<>?", d.chat);
    const reply_markup = { inline_keyboard: [[{ text: "Ilovani ochish", web_app: { url: this.env.APP_URL } }]] };
    users.forEach(u => this.push("copyMessage", { chat_id: u.id, from_chat_id: d.chat, message_id: d.msg, reply_markup }));
    await this.wake();
    return users.length;
  }
  push(method, body) { this.sql.exec("INSERT INTO queue(method,body) VALUES(?,?)", method, JSON.stringify(body)); }
  async wake() { if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + 500); }
  // Har soatda chaqiriladi
  async reminders() {
    const hour = local().getUTCHours(), now = Date.now();
    const open = text => ({ text, reply_markup: { inline_keyboard: [[{ text: "Ilovani ochish", web_app: { url: this.env.APP_URL } }]] } });
    const daily = this.all("SELECT id FROM users WHERE access<>'blocked' AND started=1 AND remind=?", hour + ":00");
    daily.forEach(u => this.push("sendMessage", { chat_id: u.id, ...open("⏰ Bugungi mashq vaqti keldi. Kunlik 5 savol sizni kutmoqda!") }));
    if (hour === 20) {
      this.all("SELECT id, plan FROM users WHERE access<>'blocked' AND started=1 AND plan<>''").forEach(u => {
        const p = rejaHolati(u.plan);
        if (p.behind) this.push("sendMessage", { chat_id: u.id, ...open(`📅 Rejangizdan ${p.behind} ta mavzu orqadasiz.` + (p.note ? `\n\nRejangiz: ${p.note}` : "") + "\n\nBugun yetib oling!") });
      });
    }
    if (hour === 19) {
      // 2 kun kirmaganlarga, ko'pi bilan 3 kunda bir marta, 30 kundan keyin to'xtaydi
      const lazy = this.all("SELECT id, name FROM users WHERE access<>'blocked' AND started=1 AND seen<? AND seen>? AND reminded<?", now - 2 * DAY, now - 30 * DAY, now - 3 * DAY);
      lazy.forEach(u => {
        this.push("sendMessage", { chat_id: u.id, ...open("👋 " + u.name + ", sizni sog'indik! Ikki kundan beri mashq qilmadingiz. Seriyani tiklaymizmi?") });
        this.sql.exec("UPDATE users SET reminded=? WHERE id=?", now, u.id);
      });
    }
    await this.wake();
  }
  // Navbatdagi xabarlarni bo'lib-bo'lib yuboradi (Telegram va Cloudflare chegaralari)
  async alarm() {
    for (const r of this.all("SELECT * FROM queue ORDER BY id LIMIT 20")) {
      this.sql.exec("DELETE FROM queue WHERE id=?", r.id);
      try {
        const res = await (await fetch(`${this.env.TG_API || "https://api.telegram.org"}/bot${this.env.BOT_TOKEN}/${r.method}`, { method: "POST", headers: { "content-type": "application/json" }, body: r.body })).json();
        if (res.error_code === 403) this.sql.exec("UPDATE users SET started=0 WHERE id=?", JSON.parse(r.body).chat_id);
      } catch (e) {}
    }
    if (this.one("SELECT id FROM queue LIMIT 1")) await this.ctx.storage.setAlarm(Date.now() + 1500);
  }
}
