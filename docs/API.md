# League API — Grassroots-д зориулсан

Base URL: `https://league.grassroots.mn/api/v1`
Нэвтрэлт: header бүрт `Authorization: Bearer <LEAGUE_API_KEY>` (эсвэл `x-api-key: <key>`). Түлхүүрийг League-ийн админ өгнө.

Бүх id: `*_id` = League-ийн id, `*_external_id` = Grassroots-ийн id (сургууль, анги, хүүхэд). Хүүхэд бүрийн статистикийг Grassroots өөрийн `child id`-аар (`player_external_id`) холбоно.

## Endpoint-ууд

| Method | Path | Юу буцаах |
|---|---|---|
| GET | `/health` | `{ ok: true }` (түлхүүргүй) |
| GET | `/games?status=live&since=ISO&tournament_id=&include=boxscore` | Тоглолтууд, оноо. `include=boxscore` бол тоглогч бүрийн мөр |
| GET | `/games/{id}` | Нэг тоглолтын бүтэн box score (`id` = League id эсвэл Grassroots game id) |
| GET | `/players/{childExternalId}` | Нэг хүүхдийн тоглолт бүрийн үзүүлэлт + нийлбэр |
| GET | `/changes?since=ISO` | `since`-ээс хойш өөрчлөгдсөн тоглолтууд (бүтэн box score), `cursor` |
| GET | `/stream?since=ISO&game_id=` | **Real-time** (Server-Sent Events): өөрчлөлт бүрт `event: boxscore` |

## Real-time sync — 2 арга

**1. SSE stream (санал болгож байна).** Нэг холболт нээгээд тоглолт бүрийн шинэ box score-ыг хүлээж авна. ~4.5 минут тутамд холболт хаагдана. EventSource өөрөө дахин холбогдож `Last-Event-ID`-аар үргэлжлүүлдэг тул юу ч алдагдахгүй.

```js
// Node (eventsource багц) эсвэл header дамжуулдаг ямар ч SSE client
const es = new EventSource('https://league.grassroots.mn/api/v1/stream', {
  fetch: (url, init) => fetch(url, { ...init, headers: { ...init.headers, Authorization: `Bearer ${KEY}` } }),
});
es.addEventListener('boxscore', (e) => {
  const box = JSON.parse(e.data);
  // box.players[i].player_external_id → Grassroots child id
});
```

**2. Polling.** 5–10 секунд тутам `GET /changes?since=<cursor>` дуудаж, хариуны `cursor`-ыг хадгална.

## Box score хэлбэр

```json
{
  "game_id": "…", "game_external_id": null,
  "tournament": { "id": "…", "name": "Өвлийн аварга 2026" },
  "starts_at": "2026-12-12T06:00:00+00:00", "court": "Талбай 1",
  "age_group": "U13B", "stat_mode": "full", "status": "live", "period": 3, "clock": 252,
  "home": { "team_id": "…", "team_external_id": "class-123", "school": "10-р сургууль", "age_group": "U13B", "pts": 13 },
  "away": { "team_id": "…", "team_external_id": "class-456", "school": "45-р сургууль", "age_group": "U13B", "pts": 8 },
  "stats_updated_at": "2026-12-12T06:41:03.120+00:00",
  "players": [
    { "player_id": "…", "player_external_id": "child-789", "team_external_id": "class-123",
      "name": "Анар", "jersey": 7, "on_court": true, "seconds": 812,
      "pts": 12, "fg2m": 4, "fg2a": 8, "fg3m": 1, "fg3a": 2, "ftm": 1, "fta": 2,
      "oreb": 2, "dreb": 3, "reb": 5, "ast": 3, "stl": 2, "blk": 1, "tov": 2, "pf": 2 }
  ]
}
```

`status`: `scheduled` → `live` → `final`. `final` болсон тоглолтыг дуусгасан гэж үзээд эцэг эхэд мэдэгдэл явуулна. Дараа нь засвар орвол `stats_updated_at` шинэчлэгдэж дахин ирнэ.

## League-ийн Grassroots-оос авах өгөгдөл

League нь тойрог (сургуулиудтайгаа), анги, хүүхдийг Grassroots API-аас татна (`src/lib/grassroots/sync.ts`). Тэмцээн үүсгэхдээ админ тойрог сонгоход тухайн тойргийн бүх сургууль тэмцээнд орно:

| Grassroots endpoint | Талбарууд |
|---|---|
| `GET /districts` | `id, name, schools: [{ id, name }]` — тойрог бүр өөрийн сургуулиудыг массиваар |
| `GET /classes` | `id, school_id, category` (`U7B` … `U18G`), `coach_name` |
| `GET /children` | `id, class_id, full_name, jersey_number, exam_passed, paid` |

Header: `Authorization: Bearer <GRASSROOTS_API_KEY>`. Хэлбэр нь өөр байвал зөвхөн `sync.ts`-ийн mapper-ыг өөрчилнө.
