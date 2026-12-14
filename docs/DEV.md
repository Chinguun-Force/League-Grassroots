# Dev өгөгдлийн сан (laptop дээрх local Supabase)

Өөрчлөлтөө production (league.grassroots.mn) өгөгдөлд хүргэхээс өмнө laptop дээрх тусдаа Supabase дээр туршина.
Энэ сан бүхэлдээ таны компьютер дээр ажилладаг. Жинхэнэ тамирчдын мэдээлэл үүнд ордоггүй, өгөгдөл нь `supabase/seed.sql` доторх зохиомол нэрс.

## Нэг удаагийн бэлтгэл (Windows)
1. **Docker Desktop** суулгаж асаана: https://www.docker.com/products/docker-desktop/ (WSL 2 горимоор).
2. Repo хавтсандаа терминал нээнэ: `cd C:\Users\batch_3g9ov1\OneDrive\Desktop\grassroots`.

## Асаах
```
npm run db:start
```
Анх удаа ажиллуулахад Docker image татах тул 5–10 минут болно. Дараа нь 30 секунд орчим. Дуусахад дараах мэдээлэл гарна:
`API URL`, `Publishable key` (эсвэл `anon key`), `Secret key` (эсвэл `service_role key`), `Studio URL`.

Repo-гийн үндсэн хавтсанд `.env.development.local` файл үүсгээд доорх утгуудыг бичнэ (git-д орохгүй):
```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<Publishable/anon key>
SUPABASE_SECRET_KEY=<Secret/service_role key>
GRASSROOTS_API_URL=
```
Дараа нь `npm run dev` ажиллуулаад http://localhost:3000 руу орно.
`npm run dev` ажиллаж байх үед `.env.development.local` нь `.env.local`-оос давуу эрхтэй, тиймээс апп dev сан руу холбогдоно.
Production руу буцаж холбогдох бол уг файлын нэрийг жишээ нь `.env.development.local.off` болгож өөрчилнө.

## Туршилтын нэвтрэх эрхүүд (бүгдийн нууц үг: `devpass123`)
| Имэйл | Эрх |
|---|---|
| admin@dev.local | Супер админ |
| moderator@dev.local | Модератор — «DEV · Туршилтын тэмцээн» → Дүн, байр эзлэлт · экспорт |
| registrar@dev.local | Бүртгэлийн ажилтан |
| stat@dev.local | Статистикч — 5 тоглолт оноогдсон |

## Dev өгөгдөлд юу байгаа вэ
- Туршилт А, Б гэсэн 2 сургууль. Ангилал бүрт (U11B, U13B, U15B, U18B, U15G) нэг баг, баг тус бүрд 10–12 тамирчин. U15G багийн хоёр тамирчинд өмсгөлийн дугаар байхгүй.
- U13B, U11B тоглолтууд дууссан: бүтэн бүртгэлтэй, байр эзлэлт болон экспортыг шалгахад зориулсан.
- U15B тоглолт явагдаж байгаа (2-р үе): гараар цаг засах, алдаатай оноо (and-one) бүртгэхийг шалгахад зориулсан.
- U18B: дасгалжуулагч бүрэлдэхүүнээ илгээсэн. U15G: бүрэлдэхүүн илгээгдээгүй, тиймээс тактикийн самбар дээр гарааны 5-ыг өөрөө сонгоно.

## Өдөр тутмын командууд
- `npm run db:reset`: санг цэвэрлээд бүх migration болон dev өгөгдлийг шинээр оруулна. Туршилт эвдэрсэн үед ашиглана.
- `npm run db:status`: түлхүүрүүд болон Studio-гийн хаягийг дахин харуулна.
- `npm run db:stop`: унтраана.
- Studio (хүснэгтүүдийг харах): http://127.0.0.1:54323

## Шинэ migration-ийн дараалал
1. `supabase/migrations/00NN_name.sql` файл бичнэ.
2. `npm run db:reset` ажиллуулж dev дээр туршина.
3. Бүх зүйл зөв ажиллавал production руу хэрэгжүүлнэ (Supabase SQL editor эсвэл Claude-оор).
4. Dev өгөгдлийг өөрчлөх бол `python scripts/gen-dev-seed.py` ажиллуулж `supabase/seed.sql`-ийг дахин үүсгэнэ.
