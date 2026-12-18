# TrastPay DevDocs — backend (`trastpay-project-docs-backend`)

Express + TypeScript. Ma'lumotlar `data/db.json` faylida saqlanadi (birinchi ishga tushishda `src/seed.ts` dan yaratiladi).

```bash
npm install
npm run dev      # http://127.0.0.1:4000
```

## Muhit o‘zgaruvchilari

| O‘zgaruvchi | Standart | Vazifasi |
| --- | --- | --- |
| `PORT` | `4000` | Port |
| `HOST` | `127.0.0.1` | Faqat lokal. Tarmoqqa ochish uchun `0.0.0.0` (unda `API_KEY` ni albatta o‘rnating) |
| `API_KEY` | — | O‘rnatilsa, barcha yozish so‘rovlari (`POST/PATCH/DELETE`) `X-API-Key` sarlavhasini talab qiladi |
| `CORS_ORIGIN` | `http://localhost:5173,http://127.0.0.1:5173` | Ruxsat etilgan originlar (vergul bilan) |
| `DATA_DIR` | `./data` | `db.json` joylashuvi |

## Endpointlar

| Metod | Yo‘l |
| --- | --- |
| GET | `/api/health` |
| GET / POST | `/api/projects` |
| GET / PATCH / DELETE | `/api/projects/:projectId` |
| POST | `/api/projects/:projectId/services` |
| PATCH / DELETE | `/api/projects/:projectId/services/:serviceId` |
| POST | `/api/projects/:projectId/services/:serviceId/specs` |
| PATCH / DELETE | `/api/projects/:projectId/services/:serviceId/specs/:specId` |
| POST | `/api/projects/:projectId/services/:serviceId/docs` |
| PATCH / DELETE | `/api/projects/:projectId/services/:serviceId/docs/:docId` |
| GET / POST | `/api/projects/:projectId/services/:serviceId/diagrams` |
| GET / PATCH / DELETE | `/api/projects/:projectId/services/:serviceId/diagrams/:diagramId` |

Xatolar har doim JSON: `{ "error": "..." }`. Changelog yozuvlari o‘zgarishlarda avtomatik qo‘shiladi.
`db.json` buzilgan bo‘lsa, u o‘chirilmaydi — `db.json.corrupt-<vaqt>` nomi bilan nusxalanadi.
