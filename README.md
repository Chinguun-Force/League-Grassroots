# Grassroots League — league.grassroots.mn

Тэмцээний оноо, статистикийг бүртгэх систем. Grassroots-ийн үндсэн системтэй холбох ажил хийгдээгүй байна: холболтыг (Grassroots-ийн DB-д шууд, эсвэл Grassroots-ийн API-аар) хөгжүүлэгч шийднэ.

- **Дөрвөн эрх:** **Супер админ** бүх хэрэглэгчийн эрхийг үүсгэнэ. **Модератор** тэмцээн зарлаж, тоглолт үүсгэн статистикч ононо. **Бүртгэлийн ажилтан** тойрог, сургууль, баг, тамирчдыг бүртгэнэ. **Статистикч** зөвхөн өөрт оноогдсон тоглолтын оноог бүртгэнэ.
- **Grassroots-оос авах өгөгдөл:** тойрог (сургуулиудтайгаа), анги (= баг, U7B … U18G), хүүхэд. Одоогоор `src/lib/grassroots/sync.ts` нь `GRASSROOTS_API_URL`-аас татдаг; жинхэнэ API байхгүй үед `/api/mock/grassroots/*` туршилтын өгөгдөл өгнө.
- **Хадгалах өгөгдөл, ERD:** [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md).

## Дэлгэцүүд

| Хаана | Хэн | Юу |
|---|---|---|
| `/login` | бүгд | Имэйл + нууц үг |
| `/moderator/tournaments` | модератор | Тэмцээн үүсгэх (тойрог сонгоход бүх сургууль орно) → тоглолт нэмэх, статистикч оноох |
| `/admin/activity` | супер админ | Хяналт: хэн хэзээ орсон, юу өөрчилсөн, ямар алдаа гарсан (180 хоног хадгална) |
| `/admin/users` | супер админ | Хэрэглэгч нэмэх (эрх сонгоно), эрх солих, нууц үг солих, түр хаах |
| `/registry` | бүртгэлийн ажилтан | Баг бүртгэх (тойрог, сургууль автоматаар), хайх; `/registry/teams/[id]` — хүүхэд нэмэх, засах, хасах |
| `/` | статистикч | Оноогдсон тоглолтууд |
| `/games/[id]` | статистикч | Бүрэлдэхүүн → шууд бүртгэл (цаг, сэлгээ, 13 үйлдэл, завсарлага, 5 алдаа) → дууссан → засвар |

Интернэт тасарсан ч бүртгэл үргэлжилнэ: товч бүр эхлээд төхөөрөмж дээр хадгалагдаж, сүлжээ ирэхэд илгээгдэнэ. Нэг тоглолтыг нэг л төхөөрөмж бүртгэнэ.

## Бүтэц

```
src/app/                    статистикчийн хуудсууд: page.tsx, games/[id], login
src/app/admin/              супер админ: хэрэглэгчид
src/app/moderator/          модератор: тэмцээн, тоглолт
src/app/registry/           бүртгэлийн ажилтан: тойрог, сургууль, баг, хүүхэд
src/lib/roles.ts            эрхүүд, эрх бүрийн нүүр хуудас
src/app/api/mock/           Grassroots API-ийн туршилтын хувилбар
src/lib/stats/box.ts        Үйл явдлаас оноо/минут/алдаа тооцох цэвэр функц (+ тест)
src/lib/data/               Статистикчийн апп-ын өгөгдлийн давхарга (DataSource)
src/lib/grassroots/sync.ts  Grassroots-оос тойрог/сургууль/анги/хүүхэд татах
src/lib/offline/queue.ts    Офлайн дараалал (IndexedDB)
supabase/migrations/        Хүснэгт, RLS, функцууд
docs/DATA_MODEL.md          Өгөгдлийн бүтэц, ERD
```

Онооны өгөгдөл нь зөвхөн нэмэгддэг үйл явдлын бүртгэл (`game_events`). Буцаах үйлдэл `void`, засвар `adj` (шалтгаан заавал) гэж шинээр нэмэгдэнэ. Давтан илгээхэд давхардахгүй.

## Ажиллуулах

```bash
npm install
cp .env.example .env.local   # утгуудыг бөглөнө
npm run dev                  # http://localhost:3000
npm test
```

| Түлхүүр | Хаанаас |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys |
| `SUPABASE_SECRET_KEY` | Мөн тэнд → Secret key. **Зөвхөн сервер дээр** |
| `GRASSROOTS_API_URL`, `GRASSROOTS_API_KEY` | Grassroots API (туршилтад `http://localhost:3000/api/mock/grassroots`) |

### Анхны супер админ

1. Supabase → Authentication → Users → **Add user** (имэйл, нууц үг, Auto Confirm).
2. SQL Editor: `update profiles set role = 'super_admin' where email = 'таны@имэйл';`
3. `/login` → `/admin`. Үүнээс хойш бусад бүх эрхийг супер админы хэсгээс нэмнэ.

## Dev өгөгдлийн сан
Laptop дээр local Supabase асааж, зохиомол өгөгдөл дээр туршина: [docs/DEV.md](docs/DEV.md) (`npm run db:start`).
