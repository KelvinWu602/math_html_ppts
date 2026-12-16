# Deployment & Database Runbook (`math-classroom`)

Live site: `https://math-classroom-4g6.pages.dev`  
GitHub repo: `https://github.com/KelvinWu602/math_html_ppts.git` (`main` branch)

---

## 1. Project Configuration

From `wrangler.toml`:
- Pages project name: `math-classroom`
- Static assets directory: `public` (`pages_build_output_dir = "public"`)
- Pages Functions backend: `functions/api/` (`/api/response`, `/api/scoreboard`)
- D1 binding: `DB` → `math-class-db` (`672b6b7c-e592-4956-8fd6-01ce23a9acec`)

Database tables in `schema.sql`:
- `activity_logs` (`student_code`, `student_name`, `lesson_id`, `score`, `max_score`, `completed`, `created_at`)
- `question_responses` (`student_code`, `student_name`, `lesson_id`, `item_id`, `item_title`, `item_type`, `response_value`, `is_correct`, `points_awarded`, `max_points`, `created_at`)

---

## 2. First-Time Setup (New Machine or Fresh Clone)

```bash
npm install
npx wrangler login        # Authenticates in browser; never paste/store raw credentials
npm run db:local          # Initializes local D1 emulator from ./schema.sql
npm run dev               # Runs local Wrangler Pages dev server (add --port 8788 if desired)
```

---

## 3. Routine Update & Deploy Commands

1. **Apply schema only if `schema.sql` added new tables/indexes** (all statements use `IF NOT EXISTS`):
   ```bash
   ./node_modules/.bin/wrangler d1 execute math-class-db --remote --file=./schema.sql
   ```
2. **Deploy static decks + Pages Functions to Cloudflare Pages**:
   ```bash
   ./node_modules/.bin/wrangler pages deploy public --project-name=math-classroom --commit-dirty=true
   ```
   Check output for both the preview deployment URL (`https://<hash>.math-classroom-4g6.pages.dev`) and production alias (`https://math-classroom-4g6.pages.dev`).
3. **Commit & push to GitHub**:
   ```bash
   git status
   git add -A
   git commit -m "Describe lesson or UI update"
   git push origin main
   ```

*(Optional CI/CD: Connecting `KelvinWu602/math_html_ppts` inside the Cloudflare Pages dashboard with build output directory `public` enables automatic deployments on every push to `main`.)*

---

## 4. Production Safety Rules (Critical)

- **Never assume remote D1 rows are test data**: Real students use the live site. Do NOT execute `DELETE`, `DROP`, or test `POST` writes against `--remote` D1 or `https://math-classroom-4g6.pages.dev`.
- **Test writes strictly locally**: Run interactive student login/submission tests against `http://localhost:8788`, then delete only your test student from `--local` D1:
  ```bash
  ./node_modules/.bin/wrangler d1 execute math-class-db --local --command "DELETE FROM question_responses WHERE student_code = 'TESTLOCAL'; DELETE FROM activity_logs WHERE student_code = 'TESTLOCAL';"
  ```
- **Verify production strictly read-only**: Before opening any live page during verification, ensure `localStorage.removeItem('math_classroom_student_v1')` is clear so `ClassroomSDK.submit()` sends `0` `POST` requests to `/api/response`.
