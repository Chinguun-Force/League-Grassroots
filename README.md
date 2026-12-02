# Grassroots League — league.grassroots.mn

Тэмцээний оноо, статистикийг бүртгэх тусдаа систем. Grassroots-ийн үндсэн системтэй API-аар холбогдоно.

```
grassroots.mn  ──(сургууль, анги, хүүхэд)──▶  League   ◀── статистикч оноо бүртгэнэ
grassroots.mn  ◀──(хүүхэд бүрийн статистик, real-time)──  League /api/v1
```

- **Хоёр эрх:** **Админ** статистикчийн эрх үүсгэж, тэмцээн, тоглолт үүсгээд статистикч оноодог. **Статистикч** зөвхөн өөрт оноогдсон тоглолтын оноог бүртгэнэ.
- **Grassroots → League:** сургууль, анги (= баг, U7B … U18G), хүүхдүүдийг Grassroots API-аас татна. API ирэх хүртэл админ багийг гараар нэмж болно.
- **League → Grassroots:** Grassroots статистикийг League-ээс GET хийж авна, League Grassroots-ийн өгөгдлийн сан руу бичихгүй. Real-time-д SSE stream ашиглана. Дэлгэрэнгүй: [`docs/API.md`](docs/API.md).

## Дэлгэцүүд

| Хаана | Хэн | Юу |
|---|---|---|
| `/login` | бүгд | Имэйл + нууц үг |
| `/admin/tournaments` | админ | Тэмцээн үүсгэх → тоглолт нэмэх (ангилал, хоёр баг, цаг, талбай, үе), статистикч оноох |
| `/admin/statisticians` | админ | Статистикч нэмэх (түр нууц үг), нууц үг солих, түр хаах |
| `/admin/grassroots` | админ | Grassroots-оос татах, багийг гараар нэмэх |
| `/admin/api` | админ | Grassroots-д өгөх API-ийн товч заавар |
| `/` | статистикч | Оноогдсон тоглолтууд |
| `/games/[id]` | статистикч | Бүрэлдэхүүн → шууд бүртгэл (цаг, талбай/сэлгээ, солилт, 13 үйлдэл, завсарлага, 5 алдаа) → дууссан → засвар |

Интернэт тасарсан ч бүртгэл үргэлжилнэ: товч бүр эхлээд төхөөрөмж дээр хадгалагдаж, сүлжээ ирэхэд илгээгдэнэ. Нэг тоглолтыг нэг л төхөөрөмж бүртгэнэ.

## Бүтэц

```
src/app/(статистикч)        page.tsx, games/[id], login
src/app/admin/              админ хуудсууд + actions.ts (server actions)
src/app/api/v1/             Grassroots-д зориулсан API (games, players, changes, stream)
src/lib/stats/box.ts        Үйл явдлаас оноо/минут/алдаа тооцох цэвэр функц (+ тест)
src/lib/league/boxscore.ts  API-ийн box score
src/lib/grassroots/sync.ts  Grassroots-оос сургууль/анги/хүүхэд татах
src/lib/offline/queue.ts    Офлайн дараалал (IndexedDB)
supabase/migrations/        Хүснэгт, RLS, функцууд
supabase/seed.sql           Демо өгөгдөл
docs/API.md                 Grassroots-ийн хөгжүүлэгчдэд өгөх заавар
```

Өгөгдөл нь зөвхөн нэмэгддэг үйл явдлын бүртгэл (`game_events`). Буцаах үйлдэл `void`, засвар `adj` (шалтгаан заавал) гэж шинээр нэмэгдэнэ. Давтан илгээхэд давхардахгүй.

## Ажиллуулах

```bash
npm install
cp .env.example .env.local   # утгуудыг бөглөнө
npm run dev                  # http://localhost:3000
npm test
```

`.env.local`:

| Түлхүүр | Хаанаас |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase → Project Settings → API Keys |
| `SUPABASE_SECRET_KEY` | Мөн тэнд → Secret key. **Зөвхөн сервер дээр**, хэзээ ч олон нийтэд гаргахгүй |
| `LEAGUE_API_KEY` | Урт санамсаргүй тэмдэгт мөр. Grassroots-ийн хөгжүүлэгчдэд өгнө |
| `GRASSROOTS_API_URL`, `GRASSROOTS_API_KEY` | Grassroots API ирэхэд |

### Анхны админ

1. Supabase → Authentication → Users → **Add user** (имэйл, нууц үг, Auto Confirm).
2. SQL Editor: `update profiles set role = 'admin' where email = 'таны@имэйл';`
3. `/login` → `/admin`. Үүнээс хойш статистикчдыг админ хэсгээс нэмнэ.

### Vercel

Environment Variables-д дээрх бүх түлхүүрийг нэмнэ. Domains → `league.grassroots.mn`. grassroots.mn-ийн DNS-д `league` CNAME → `cname.vercel-dns.com` бичлэгийг гүйцэтгэгч компани нэмнэ.
