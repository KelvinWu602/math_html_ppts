(function () {
  "use strict";

  const STORAGE_KEY = "math_classroom_student_v1";

  function loadStudent() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { code: "", name: "" };
      const parsed = JSON.parse(raw);
      return {
        code: String(parsed.code || "").trim(),
        name: String(parsed.name || "").trim(),
      };
    } catch {
      return { code: "", name: "" };
    }
  }

  function saveStudent(code, name) {
    const clean = {
      code: String(code || "").trim().slice(0, 32),
      name: String(name || "").trim().slice(0, 64),
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
    } catch {
      // ignore storage errors in restricted contexts
    }
    return clean;
  }

  function injectStyles() {
    if (document.getElementById("classroom-sdk-styles")) return;
    const style = document.createElement("style");
    style.id = "classroom-sdk-styles";
    style.textContent = `
      .cr-hud {
        display: inline-flex;
        align-items: center;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px;
        margin-left: 6px;
      }
      .cr-pill {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        min-height: 36px;
        padding: 0 13px;
        border-radius: 999px;
        font-size: 13px;
        font-weight: 700;
        border: 1px solid rgba(255,255,255,.2);
        background: rgba(255,255,255,.09);
        color: #f8fafc;
        cursor: pointer;
        text-decoration: none;
        white-space: nowrap;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      @media (max-width: 760px) {
        .cr-hud { margin-left: 0; }
        .cr-pill { min-height: 38px; padding: 0 12px; font-size: 12.5px; }
      }
      .cr-pill.score {
        background: rgba(52,211,153,.18);
        border-color: rgba(52,211,153,.4);
        color: #6ee7b7;
        cursor: default;
      }
      .cr-pill.warn {
        background: rgba(251,191,36,.18);
        border-color: rgba(251,191,36,.45);
        color: #fde68a;
      }
      .cr-toast {
        position: fixed;
        right: 16px;
        bottom: calc(64px + env(safe-area-inset-bottom, 0px));
        z-index: 9999;
        padding: 9px 14px;
        border-radius: 12px;
        background: #0f172a;
        color: #f8fafc;
        border: 1px solid #334155;
        font-size: 12.5px;
        font-weight: 650;
        box-shadow: 0 10px 28px rgba(0,0,0,.35);
        opacity: 0;
        transform: translateY(8px);
        transition: opacity .2s ease, transform .2s ease;
        pointer-events: none;
        max-width: calc(100vw - 32px);
      }
      .cr-toast.show {
        opacity: 1;
        transform: translateY(0);
      }
      .cr-modal-backdrop {
        position: fixed;
        inset: 0;
        z-index: 10000;
        background: rgba(7, 12, 22, .72);
        backdrop-filter: blur(4px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
      }
      .cr-modal-backdrop.hidden { display: none; }
      .cr-modal {
        width: 100%;
        max-width: 400px;
        background: #ffffff;
        color: #14213d;
        border-radius: 20px;
        padding: 24px;
        box-shadow: 0 24px 60px rgba(0,0,0,.4);
        font-family: "Avenir Next","PingFang HK","Noto Sans HK",sans-serif;
      }
      .cr-modal h3 { margin: 0 0 6px; font-size: 20px; }
      .cr-modal p { margin: 0 0 16px; font-size: 13.5px; color: #647084; line-height: 1.5; }
      .cr-modal label {
        display: block;
        font-size: 12px;
        font-weight: 700;
        color: #475569;
        margin: 10px 0 4px;
      }
      .cr-modal input {
        width: 100%;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid #cbd5e1;
        font-size: 14px;
        color: #0f172a;
      }
      .cr-modal-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 18px;
      }
      .cr-modal-actions button {
        border: none;
        border-radius: 10px;
        padding: 9px 15px;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }
      .cr-modal-actions .cr-cancel { background: #e2e8f0; color: #334155; }
      .cr-modal-actions .cr-save { background: #2563eb; color: #fff; }
    `;
    document.head.appendChild(style);
  }

  window.ClassroomSDK = {
    init(config) {
      injectStyles();
      const lessonId = config.lessonId;
      const maxScore = config.maxScore || 100;
      const totalItems = config.totalItems || 1;
      const controlsEl = document.querySelector(config.controlsSelector || ".controls");

      let student = loadStudent();
      let currentScore = 0;
      const itemPoints = new Map();
      const pendingExplore = new Set();
      let toastTimer = null;

      // Toast
      const toast = document.createElement("div");
      toast.className = "cr-toast";
      document.body.appendChild(toast);

      function showToast(msg) {
        toast.textContent = msg;
        toast.classList.add("show");
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
      }

      // Modal for student sign-in
      const backdrop = document.createElement("div");
      backdrop.className = "cr-modal-backdrop hidden";
      backdrop.innerHTML = `
        <div class="cr-modal" role="dialog" aria-modal="true" aria-label="Student Sign-In">
          <h3>學生登入｜Student Sign-In</h3>
          <p>請輸入你的學號及姓名，系統會自動記錄你的互動表現與分數。</p>
          <form id="crSignInForm">
            <label for="crCodeInput">學號 / Student Code</label>
            <input id="crCodeInput" type="text" placeholder="例如：S201" required />
            <label for="crNameInput">姓名 / Name</label>
            <input id="crNameInput" type="text" placeholder="例如：Alex" required />
            <div class="cr-modal-actions">
              <button type="button" class="cr-cancel" id="crCancelBtn">稍後</button>
              <button type="submit" class="cr-save">開始記分</button>
            </div>
          </form>
        </div>
      `;
      document.body.appendChild(backdrop);

      const codeInput = backdrop.querySelector("#crCodeInput");
      const nameInput = backdrop.querySelector("#crNameInput");
      let pendingAction = null;

      // HUD pills inside bottom control bar
      let studentBtn = null;
      let scorePill = null;
      if (controlsEl) {
        const hud = document.createElement("div");
        hud.className = "cr-hud";

        const hubLink = document.createElement("a");
        hubLink.className = "cr-pill";
        hubLink.href = "/";
        hubLink.textContent = "⌂ Scoreboard";

        studentBtn = document.createElement("button");
        studentBtn.type = "button";
        studentBtn.className = "cr-pill";

        scorePill = document.createElement("span");
        scorePill.className = "cr-pill score";

        hud.appendChild(hubLink);
        hud.appendChild(studentBtn);
        hud.appendChild(scorePill);
        controlsEl.appendChild(hud);
      }

      function renderHud() {
        if (studentBtn) {
          if (student.code && student.name) {
            studentBtn.textContent = `${student.name} (${student.code})`;
            studentBtn.classList.remove("warn");
          } else {
            studentBtn.textContent = "✎ 學生登入";
            studentBtn.classList.add("warn");
          }
        }
        if (scorePill) {
          scorePill.textContent = `分數 ${currentScore} / ${maxScore}`;
        }
      }

      function openSignIn(onSignedIn) {
        pendingAction = onSignedIn || null;
        codeInput.value = student.code || "";
        nameInput.value = student.name || "";
        backdrop.classList.remove("hidden");
        setTimeout(() => codeInput.focus(), 20);
      }

      backdrop.querySelector("#crCancelBtn").addEventListener("click", () => {
        pendingAction = null;
        backdrop.classList.add("hidden");
      });

      backdrop.querySelector("#crSignInForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        student = saveStudent(codeInput.value, nameInput.value);
        backdrop.classList.add("hidden");
        renderHud();
        await syncFromServer();
        if (pendingAction) {
          const fn = pendingAction;
          pendingAction = null;
          fn();
        }
      });

      if (studentBtn) {
        studentBtn.addEventListener("click", () => openSignIn());
      }

      async function syncFromServer() {
        if (!student.code) return;
        try {
          const res = await fetch(
            `/api/response?studentCode=${encodeURIComponent(student.code)}&lessonId=${encodeURIComponent(lessonId)}`,
            { cache: "no-store" }
          );
          if (!res.ok) return;
          const data = await res.json();
          itemPoints.clear();
          for (const item of data.items || []) {
            itemPoints.set(item.item_id, Number(item.points_awarded || 0));
          }
          currentScore = Number(data.lessonScore || 0);
          renderHud();
          if (typeof config.onRestore === "function") {
            config.onRestore(data.items || []);
          }
        } catch {
          // keep working offline if needed
        }
      }

      async function submit(payload) {
        if (!student.code || !student.name) {
          if (payload.promptIfMissing) {
            openSignIn(() => submit(payload));
          }
          return null;
        }

        // Prevent duplicate exploration writes once full points for that item are already earned
        if (
          payload.itemType === "explore" &&
          (itemPoints.get(payload.itemId) || 0) >= (payload.maxPoints || 0)
        ) {
          return null;
        }
        if (payload.itemType === "explore" && pendingExplore.has(payload.itemId)) {
          return null;
        }
        if (payload.itemType === "explore") {
          pendingExplore.add(payload.itemId);
        }

        try {
          const res = await fetch("/api/response", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              studentCode: student.code,
              studentName: student.name,
              lessonId,
              lessonMaxScore: maxScore,
              totalItems,
              itemId: payload.itemId,
              itemTitle: payload.itemTitle,
              itemType: payload.itemType || "quiz",
              responseValue: payload.responseValue,
              isCorrect: payload.isCorrect,
              pointsAwarded: payload.pointsAwarded,
              maxPoints: payload.maxPoints,
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Save failed");

          const prevItemPts = itemPoints.get(payload.itemId) || 0;
          const newItemPts = Math.max(prevItemPts, Number(payload.pointsAwarded || 0));
          itemPoints.set(payload.itemId, newItemPts);
          currentScore = Number(data.lessonScore || 0);
          renderHud();

          if (newItemPts > prevItemPts) {
            showToast(`+${newItemPts - prevItemPts} 分｜已記錄：${payload.itemTitle}`);
          } else {
            showToast(`已記錄作答：${payload.itemTitle}`);
          }
          return data;
        } catch (err) {
          showToast(`記錄失敗：${err.message}`);
          return null;
        } finally {
          pendingExplore.delete(payload.itemId);
        }
      }

      renderHud();
      if (student.code && student.name) {
        syncFromServer();
      } else if (config.promptOnLoad) {
        openSignIn();
      }

      return {
        getStudent: () => student,
        openSignIn,
        submit,
        hasEarned: (itemId) => (itemPoints.get(itemId) || 0) > 0,
      };
    },
  };
})();
