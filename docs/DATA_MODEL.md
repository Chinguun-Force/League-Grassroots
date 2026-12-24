# Өгөгдлийн бүтэц (Data model)

League-д хадгалах шаардлагатай өгөгдөл. Хүснэгтийн нэр, талбарууд нь одоогийн кодтой таарна. Ямар DB, эсвэл Grassroots-ийн аль хүснэгт рүү хадгалахыг холболт хийхдээ шийднэ.

- **Grassroots-оос ирдэг** (`districts`, `schools`, `teams`, `players`): League эдгээрийг засахгүй, зөвхөн уншина. `external_id` = Grassroots-ийн ID. Grassroots-ийн DB-д шууд холбогдох бол эдгээр хүснэгтийг Grassroots-ийн өөрийн хүснэгтээр орлуулна.
- **League-ийнх** (`tournaments`, `tournament_districts`, `games`, `game_rosters`, `game_events`, `correction_requests`, `profiles`): тэмцээн, тоглолт, оноо бүртгэл.
- **Эрх** (`profiles.role`): `super_admin` — бүх хэрэглэгчийг үүсгэнэ; `moderator` — тэмцээн зарлаж, тоглолт үүсгэн статистикч ононо; `registrar` — тойрог, сургууль, баг, хүүхдийг бүртгэнэ; `statistician` — зөвхөн өөрт оноогдсон тоглолтын оноог бүртгэнэ.

## ERD

```mermaid
erDiagram
    districts ||--o{ schools : "district_id"
    schools ||--o{ teams : "school_id"
    teams ||--o{ players : "team_id"

    tournaments ||--o{ tournament_districts : "tournament_id"
    districts ||--o{ tournament_districts : "district_id"
    tournaments ||--o{ games : "tournament_id"
    teams ||--o{ games : "home_team_id / away_team_id"
    profiles ||--o{ games : "statistician_id"

    games ||--o{ game_rosters : "game_id"
    players ||--o{ game_rosters : "player_id"
    games ||--o{ game_events : "game_id"
    players ||--o{ game_events : "player_id"
    profiles ||--o{ game_events : "created_by"
    games ||--o{ correction_requests : "game_id"
    players ||--o{ correction_requests : "player_id"

    districts {
        uuid id PK
        text external_id UK "Grassroots тойргийн ID"
        text name
    }
    schools {
        uuid id PK
        text external_id UK "Grassroots сургуулийн ID"
        uuid district_id FK
        text name
    }
    teams {
        uuid id PK
        text external_id UK "Grassroots ангийн ID"
        uuid school_id FK
        text age_group "U7B … U18G"
        text coach_name
    }
    players {
        uuid id PK
        text external_id UK "Grassroots хүүхдийн ID"
        uuid team_id FK
        text full_name
        int jersey
        bool exam_passed
        bool paid
    }
    tournaments {
        uuid id PK
        text name
        text venue
        date starts_on
        date ends_on
    }
    tournament_districts {
        uuid tournament_id PK, FK
        uuid district_id PK, FK
    }
    games {
        uuid id PK
        uuid tournament_id FK
        uuid home_team_id FK
        uuid away_team_id FK
        uuid statistician_id FK
        timestamptz starts_at
        text court
        text age_group
        text stat_mode "full | basic"
        int periods
        int period_seconds
        text status "scheduled | live | final"
        text locked_device
        timestamptz stats_updated_at
    }
    game_rosters {
        uuid game_id PK, FK
        uuid player_id PK, FK
        uuid team_id FK
        int jersey
        bool is_starter
        text source "coach | statistician"
    }
    game_events {
        uuid id PK "утсан дээр үүснэ"
        uuid game_id FK
        bigint client_seq "дараалал"
        int period
        int clock "үеийн үлдсэн секунд"
        text type
        uuid team_id FK
        uuid player_id FK
        uuid player_in_id FK "sub"
        uuid ref_id "void"
        text stat_key "adj"
        int delta "adj"
        text reason "adj"
        uuid created_by FK
    }
    correction_requests {
        uuid id PK
        uuid game_id FK
        uuid player_id FK
        text kind
        text message
        text coach_name
        text status "pending | applied | rejected"
        text answer
    }
    profiles {
        uuid id PK "нэвтрэх хэрэглэгчийн ID"
        text full_name
        text email
        text role "super_admin | moderator | registrar | statistician"
        bool active
    }
```

## Хүснэгтүүд

### Grassroots-оос ирдэг

| Хүснэгт | Талбар | Тайлбар |
|---|---|---|
| `districts` | `external_id`, `name` | Тойрог. Тэмцээн үүсгэхэд тойрог сонгоход түүний бүх сургууль орно |
| `schools` | `external_id`, `district_id`, `name` | Сургууль |
| `teams` | `external_id`, `school_id`, `age_group`, `coach_name` | Анги = баг. `age_group`: `U11`, `U13`, `U15`, `U18` + `B` (хөвгүүд) / `G` (охид), жишээ нь `U13B`, `U15G`. Завсрын насаар (U-12, U-14, U-16, U-17) бүртгэгдсэн баг доод ангилалдаа орно. Нэг баг хамгийн ихдээ 18 хүүхэдтэй |
| `players` | `external_id`, `team_id`, `full_name`, `jersey`, `exam_passed`, `paid` | Хүүхэд. Статистикийг `external_id`-аар Grassroots-ийн хүүхэдтэй холбоно |

### League-ийнх

| Хүснэгт | Талбар | Тайлбар |
|---|---|---|
| `tournaments` | `name`, `venue`, `starts_on`, `ends_on` | Тэмцээн |
| `tournament_districts` | `tournament_id`, `district_id` | Тэмцээнд оролцох тойргууд |
| `games` | `tournament_id`, `home_team_id`, `away_team_id`, `statistician_id`, `starts_at`, `court`, `age_group`, `stat_mode`, `periods`, `period_seconds`, `status` | Тоглолт. `stat_mode = basic` (U7, U9) бол зөвхөн багийн оноо |
| `game_rosters` | `game_id`, `player_id`, `team_id`, `jersey`, `is_starter`, `source` | Тоглолтын бүрэлдэхүүн. Дасгалжуулагч (`coach`) эсвэл статистикч (`statistician`) оруулна |
| `game_events` | доорх хэсгийг үз | Онооны бүртгэл, зөвхөн нэмэгдэнэ |
| `correction_requests` | `game_id`, `player_id`, `kind`, `message`, `coach_name`, `status`, `answer` | Дасгалжуулагчийн засварын хүсэлт, статистикчийн хариу |
| `profiles` | `full_name`, `email`, `role`, `active` | League-д нэвтрэх хэрэглэгч (модератор, статистикч) |

Туслах хүснэгт: `sync_runs` (Grassroots-оос татсан түүх), `outbox` (Grassroots-д хүргэх мэдэгдэл: `game_final`, `roster_reminder`, `request_answer`).

## Онооны бүртгэл (`game_events`)

Оноо, статистикийг шууд хадгалдаггүй. Статистикч товч дарах бүрт нэг мөр нэмэгдэж, box score-ийг бүртгэлээс тооцдог (`src/lib/stats/box.ts` → `computeState()`).

| `type` | Утга |
|---|---|
| `p2` / `m2` | 2 оноо оносон / алдсан |
| `p3` / `m3` | 3 оноо оносон / алдсан |
| `p1` / `m1` | Чөлөөт шидэлт оносон / алдсан |
| `or` / `dr` | Довтолгооны / хамгаалалтын самбар |
| `as`, `st`, `bl`, `to`, `pf` | Дамжуулалт, таслалт, хаалт, алдагдал, хувийн алдаа |
| `sub` | Сэлгээ: `player_id` гарна, `player_in_id` орно |
| `timeout`, `period_start`, `period_end` | Завсарлага, үе эхлэх/дуусах |
| `void` | `ref_id`-тай мөрийг хүчингүй болгоно (буцаах) |
| `adj` | Дараах засвар: `stat_key`, `delta`, `reason` (заавал), `request_id` |

- `id` нь утсан дээр үүсдэг UUID: нэг мөрийг давтан илгээхэд давхардахгүй.
- Дараалал нь `client_seq`-ээр (ms × 1000 + тоолуур). Утас offline байхад IndexedDB-д хадгалж, сүлжээ ирэхэд илгээнэ.
- Тоглогч бүрийн гаргах үзүүлэлт: оноо, 2/3/чөлөөт шидэлт (оносон-оролдсон), самбар, дамжуулалт, таслалт, хаалт, алдагдал, алдаа, талбай дээр байсан секунд.

### Shot tags (migration 0009)
`game_events.tags text[]` (`paint`, `fastbreak`) on events of type `tag`: `ref_id` is the made shot, and the
latest `tag` event for a shot is its tag list (`[]` clears). The statistician sets them from the bar that
follows a made 2/3. The official game report (`/games/<id>/report`) reads them for points in the paint and
fast-break points; points off turnovers are computed from `to`/`st` events without tags.

### Live broadcast (migration 0010)
`games.stream_url` (YouTube / Facebook / Cloudflare Stream link), `games.public_live` (moderator opts a game in),
and the game clock on the server: `clock_period`, `clock_seconds`, `clock_running`, `clock_at` (server time).
The statistician's device calls `set_game_clock()` whenever the clock starts, stops or is set by hand.
Public, no sign-in: `/live` (today's public games), `/live/<id>` (video + score + plays + box score),
`/overlay/<id>` (transparent OBS scoreboard, `?pos=top`), all fed by `/api/live/<id>` (CDN-cached ~1 s,
served only when `public_live`).

### Guest teams (migration 0011)
`tournament_teams (tournament_id, team_id)`: a team from another district invited into a tournament. The team
keeps its district (so it still belongs to its own district's tournament); the moderator's tournament page lists
guests next to the district teams, and `createGame` accepts them.

## Shared scoring (0013)

Any active statistician can open, score and fix any game; `games.statistician_id` is only who the moderator assigned
(shown first on that person's home screen, the rest under "Бусад тоглолтууд"). `is_my_game(g)` is true for the assigned
person and for every statistician. The one-device lock stays: `heartbeat` / `set_game_state` refuse a second device for
2 minutes, and `games.locked_by` + `game_lock_holder(g, device)` let the app warn "X is scoring this game right now".
`stat_update_player(player, name, jersey)` lets statisticians (and registrars) fix a name or number; the number is copied to
rosters of games not yet final.
Statisticians also schedule games: insert/update games, delete games still `scheduled` (RLS), through the tournament
screens (`/moderator/tournaments/*`, open to moderators and statisticians). Creating tournaments and guest teams stays
with moderators. `list_statisticians()` gives the names for the "who scores this game" picker.
