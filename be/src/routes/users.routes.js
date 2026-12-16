const express = require("express");
const { unwrap } = require("../utils/http");
const { isUuid, searchTerm } = require("../utils/validate");
const { toUserSummary } = require("../utils/mappers");

const router = express.Router();

// GET /api/users/search?q=<email hoặc tên>&projectId=<loại trừ thành viên đã có>&limit=10
router.get("/search", async (req, res) => {
    const term = searchTerm(req.query.q);
    if (term.length < 2) return res.json({ data: [] });
    const limit = Math.min(20, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));

    let query = req.auth.db
        .from("profiles")
        .select("id, email, full_name, avatar_url")
        .eq("account_status", "active")
        .or(`email.ilike.*${term}*,full_name.ilike.*${term}*`)
        .order("full_name")
        .limit(limit + 50);

    const rows = unwrap(await query, "Không thể tìm kiếm tài khoản.");

    let excluded = new Set();
    if (isUuid(req.query.projectId)) {
        const members = unwrap(
            await req.auth.db.from("project_members").select("user_id").eq("project_id", req.query.projectId),
        );
        excluded = new Set(members.map((member) => member.user_id));
    }

    res.json({ data: rows.filter((row) => !excluded.has(row.id)).slice(0, limit).map(toUserSummary) });
});

module.exports = router;
