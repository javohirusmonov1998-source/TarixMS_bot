#!/bin/sh
# Ilova fayllarini Cloudflare uchun public/app ichiga yig'adi (server kodi kirmaydi)
set -e
rm -rf public && mkdir -p public/app
cp index.html savollar.js tarix6.js tarix7_11.js variant1.js huquq.js tanqidiy.js sozlama.js seriya.js ustoz.js extra.js public/app/
cp -r img pdf public/app/
# Alohida fan boti (BOT_FAN=huquq|onatili|tanqidiy) faqat o'z fanini oladi
if [ -n "$BOT_FAN" ]; then python3 bots/bot.py "$BOT_FAN"; else python3 bots/asosiy.py; fi
# Cloudflare bitta fayl uchun 25 MB dan kattasini qabul qilmaydi
find public -type f -size +25M -print -delete
# PDF ro'yxati (GitHub Pages'da buni Jekyll tuzar edi)
(cd public/app && python3 -c 'import os,json; print(json.dumps(sorted("/"+os.path.join(d,f) for d,_,fs in os.walk("pdf") for f in fs if f.lower().endswith(".pdf"))))' > pdf-royxat.json)
# Kanal viktorinasi uchun savollar
node quiz.cjs
# Umumiy botda huquq viktorinasi ham kerak emas
[ -n "$BOT_FAN" ] || rm -rf public/app/quiz/huquq
