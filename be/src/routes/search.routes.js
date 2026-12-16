const express = require("express");
const { unwrap } = require("../utils/http");
const { searchTerm } = require("../utils/validate");
const { TASK_STATUS, toUserSummary } = require("../utils/mappers");
const { myProjectIds } = require("../services/projectAccess");

const router = express.Router();

// GET /api/search?q=<từ khóa>&limit=5
// Tìm dự án (tên/mô tả), công việc (tên) trong các dự án mình tham gia, và người dùng (tên/email).
router.get("/", async (req, res) => {
    const term = searchTerm(req.query.q);
    const limit = Math.min(10, Math.max(1, Number.parseInt(req.query.limit, 10) || 5));
    if (term.length < 2) return res.json({ data: { projects: [], tasks: [], users: [] } });

    const db = req.auth.db;
    const projectIds = await myProjectIds(req);

    const [projects, tasks, users] = await Promise.all([
        projectIds.length
            ? db
                  .from("projects")
                  .select("id, name, description, archived_at")
                  .in("id", projectIds)
                  .or(`name.ilike.*${term}*,description.ilike.*${term}*`)
                  .order("archived_at", { ascending: true, nullsFirst: true })
                  .order("updated_at", { ascending: false })
                  .limit(limit)
            : { data: [] },
        projectIds.length
            ? db
                  .from("tasks")
                  .select("id, title, status, due_date, project_id, project:projects(name)")
                  .in("project_id", projectIds)
                  .ilike("title", `%${term}%`)
                  .order("updated_at", { ascending: false })
                  .limit(limit)
            : { data: [] },
        db
            .from("profiles")
            .select("id, email, full_name, avatar_url")
            .eq("account_status", "active")
            .or(`email.ilike.*${term}*,full_name.ilike.*${term}*`)
            .order("full_name")
            .limit(limit),
    ]);

    res.json({
        data: {
            projects: unwrap(projects).map((row) => ({
                id: row.id,
                title: row.name,
                description: row.description,
                archived: Boolean(row.archived_at),
            })),
            tasks: unwrap(tasks).map((row) => ({
                id: row.id,
                title: row.title,
                status: TASK_STATUS[row.status] ?? row.status,
                dueDate: row.due_date ?? "",
                projectId: row.project_id,
                projectTitle: row.project?.name ?? "",
            })),
            users: unwrap(users).map(toUserSummary),
        },
    });
});

module.exports = router;
