# Umumiy bot: faqat tarix va tanqidiy fikrlash. Obuna/narx bo'limida faqat tarix.
import os, shutil
os.chdir("public/app")

def sub(p, a, b):
    s = open(p, encoding="utf-8").read()
    assert a in s, (p, a)
    open(p, "w", encoding="utf-8").write(s.replace(a, b, 1))

h = "index.html"
sub(h, ' ["huquq", "⚖️", "Huquq"],', '')
sub(h, ', ["onatili", "✍️", "Ona tili va adabiyot"]];', '];')
sub(h, 'const PULLIK = FANLAR;', 'const PULLIK = FANLAR.filter(f => f[0] === "tarix");\nif (!data.set.subjects.includes("tarix")) data.set.subjects.push("tarix");')
sub(h, '<script src="huquq.js"></script>\n', '')
sub("ustoz.js", '["tarix", "huquq", "tanqidiy", "onatili"]', '["tarix", "tanqidiy"]')
sub("extra.js", "8-sinf huquq", "8-sinf tarix")

os.remove("huquq.js")
for x in os.listdir("pdf"):
    if x.startswith(("huquq", "onatili")):
        shutil.rmtree("pdf/" + x) if os.path.isdir("pdf/" + x) else os.remove("pdf/" + x)
