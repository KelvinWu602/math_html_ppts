/**
 * POST /api/response
 * Logs an individual student response to a question or interactive element,
 * and recalculates the student's best-per-item lesson score in activity_logs.
 */
export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const studentCode = String(body.studentCode || "").trim().slice(0, 32);
    const studentName = String(body.studentName || "").trim().slice(0, 64);
    const lessonId = String(body.lessonId || "").trim().slice(0, 64);
    const itemId = String(body.itemId || "").trim().slice(0, 64);
    const itemTitle = String(body.itemTitle || itemId).trim().slice(0, 120);
    const itemType = body.itemType === "explore" ? "explore" : "quiz";
    const responseValue = String(body.responseValue ?? "").trim().slice(0, 240);
    const isCorrect =
      body.isCorrect === true ? 1 : body.isCorrect === false ? 0 : null;
    const maxPoints = Number.isFinite(Number(body.maxPoints))
      ? Math.max(0, Math.round(Number(body.maxPoints)))
      : 0;
    const rawPoints = Number.isFinite(Number(body.pointsAwarded))
      ? Math.max(0, Math.round(Number(body.pointsAwarded)))
      : 0;
    const pointsAwarded = Math.min(rawPoints, maxPoints);
    const lessonMaxScore = Number.isFinite(Number(body.lessonMaxScore))
      ? Math.max(1, Math.round(Number(body.lessonMaxScore)))
      : 100;
    const totalItems = Number.isFinite(Number(body.totalItems))
      ? Math.max(1, Math.round(Number(body.totalItems)))
      : 1;

    if (!studentCode || !studentName || !lessonId || !itemId || !responseValue) {
      return Response.json(
        { error: "studentCode, studentName, lessonId, itemId, and responseValue are required." },
        { status: 400 }
      );
    }

    await env.DB.prepare(
      `INSERT INTO question_responses
         (student_code, student_name, lesson_id, item_id, item_title, item_type, response_value, is_correct, points_awarded, max_points)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        studentCode,
        studentName,
        lessonId,
        itemId,
        itemTitle,
        itemType,
        responseValue,
        isCorrect,
        pointsAwarded,
        maxPoints
      )
      .run();

    // Compute best score per distinct item_id so retries never double-count points.
    const summary = await env.DB.prepare(
      `SELECT
         COALESCE(SUM(best_pts), 0) AS total_score,
         COUNT(*) AS completed_items
       FROM (
         SELECT item_id, MAX(points_awarded) AS best_pts
         FROM question_responses
         WHERE student_code = ? AND lesson_id = ?
         GROUP BY item_id
       )`
    )
      .bind(studentCode, lessonId)
      .first();

    const totalScore = Math.min(lessonMaxScore, Number(summary?.total_score || 0));
    const completedItems = Number(summary?.completed_items || 0);
    const completed = completedItems >= totalItems ? 1 : 0;

    // Keep one latest summary row per (student_code, lesson_id) in activity_logs for clean scoreboard sync.
    const existing = await env.DB.prepare(
      `SELECT id FROM activity_logs WHERE student_code = ? AND lesson_id = ? ORDER BY id DESC LIMIT 1`
    )
      .bind(studentCode, lessonId)
      .first();

    if (existing?.id) {
      await env.DB.prepare(
        `UPDATE activity_logs
         SET student_name = ?, score = ?, max_score = ?, completed = ?, created_at = CURRENT_TIMESTAMP
         WHERE id = ?`
      )
        .bind(studentName, totalScore, lessonMaxScore, completed, existing.id)
        .run();
    } else {
      await env.DB.prepare(
        `INSERT INTO activity_logs (student_code, student_name, lesson_id, score, max_score, completed)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
        .bind(studentCode, studentName, lessonId, totalScore, lessonMaxScore, completed)
        .run();
    }

    return Response.json({
      ok: true,
      lessonScore: totalScore,
      lessonMaxScore,
      completedItems,
      completed: Boolean(completed),
    });
  } catch (err) {
    return Response.json(
      { error: err.message || "Failed to save response" },
      { status: 500 }
    );
  }
}

/**
 * GET /api/response?studentCode=...&lessonId=...
 * Restores a student's latest state for a given lesson.
 */
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const studentCode = (url.searchParams.get("studentCode") || "").trim();
    const lessonId = (url.searchParams.get("lessonId") || "").trim();

    if (!studentCode || !lessonId) {
      return Response.json({ items: [], lessonScore: 0 });
    }

    const rows = await env.DB.prepare(
      `SELECT item_id, item_type, response_value, is_correct, points_awarded, max_points, created_at
       FROM question_responses
       WHERE student_code = ? AND lesson_id = ?
       ORDER BY id ASC`
    )
      .bind(studentCode, lessonId)
      .all();

    const bestByItem = {};
    for (const r of rows.results || []) {
      const prev = bestByItem[r.item_id];
      if (!prev || r.points_awarded >= prev.points_awarded) {
        bestByItem[r.item_id] = r;
      }
    }
    const lessonScore = Object.values(bestByItem).reduce(
      (sum, r) => sum + Number(r.points_awarded || 0),
      0
    );

    return Response.json({
      items: Object.values(bestByItem),
      lessonScore,
    });
  } catch (err) {
    return Response.json({ error: err.message || "Failed to load progress" }, { status: 500 });
  }
}
