# Reusable Code Patterns & Validation Snippets

Reference patterns extracted from `public/lessons/f1-3-algebra-revision.html` and `public/lessons/f1-ch6-polynomial-terminology.html`.

---

## 1. Core CSS Tokens, Clean Quiz Stage & Progress Summary Styles

```css
:root{
  --paper:#f7f4ed; --card:#ffffff; --ink:#14213d; --muted:#5a6578; --line:#e6dfd2;
  --blue:#2563eb; --blue-soft:#eaf1ff;
  --orange:#ea580c; --orange-soft:#fff0e6;
  --teal:#0f766e; --teal-soft:#e6f5f2;
  --violet:#7c3aed; --violet-soft:#f1eafe;
  --shadow:0 14px 34px rgba(20,33,61,.09); --radius:22px;
  --font:"Avenir Next","PingFang HK","Noto Sans HK","Microsoft JhengHei",sans-serif;
}

/* Centered F4-style 10-Quiz-in-a-Row Stage */
.quiz-stage{flex:1;min-height:0;padding:18px 28px 20px;display:flex;flex-direction:column;background:linear-gradient(155deg,#fff 0%,#f7faff 100%);}
.quiz-dot{width:28px;height:28px;border-radius:50%;background:#eef2f7;border:1.5px solid #cbd5e1;display:inline-flex;align-items:center;justify-content:center;font-size:16px;font-weight:850;color:var(--muted);}
.quiz-dot.active{background:var(--blue-soft);border-color:var(--blue);color:var(--blue);outline:2px solid rgba(37,99,235,.22);}
.quiz-dot.done{background:var(--teal);border-color:var(--teal);color:#fff;}
.quiz-dot.wrong{background:var(--orange);border-color:var(--orange);color:#fff;}
.quiz-fn-big{font-size:50px;font-weight:900;line-height:1.2;color:var(--ink);font-variant-numeric:tabular-nums;text-align:center;}
.quiz-fb{min-height:46px;padding:9px 20px;border-radius:13px;font-size:17px;font-weight:800;display:flex;align-items:center;justify-content:center;text-align:center;}
.quiz-fb.empty{opacity:0;pointer-events:none;}
.quiz-fb.ok{background:#ecfdf5;border:1px solid #6ee7b7;color:#065f46;}
.quiz-fb.bad{background:#fff5f0;border:1px solid #fed7aa;color:#9a3412;}

/* Final Learning Progress Summary Slide */
.pr-two-col{display:grid;grid-template-columns:1.05fr .95fr;gap:16px;flex:1;min-height:0;}
.pr-box{padding:18px 22px;display:flex;flex-direction:column;gap:8px;min-height:0;}
.prog-row{display:grid;grid-template-columns:1.15fr 110px 88px auto;align-items:center;gap:8px;padding:8px 12px;border-radius:12px;border:1px solid var(--line);background:#fcfbf8;font-size:16px;}
.prog-bar-bg{height:10px;border-radius:999px;background:#e2e8f0;overflow:hidden;margin-top:4px;}
.prog-bar-fill{height:100%;border-radius:999px;background:var(--blue);transition:width .3s;}
.rec-card{padding:9px 12px;border-radius:14px;border:1.5px solid #fed7aa;background:#fff8f3;display:flex;flex-direction:column;gap:5px;font-size:16px;flex:0 0 auto;}
.rec-card.todo{border-color:#bfdbfe;background:#f4f8ff;}
.rec-card.done{border-color:#99f6e4;background:#f0fdfa;}
```

---

## 2. `ClassroomSDK` + `solvedMap` Wrapper Pattern

Handles both `explore` items (`is_correct === null`, complete when `points_awarded > 0`) and `quiz` items (`is_correct === 1`), while updating the Progress Summary live even before student login:

```js
const LESSON_ID = "your-lesson-slug";
const solvedMap = {};

const classroom = window.ClassroomSDK ? window.ClassroomSDK.init({
  lessonId: LESSON_ID,
  maxScore: 100,
  totalItems: 50,
  promptOnLoad: false,
  onRestore(items) {
    for (const item of items) {
      if (!item || !item.item_id) continue;
      const pts = Number(item.points_awarded || 0);
      const ok = item.item_type === "explore" ? pts > 0 : Number(item.is_correct) === 1;
      solvedMap[item.item_id] = { ok, pts, val: item.response_value };
    }
    if (typeof renderProgressReport === "function") renderProgressReport();
  }
}) : null;

if (classroom) {
  const _origSubmit = classroom.submit.bind(classroom);
  classroom.submit = function(payload) {
    if (payload && payload.itemId) {
      const pts = Number(payload.pointsAwarded || 0);
      const ok = payload.itemType === "explore" ? pts > 0 : Boolean(payload.isCorrect);
      solvedMap[payload.itemId] = { ok, pts, val: payload.responseValue };
      if (typeof renderProgressReport === "function") renderProgressReport();
    }
    return _origSubmit(payload);
  };
}
```

Remember to call `if (index === slides.length - 1 && typeof renderProgressReport === "function") renderProgressReport();` inside `goTo(n)`.

---

## 3. Learning Progress Summary Slide HTML + `renderProgressReport()`

```html
<section class="slide" aria-label="學習進度與重溫建議">
  <div class="slide-head" style="display:flex;justify-content:space-between;align-items:flex-end;gap:16px;">
    <div>
      <div class="eyebrow">FINAL · Learning Progress &amp; Next Steps · 個人化總結</div>
      <h2>本章節學習進度報告：重溫概念與重點練習建議</h2>
    </div>
    <span class="tag teal" id="prTotalTag">總分 0 / 100 分</span>
  </div>
  <div class="slide-body">
    <div class="pr-two-col">
      <div class="card pr-box">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong style="font-size:18px;" id="prStudentHdr">個人章節成績單</strong>
          <span class="tag" id="prMasteryTag">剛開始</span>
        </div>
        <div id="prRows" style="display:flex;flex-direction:column;gap:7px;flex:1;justify-content:center;"></div>
      </div>
      <div class="card pr-box" style="gap:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <strong style="font-size:18px;">建議你重溫邊頁 / 重做邊題</strong>
          <span class="tag orange" id="prRecCountTag">學習建議</span>
        </div>
        <div id="prRecs" style="display:flex;flex-direction:column;gap:9px;flex:1;overflow-y:auto;"></div>
      </div>
    </div>
  </div>
</section>
```

Keep right-column cards capped to `4` total (`reviewList.slice(0, 4)` + remaining `todoSlots`), surface specific wrong question numbers (`錯題：第 ... 題`), and add `white-space:nowrap;flex:0 0 auto;` on CTA buttons so arrows (`→`) never wrap onto a second line.

---

## 4. Quick Syntax & Slide-Count Check

```bash
node -e '
const fs = require("fs");
for (const f of fs.readdirSync("public/lessons").filter(n => n.endsWith(".html"))) {
  const html = fs.readFileSync("public/lessons/" + f, "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  if (scripts.length) new Function(scripts[scripts.length - 1][1]);
  const slides = (html.match(/<section class="slide/g) || []).length;
  console.log("OK", f, "slides:", slides);
}
'
```
