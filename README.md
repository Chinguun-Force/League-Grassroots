# Grassroots League — league.grassroots.mn

Тэмцээний оноо, статистикийг бүртгэх систем. Grassroots-ийн үндсэн системтэй холбох ажил хийгдээгүй байна: холболтыг (Grassroots-ийн DB-д шууд, эсвэл Grassroots-ийн API-аар) хөгжүүлэгч шийднэ.

> **Өгөгдлийн сан холбогдоогүй.** Өмнө нь ашиглаж байсан Supabase-ийн код, migration-ууд [`archive/supabase/`](archive/supabase/README.md)-д байна. Апп одоогоор build хийгдэж нээгддэг ч өгөгдөл уншиж, нэвтэрч чадахгүй (`DbNotConnected`). Холболтыг `src/lib/db/` болон `src/lib/data/index.ts`-д хийнэ.

- **Хоёр эрх:** **Модератор** (тэмцээн зохион байгуулагч) статистикчийн эрх үүсгэж, тэмцээн, тоглолт үүсгээд статистикч оноодог. **Статистикч** зөвхөн өөрт оноогдсон тоглолтын оноог бүртгэнэ.
- **Grassroots-оос авах өгөгдөл:** тойрог (сургуулиудтайгаа), анги (= баг, U7B … U18G), хүүхэд. Одоогоор `src/lib/grassroots/sync.ts` нь `GRASSROOTS_API_URL`-аас татдаг; жинхэнэ API байхгүй үед `/api/mock/grassroots/*` туршилтын өгөгдөл өгнө.
- **Хадгалах өгөгдөл, ERD:** [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md).

## Дэлгэцүүд

| Хаана | Хэн | Юу |
|---|---|---|
| `/login` | бүгд | Имэйл + нууц үг |
| `/moderator/tournaments` | модератор | Тэмцээн үүсгэх (тойрог сонгоход бүх сургууль орно) → тоглолт нэмэх, статистикч оноох |
| `/moderator/statisticians` | модератор | Статистикч нэмэх (түр нууц үг), нууц үг солих, түр хаах |
| `/moderator/grassroots` | модератор | Grassroots-оос татах, багийг гараар нэмэх |
| `/` | статистикч | Оноогдсон тоглолтууд |
| `/games/[id]` | статистикч | Бүрэлдэхүүн → шууд бүртгэл (цаг, сэлгээ, 13 үйлдэл, завсарлага, 5 алдаа) → дууссан → засвар |

Интернэт тасарсан ч бүртгэл үргэлжилнэ: товч бүр эхлээд төхөөрөмж дээр хадгалагдаж, сүлжээ ирэхэд илгээгдэнэ. Нэг тоглолтыг нэг л төхөөрөмж бүртгэнэ.

## Бүтэц

```
src/app/                    статистикчийн хуудсууд: page.tsx, games/[id], login
src/app/moderator/          модераторын хуудсууд + actions.ts (server actions)
src/app/api/mock/           Grassroots API-ийн туршилтын хувилбар
src/lib/stats/box.ts        Үйл явдлаас оноо/минут/алдаа тооцох цэвэр функц (+ тест)
src/lib/db/                 DB client-ууд (server, browser, admin) — холбох цэг
src/lib/data/               Статистикчийн апп-ын өгөгдлийн давхарга (DataSource)
src/lib/grassroots/sync.ts  Grassroots-оос тойрог/сургууль/анги/хүүхэд татах
src/lib/offline/queue.ts    Офлайн дараалал (IndexedDB)
archive/supabase/           Архивласан Supabase хувилбар (migration, client, middleware)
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
| `GRASSROOTS_API_URL`, `GRASSROOTS_API_KEY` | Grassroots API (туршилтад `http://localhost:3000/api/mock/grassroots`) |
| DB-ийн түлхүүрүүд | Холболт хийхдээ нэмнэ (Supabase-ийн хувилбар: `archive/supabase/README.md`) |

## Холболт хийхэд

1. `src/lib/db/server.ts`, `client.ts`, `admin.ts`-д жинхэнэ client буцаана. Дуудлагууд supabase-js-ийн хэлбэрээр (`from().select().eq()`, `auth.getUser()`, `rpc()`) бичигдсэн; өөр DB бол эдгээр дуудлагыг солино.
2. `src/lib/data/index.ts`-д `NotConnectedSource`-ийн оронд `DataSource`-ийн хэрэгжүүлэлт өгнө (жишээ: `archive/supabase/src/lib/data/supabase-source.ts`).
3. `src/middleware.ts`-д нэвтрэлт, эрхээр чиглүүлэлтийг буцааж нэмнэ (жишээ: `archive/supabase/src/middleware.ts`).
4. Хүснэгтүүдийг [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md)-ийн дагуу үүсгэнэ, эсвэл Grassroots-ийн хүснэгттэй тааруулна.
