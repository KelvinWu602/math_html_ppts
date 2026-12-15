# Math Classroom (Cloudflare Pages + D1)

Host interactive HTML math presentations alongside a live-refreshing student scoreboard and activity tracker for free.

## Project Layout

- `public/index.html` — Lesson hub, live-polling scoreboard (every 3s), and recent student activity table
- `public/lessons/linear-equations.html` — Sample interactive HTML slide deck with a live slope graph, math checks, and score submission
- `functions/api/log.js` — `POST /api/log` endpoint that saves student activity to D1
- `functions/api/scoreboard.js` — `GET /api/scoreboard` endpoint that queries leaderboard totals and recent activity
- `schema.sql` — D1 SQLite table definition
- `wrangler.toml` — Cloudflare Pages + D1 binding configuration

## Quick Setup

1. **Create your D1 database** (run inside this folder):
   ```bash
   npx wrangler login
   npx wrangler d1 create math-class-db
   ```
   Copy the `database_id` printed in the terminal and replace `REPLACE_WITH_YOUR_DATABASE_ID` in `wrangler.toml`.

2. **Initialize the database tables**:
   ```bash
   # Local database for testing
   npx wrangler d1 execute math-class-db --local --file=./schema.sql

   # Remote production database on Cloudflare
   npx wrangler d1 execute math-class-db --remote --file=./schema.sql
   ```

3. **Test locally**:
   ```bash
   npx wrangler pages dev --persistence
   ```

4. **Deploy for free**:
   ```bash
   npx wrangler pages deploy public
   ```

## Adding More HTML Presentations

1. Put any new interactive HTML PPT file inside `public/lessons/` (for example, `public/lessons/fractions.html`).
2. Add a link to it on `public/index.html`.
3. When a student completes an activity in that presentation, send a `POST /api/log` request with `{ studentCode, studentName, lessonId, score, maxScore, completed }`.
