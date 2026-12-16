/**
 * GET /api/scoreboard
 * Returns aggregated student scoreboard rankings, per-lesson progress,
 * and individual question/activity responses from D1.
 */
export async function onRequestGet({ request, env }) {
  try {
    const url = new URL(request.url);
    const filterStudent = (url.searchParams.get("studentCode") || "").trim();
    const filterLesson = (url.searchParams.get("lessonId") || "").trim();
    const filterQuery = (url.searchParams.get("q") || "").trim().toLowerCase();

    const studentsQuery = await env.DB.prepare(
      `SELECT student_code, MAX(student_name) AS student_name
       FROM activity_logs
       GROUP BY student_code
       ORDER BY student_name COLLATE NOCASE ASC, student_code ASC`
    ).all();

    const whereClauses = [];
    const bindings = [];
    if (filterStudent) {
      whereClauses.push("student_code = ?");
      bindings.push(filterStudent);
    }
    if (filterLesson) {
      whereClauses.push("lesson_id = ?");
      bindings.push(filterLesson);
    }
    if (filterQuery) {
      whereClauses.push("(LOWER(student_name) LIKE ? OR LOWER(student_code) LIKE ?)");
      const likeVal = `%${filterQuery}%`;
      bindings.push(likeVal, likeVal);
    }
    const whereSql = whereClauses.length ? `WHERE ${whereClauses.join(" AND ")}` : "";

    const leaderboardStmt = env.DB.prepare(
      `SELECT
         student_code,
         MAX(student_name) AS student_name,
         SUM(best_score) AS total_score,
         COUNT(DISTINCT CASE WHEN best_score > 0 OR any_completed = 1 THEN lesson_id END) AS lessons_active,
         SUM(any_completed) AS lessons_completed,
         MAX(last_attempt) AS last_active
       FROM (
         SELECT
           student_code,
           student_name,
           lesson_id,
           MAX(score) AS best_score,
           MAX(completed) AS any_completed,
           MAX(created_at) AS last_attempt
         FROM activity_logs
         ${whereSql}
         GROUP BY student_code, lesson_id
       )
       GROUP BY student_code
       ORDER BY total_score DESC, last_active ASC`
    );
    const leaderboardQuery = bindings.length
      ? await leaderboardStmt.bind(...bindings).all()
      : await leaderboardStmt.all();

    const recentStmt = env.DB.prepare(
      `SELECT id, student_code, student_name, lesson_id, score, max_score, completed, created_at
       FROM activity_logs
       ${whereSql}
       ORDER BY id DESC
       LIMIT 30`
    );
    const recentQuery = bindings.length
      ? await recentStmt.bind(...bindings).all()
      : await recentStmt.all();

    const responsesStmt = env.DB.prepare(
      `SELECT id, student_code, student_name, lesson_id, item_id, item_title, item_type,
              response_value, is_correct, points_awarded, max_points, created_at
       FROM question_responses
       ${whereSql}
       ORDER BY id DESC
       LIMIT 100`
    );

    const responsesQuery = bindings.length
      ? await responsesStmt.bind(...bindings).all()
      : await responsesStmt.all();

    return Response.json({
      students: studentsQuery.results || [],
      leaderboard: leaderboardQuery.results || [],
      recentActivity: recentQuery.results || [],
      responses: responsesQuery.results || [],
      updatedAt: new Date().toISOString(),
    });
  } catch (err) {
    return Response.json(
      { error: err.message || "Failed to load scoreboard" },
      { status: 500 }
    );
  }
}
