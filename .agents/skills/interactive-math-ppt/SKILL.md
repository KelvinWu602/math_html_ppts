---
name: interactive-math-ppt
description: >-
  Use this skill when creating, redesigning, migrating, auditing, or deploying
  interactive bilingual Hong Kong secondary school math HTML presentations
  (HTML PPTs) for the Cloudflare Pages + D1 math-classroom platform.
---

# Interactive Math PPT Guide & Deploy Runbook

Build clean, classroom-readable (`>= 16px`), mobile/iPad-friendly interactive math HTML slide decks for `public/lessons/` with live D1 progress tracking, a final personalized Learning Progress Summary slide, local verification, Cloudflare Pages deployment, and GitHub backup.

---

## 1. Pedagogical Flow & Pacing

- **Core Rhythm**: Structure every unit as **1–2 interactive concept / visual slides → 10 Quizzes in a Row → next concept → final Learning Progress Summary slide**. Never cram multiple concepts onto one slide; add slides freely.
- **Visual Hierarchy**: Keep at most **1–2 takeaways per slide**. The target math expression or question must dominate the screen (`36px–56px`).
- **Bilingual Convention**: Keep mathematical terminology and core question keywords in English (`Like Terms`, `Coefficient`, `Degree`, `Constant Term`, `Quadrant`, `Anticlockwise`, `Vertex`, `Completing the Square`). Write explanations, feedback, and classroom prompts in concise Hong Kong Chinese.
- **Protect Teacher Originals**: When migrating PDFs or existing HTML decks from Desktop or notes folders, **copy into `public/lessons/` first**—never modify original source files.

---

## 2. Visual Design System & Accessibility

- **Editorial Paper + Deep Navy Palette**:
  - Background `--paper: #f7f4ed`, cards `--card: #ffffff`, primary ink `--ink: #14213d`, border `--line: #e6dfd2`.
  - Functional accents: `--blue: #2563eb` (primary/variables), `--orange: #ea580c` (negatives/traps/warnings), `--teal: #0f766e` (correct/constants/like terms), `--violet: #7c3aed` (degree/classification).
- **1280×720 Stage Scaling**: Fixed `1280×720` `#stage` inside `#app { position: fixed; inset: 0; height: 100dvh; }`, scaled via `Math.min(w / 1280, h / 720) * 0.985` on `resize` and `ResizeObserver`.
- **Classroom Font Floor (`>= 16px`)**: Every slide body paragraph, quiz option, table cell, label, button, and SVG annotation MUST be `>= 16px` so students in the back row can read clearly.
- **Clean Centered Quiz-in-a-Row Layout**:
  - Full-width centered `.quiz-stage` card (`linear-gradient(155deg,#fff 0%,#f7faff 100%)`): top bar with `第 X / 10 題`, question dots `1..10`, `↺ 重做本關`, and score badge in slide header.
  - Huge centered math expression, centered input(s), compact inline touch keypad (`0–9`, `−`, relevant variables/`²`/`³`, `⌫`), and primary submit button. **Omit** text-heavy right sidebars.
- **Cross-Device Controls**: Support keyboard (`←`/`→`/`PageUp`/`PageDown`/`Enter`/`F`), iPad touch swipe (ignoring `input`, `select`, `textarea`, `button`, `canvas`), and responsive bottom bar (desktop `#stepJump` pills hidden cleanly on narrow/coarse screens).

---

## 3. High-Impact Interactive Patterns

Prefer hands-on visual manipulation over wordy explanations (see [patterns.md](./references/patterns.md) for code blueprints):

- **3D Flip Cards + Multiplier Move**: Click `(a + b)²` to flip open `(a + b)(a + b)`, then drag/tap outer factor into one bracket to prove `2(a + b)² ≠ (2a + 2b)²`.
- **Hidden-Baseline Bar Builder**: Represent `−(x + y)` / `−(x − y)` via pure symbol buttons (`+x`, `−x`, `+y`, `−y`) transforming a bar in two steps (`A → A − x → A − x + y`).
- **Dual-Mode Scaffolding**: Let students choose between sequential Highlight multiplication (`a→c`, `a→d`, `b→c`, `b→d` + combine like terms) or a color-coded 2×2 田字格.
- **1:1 Coordinate Planes & Trajectory Arcs**: Enforce equal `x:y` scaling, follow curved rotation trajectories for arrows, and let students click quadrants directly on the diagram before typing coordinates.
- **Tabular Breakdown & Dynamic SVG Arrows**: Break polynomials into row-by-row terms before picking the max degree; compute SVG arrow coordinates dynamically via `getBoundingClientRect()` so scaling never drifts.

---

## 4. Classroom SDK (`100 pts`) & Final Progress Summary Slide

- **Register Every New Deck**: Add the lesson card (and `<option>` in the scoreboard/detail deck filter) inside `public/index.html`.
- **Initialize SDK + Local State Mirror**: Initialize `window.ClassroomSDK.init({ lessonId, maxScore: 100, totalItems, promptOnLoad: false, onRestore })`. Maintain a `solvedMap` updated both in `onRestore` (`explore` items pass when `points_awarded > 0`; `quiz` items pass when `Number(is_correct) === 1`) and by wrapping `classroom.submit` so local progress updates live even before sign-in.
- **Final Slide — Learning Progress Summary**: End every deck with a two-column summary slide:
  - **Left card**: Student name/code (`classroom.getStudent()`), mastery badge, per-module progress bar + `/ max` score + status tag (`已掌握` / `需加強` / `未開始`) + `前往` jump button.
  - **Right card**: Actionable recommendations capped at **4 cards** (to prevent clipping), listing specific wrong question numbers (`錯題：第 ... 題`) plus 1-click buttons (`white-space: nowrap; flex: 0 0 auto;`) to review the concept slide or redo the practice slide.

---

## 5. Strict Guardrails & Anti-Patterns

- **Zero Spoilers & Zero Pre-loaded Hints**:
  - Set `placeholder=""` on all `<input>` elements—never place answers, format examples, or `?` inside placeholders.
  - Keep feedback banners empty and hidden (`.quiz-fb.empty`) until the user submits.
  - On wrong answers, nudge directionally (e.g. check signs/constants) instead of showing the exact answer immediately; reveal MC explanations only after answering.
- **Zero Filler UI Copy**: Do not print obvious instructions like `示範例子（點擊切換）` or pre-quiz rules walls.
- **Zero Layout Overflow**: Confirm every slide stays inside `1280×720` (`bottom <= stageBottom`, no clipped cards or wrapped button arrows). Never apply global find-and-replace edits to shared classes like `.slide-head`.
- **Production Data Safety**: Live production (`https://math-classroom-4g6.pages.dev`) serves real students. **NEVER delete, clear, modify, or assume remote D1 records are test data.** Always run interactive write tests on local Wrangler (`--local` D1) and perform strictly read-only checks on production.

---

## 6. Verification, Cloudflare Deploy & GitHub Workflow

For first-time setup and CI/CD details, see [deploy.md](./references/deploy.md). Routine workflow after editing any lesson:

1. **JS Syntax & Slide Count Check**: Run `new Function(...)` over every deck's inline `<script>` block (see [patterns.md](./references/patterns.md)).
2. **Local Wrangler Dev Server**:
   - Initialize local D1 if needed: `./node_modules/.bin/wrangler d1 execute math-class-db --local --file=./schema.sql`
   - Start local server: `./node_modules/.bin/wrangler pages dev --port 8788`
   - Test in browser at `http://localhost:8788/lessons/<slug>` (`1280×800`): check `0` console/HTTP errors, `0` overflow across all slides, interactive grading, and Progress Summary jump buttons.
3. **Clean Only Local Test Rows**:
   ```bash
   ./node_modules/.bin/wrangler d1 execute math-class-db --local --command "DELETE FROM question_responses WHERE student_code = 'TESTLOCAL'; DELETE FROM activity_logs WHERE student_code = 'TESTLOCAL';"
   ```
   Never run `--remote` delete commands.
4. **Deploy to Cloudflare Pages**:
   - Verify auth with `./node_modules/.bin/wrangler whoami` (if unauthenticated, tell the user to run `./node_modules/.bin/wrangler login` in their browser—never ask for credentials).
   - Deploy:
     ```bash
     ./node_modules/.bin/wrangler pages deploy public --project-name=math-classroom --commit-dirty=true
     ```
5. **Strictly Read-Only Production Check**:
   - Open `https://math-classroom-4g6.pages.dev/lessons/<slug>` **logged out** (`localStorage.removeItem('math_classroom_student_v1')` beforehand if cached).
   - Confirm HTTP 200, expected slide counts, clean rendering, `0` console/HTTP `>= 400` errors, and **`0` POST calls to `/api/response`**.
6. **Commit & Push to GitHub**:
   - Confirm `.wrangler/` and `node_modules/` are ignored via `.gitignore`.
   - Run `git status`, `git add -A`, `git commit -m "..."`, and `git push origin main`.
