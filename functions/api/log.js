/**
 * POST /api/log
 * Records a student's interactive slide score and activity completion in D1.
 */
export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const studentCode = String(body.studentCode || "").trim().slice(0, 32);
    const studentName = String(body.studentName || "").trim().slice(0, 64);
    const lessonId = String(body.lessonId || "").trim().slice(0, 64);
    const score = Number.isFinite(Number(body.score)) ? Math.max(0, Math.round(Number(body.score))) : 0;
    const maxScore = Number.isFinite(Number(body.maxScore)) ? Math.max(1, Math.round(Number(body.maxScore))) : 100;
    const completed = body.completed === false ? 0 : 1;

    if (!studentCode || !studentName || !lessonId) {
      return Response.json(
        { error: "studentCode, studentName, and lessonId are required." },
        { status: 400 }
      );
    }

    await env.DB.prepare(
      `INSERT INTO activity_logs (student_code, student_name, lesson_id, score, max_score, completed)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
      .bind(studentCode, studentName, lessonId, score, maxScore, completed)
      .run();

    return Response.json({ ok: true });
  } catch (err) {
    return Response.json({ error: err.message || "Failed to log activity" }, { status: 500 });
  }
}
