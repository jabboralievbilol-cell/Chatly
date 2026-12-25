# Chatly

Xabarlar, guruhlar va qo‘ng‘iroqlar uchun messenger. Foydalanuvchilar bir-birini username bo‘yicha topadi va jonli yozishadi.

**Texnologiyalar:** React 19 · Vite · Tailwind CSS v4 · React Router · Supabase (Auth, Postgres, Realtime, Storage) · WebRTC · Lucide React

## 1. Supabase’ni sozlash (bir marta)

1. **Kalitlar.** Loyiha papkasida `.env.local` fayli bo‘lsin (namuna — `.env.example`):
   ```
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
   ```
   Faqat **publishable** kalitni yozing. `secret` / `service_role` kalitni frontendga hech qachon qo‘ymang.
2. **Baza.** Supabase Dashboard → **SQL Editor** → New query → [`supabase/schema.sql`](supabase/schema.sql) faylini to‘liq joylashtiring → **Run**. Skript jadvallar, xavfsizlik qoidalari (RLS), jonli yangilanish va fayllar uchun yopiq `chatly-files` bucket’ini yaratadi. Uni qayta ishga tushirish xavfsiz.
3. **Email tasdiqlash o‘chiq bo‘lsin.** Authentication → Sign In / Providers → Email → **Confirm email**.

SQL ishga tushirilmaguncha ilova kirgandan keyin «Baza hali sozlanmagan» ekranini ko‘rsatadi.

## 2. Ishga tushirish

```bash
npm install
npm run dev
```

Terminalda chiqqan manzilni oching (odatda `http://localhost:5173`). `.env.local` o‘zgarsa, serverni qayta ishga tushiring.

Suhbatni o‘zingiz sinash uchun ikkita hisob kerak: birini oddiy oynada, ikkinchisini inkognito oynada oching.

## 3. Internetga joylashtirish

```bash
npm run build     # dist/ papkasiga
npm run preview   # tayyor build’ni ko‘rish
```

- Hosting (Vercel, Netlify va h.k.) sozlamalaridagi Environment Variables bo‘limiga `VITE_SUPABASE_URL` va `VITE_SUPABASE_PUBLISHABLE_KEY` ni qo‘shing.
- **Qo‘ng‘iroqlar uchun https shart.** Brauzer mikrofon va kamerani faqat `https://` yoki `localhost` da beradi. Shu sababli telefondan `http://192.168…` orqali kirilganda chat ishlaydi, qo‘ng‘iroq esa yo‘q.
- **TURN server.** Ko‘p tarmoqlarda qo‘ng‘iroq to‘g‘ridan-to‘g‘ri ulanadi. Ba’zilarida (masalan, ayrim mobil operatorlar va korxona tarmoqlarida) buning iloji yo‘q va «Ulanib bo‘lmadi» chiqadi. Unda istalgan TURN xizmatidan ma’lumot olib, `VITE_TURN_URL`, `VITE_TURN_USERNAME`, `VITE_TURN_CREDENTIAL` ni to‘ldiring. Bu qiymatlar brauzerga chiqadi, shuning uchun muddati yoki hajmi cheklangan kalit ishlating.

## Imkoniyatlar

| Bo‘lim | Nimalar bor |
|---|---|
| **Kirish / Ro‘yxatdan o‘tish** | Email va parol (email tasdiqlashsiz), «Meni eslab qol», username bandligini tekshirish |
| **Chatlar** | Jonli xabarlar, online holat, «yozmoqda…», yuborildi/o‘qildi belgilari, javob berish, tahrirlash, o‘chirish, reaksiyalar, rasm va fayllar (20 MB gacha), qidiruv, qadash, ovozsiz qilish, qoralamalar. Yuborilmagan xabarni qayta yuborish mumkin |
| **Kontaktlar** | Odamlarni username yoki ism bo‘yicha topish, kontaktga qo‘shish, umumiy guruhlar |
| **Guruhlar** | Nom, rasm, tavsif → a’zolar. Tahrirlash, a’zo chiqarish va guruhni o‘chirish faqat egasida; egasi chiqib ketsa, egalik boshqa a’zoga o‘tadi |
| **Qo‘ng‘iroqlar** | Ikki kishi o‘rtasida audio va video qo‘ng‘iroq (WebRTC), qo‘ng‘iroq o‘rtasida kamerani yoqish, tarix |
| **Sozlamalar** | Mavzu, ranglar, chat foni, shrift, bildirishnomalar, parolni almashtirish, hisobni o‘chirish |
| **Chatly Premium** | Hammada bepul yoqilgan: nishon, qo‘shimcha ranglar, chat fonlari va profil muqovalari |

## Bilib qo‘yish kerak

- **O‘chirish.** Xabarni o‘chirish uni chatdagi hamma uchun o‘chiradi. «Tarixni tozalash» esa faqat sizda tozalaydi.
- **Maxfiylik.** Xabarlar uchidan-uchigacha shifrlanmagan: ilovada ularni faqat chat a’zolari ko‘radi, lekin Supabase loyihasi egasi bazada o‘qiy oladi. Qo‘ng‘iroq ovozi va videosi serverda saqlanmaydi.
- **Bildirishnomalar** Chatly ochiq turgan paytda keladi (boshqa oyna ortida bo‘lsa ham). Brauzer butunlay yopiq bo‘lsa, xabar va qo‘ng‘iroq haqida bildirishnoma kelmaydi.
- **Guruh qo‘ng‘iroqlari** va parolni email orqali tiklash yo‘q.
- Barcha jadval va funksiyalar `chatly_` bilan boshlanadi, Supabase loyihangizdagi boshqa jadvallarga tegilmaydi.

## Loyiha tuzilmasi

```
src/
├── main.jsx, App.jsx     # Kirish nuqtasi va marshrutlar (HashRouter)
├── store/
│   ├── auth.jsx          # Hisob: kirish, ro‘yxatdan o‘tish, profil, parol
│   ├── chat.jsx          # Chatlar, xabarlar, kontaktlar, guruhlar (Supabase + Realtime)
│   ├── call.jsx          # Audio/video qo‘ng‘iroq (WebRTC)
│   ├── model.js          # Baza qatorlarini ilova obyektlariga aylantirish
│   ├── settings.jsx      # Mavzu, rang, bildirishnoma sozlamalari
│   └── storage.js        # localStorage yordamchilari (sozlamalar, qoralamalar)
├── components/           # ui, layout, chat, people, modals, call
├── pages/                # Chats, Contacts, Groups, Calls, Profile, Settings, auth/
└── lib/                  # supabase.js, files.js (Storage), rasmlar, vaqt, ovozlar, emojilar
supabase/schema.sql       # Jadvallar, RLS, funksiyalar, Realtime va Storage qoidalari
```

Kirish sahifasidagi portret — [Unsplash](https://unsplash.com/license) fotosurati (manba: `public/people/SOURCES.txt`).
