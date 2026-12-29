# Alohida fan boti uchun public/app fayllarini moslaydi: python3 bots/bot.py <fan>
import os, re, shutil, sys
FAN = sys.argv[1]
C = {
 "huquq": dict(nom="Usmonov Huquq", fan="Huquq", kanal="HUQUQCHI_USMONOV", bot="Huquq_Mockbot", data="huquq.js", sert="USMONOV HUQUQ",
    quote='["Huquq — ezgulik va adolat san’ati.", "Ulpian"]'),
 "onatili": dict(nom="Usmonov Ona tili", fan="Ona tili va adabiyot", kanal="TARIXCHI_USMONOV", bot="Onatili_mockbot", data="onatili.js", sert="USMONOV ONA TILI",
    quote='["Til — millatning ko’zgusidir.", "Xalq hikmati"]'),
 "tanqidiy": dict(nom="Usmonov Tanqidiy fikrlash", fan="Tanqidiy fikrlash", kanal="tanqidiy_test", bot="Tanqidiy_fikrlashbot", data="tanqidiy.js", sert="USMONOV TANQIDIY FIKRLASH",
    quote='["Men faqat hech narsa bilmasligimni bilaman.", "Sokrat"]'),
}[FAN]
root = os.getcwd()
os.chdir("public/app")

def sub(p, a, b, n=1):
    s = open(p, encoding="utf-8").read()
    assert a in s, (p, a)
    open(p, "w", encoding="utf-8").write(s.replace(a, b) if n == 0 else s.replace(a, b, n))

def cut(p, a, b, new):
    s = open(p, encoding="utf-8").read()
    i = s.index(a); j = s.index(b, i)
    open(p, "w", encoding="utf-8").write(s[:i] + new + s[j:])

for f in ["tarix6.js", "tarix7_11.js", "variant1.js", "savollar.js", "huquq.js", "tanqidiy.js"]:
    if f != C["data"] and os.path.exists(f): os.remove(f)
if FAN == "onatili":
    open("onatili.js", "w").write("// Ona tili savollari (shakli huquq.js dagidek)\nwindow.ONATILI = [];\n")
for d in ["img/muqova"] + (["img/tf", "img/tf2", "img/kitob"] if FAN != "tanqidiy" else []):
    shutil.rmtree(d, ignore_errors=True)
for x in os.listdir("pdf"):
    if not (x.startswith(FAN) or (FAN == "tanqidiy" and x == "umumiy-mock")):
        shutil.rmtree("pdf/" + x) if os.path.isdir("pdf/" + x) else os.remove("pdf/" + x)

h = "index.html"
s = open(h, encoding="utf-8").read()
s, k = re.subn(r"<script>\n// Cloudflare'ga ko'chish.*?</script>\n", "", s, flags=re.S); assert k == 1
s = re.sub(r'<script src="(tarix6|tarix7_11|variant1|savollar|huquq|tanqidiy)\.js[^"]*"></script>\n', "", s)
s = s.replace('<script src="sozlama.js"></script>', f'<script src="sozlama.js"></script>\n<script src="{C["data"]}"></script>')
a = s.index("// Kitoblar: savollar.js da KITOBLAR"); end = "window.TANQIDIY || []);\n"; b = s.index(end, a) + len(end)
s = s[:a] + "const BOOKS = window.%s || [];\n" % FAN.upper() + s[b:]
s = s.replace('"Tarix testlari"', 'ILOVA_NOMI')
open(h, "w", encoding="utf-8").write(s)
open("sozlama.js", "w").write(f'// Ilova nomi va fani\nconst ILOVA_NOMI = "{C["nom"]}";\nwindow.YAGONA_FAN = "{FAN}";\nwindow.TEKSHIR_URL = location.origin + "/tekshir";\n')

# Faqat bitta fan
sub(h, '["onatili", "✍️", "Ona tili va adabiyot"]];\nlet fan = "tarix";', '["onatili", "✍️", "Ona tili va adabiyot"]].filter(f => f[0] === window.YAGONA_FAN);\nlet fan = window.YAGONA_FAN;')
sub(h, '.fan || "tarix"', '.fan || YAGONA_FAN', 0)
sub("extra.js", 'let subject = "tarix";', 'let subject = window.YAGONA_FAN;')
cut(h, 'const fanChips = redraw =>', 'function subjects() {', 'const fanChips = () => null;\n')
cut(h, '  const others = [el("h2", "", "Boshqa fanlar")', '  if (fan === "tanqidiy") {', '  const others = [];\n')
sub(h, 'el("h2", "", "Yo\'nalishni tanlang"), tiles, ', '')
sub(h, 'item("📚 Fanlarim", mine().map(f => f[2]).join(", "), subjects),', 'null,')
sub(h, 'el("span", "", "Tarixchi Usmonov")', f'el("span", "", "{C["fan"]}")')
sub(h, '"Tarixchi Usmonov · Muallif: " + AUTHOR', f'"{C["nom"]} · Muallif: " + AUTHOR')
sub(h, 'CHANNEL = "https://t.me/TARIXCHI_USMONOV"', f'CHANNEL = "https://t.me/{C["kanal"]}"')
sub(h, '"@TARIXCHI_USMONOV"', f'"@{C["kanal"]}"')
sub(h, 'https://t.me/Usmonov_Sertifikatbot', f'https://t.me/{C["bot"]}')
sub(h, '"Yilnomachi", "Solnomachi", "Arxivchi", "Tangashunos", "Manbashunos", "Arxeolog", "Sharqshunos", "Tarixchi", "Tarixshunos", "Muarrix", "Donishmand", "Alloma", "Buyuk muarrix", "Allomalar izdoshi"',
    '"Izchil", "Mohir", "Teran", "Sinchkov", "Tahlilchi", "Ziyrak", "Bilag\'on", "Ustamon", "Mutaxassis", "Ekspert", "Donishmand", "Alloma", "Buyuk alloma", "Allomalar izdoshi"')
sub("extra.js", '["Tarix — hayot muallimi.", "Sitseron"]', C["quote"])
sub("extra.js", '"TARIXCHI USMONOV"', f'"{C["sert"]}"')
# Ona tilida viktorina bazasi yo'q
if FAN == "onatili":
    sub(h, 'isAdmin() ? item("📢 Kanalga avtopost"', 'false ? item("📢 Kanalga avtopost"')

if FAN != "tanqidiy":
    shutil.copytree(root + "/bots/muqova", "img/muqova", ignore=lambda d, names: [n for n in names if not n.startswith(FAN)])
    shutil.copy(root + "/bots/bolimlar.js", "bolimlar.js")
    sub(h, '<script src="sozlama.js"></script>', '<script src="sozlama.js"></script>\n<script src="bolimlar.js"></script>')
    sub(h, 'function books() {', 'function books() {\n  return bolimJavon();')
    sub(h, 'function certificate() {', 'function certificate() {\n  return milliy();')
    sub(h, 'fan !== "tanqidiy" ? cert : null,', '...bolimItems(),')
    sub(h, 'const ask = fan === "tanqidiy" ?', 'const ask = true ?')
    sub(h, 'item("Attestatsiya", "Tez orada")', 'item("Attestatsiya", "Testlar va materiallar", attest)')
