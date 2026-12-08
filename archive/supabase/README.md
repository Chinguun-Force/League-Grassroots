# Архив: Supabase хувилбар

League эхлээд Supabase (Postgres, Auth, RLS) дээр бүтээгдэж, бүрэн ажиллаж байсан. Холболтыг Grassroots талын хөгжүүлэгч шийдэх тул энэ хэсгийг кодоос гаргаж энд хадгалсан. Ажиллаж байсан бүтэн хувилбар git-д `archive/supabase-working` branch дээр бий.

| Файл | Юу байсан |
|---|---|
| `migrations/0001…0004.sql` | Хүснэгт, RLS дүрэм, функцууд (`set_game_state`, `heartbeat`, `is_moderator`, `handle_new_user`), `stats_updated_at` trigger |
| `seed.sql`, `mock.sql`, `mock-data.mjs` | Демо болон туршилтын өгөгдөл (`mock.sql`-ийг `src/mock/grassroots-data.ts`-ээс үүсгэнэ) |
| `src/lib/supabase/{client,server,admin}.ts` | Хөтөч, сервер, бүрэн эрхтэй (secret key) client |
| `src/lib/data/supabase-source.ts` | Статистикчийн апп-ын `DataSource`-ийн бүрэн хэрэгжүүлэлт |
| `src/middleware.ts` | Нэвтрэлт шалгаж, эрхээр нь чиглүүлдэг middleware |

Буцааж холбох бол: эдгээр файлыг `src/`-ийн харгалзах байрлалд буцаан хуулж, `src/lib/db/*.ts`-д Supabase client-ийг буцаана, `src/lib/data/index.ts`-д `SupabaseSource`-ийг ашиглана, migration-уудыг ажиллуулна. Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`.

Энэ хавтас `tsconfig.json`-оос хасагдсан тул build-д орохгүй.
