const express = require("express");
const { notFound, unwrap } = require("../utils/http");
const { isUuid, parsePaging } = require("../utils/validate");
const { toNotification } = require("../utils/mappers");

const router = express.Router();

const COLUMNS = "id, type, title, body, data, read_at, project_id, task_id, created_at";
const REFRESH_INTERVAL_MS = 5 * 60 * 1000;
const lastRefresh = new Map();

/**
 * Sinh thông báo cận hạn / trễ hạn cho user hiện tại (tối đa 5 phút/lần).
 * Thông báo thay đổi task được trigger trong DB tạo ngay khi có thay đổi.
 */
async function refreshDeadlineNotifications(req) {
    const userId = req.auth.user.id;
    const last = lastRefresh.get(userId) ?? 0;
    if (Date.now() - last < REFRESH_INTERVAL_MS) return;
    lastRefresh.set(userId, Date.now());
    const { error } = await req.auth.db.rpc("refresh_my_deadline_notifications");
    if (error) console.warn("[notifications] refresh deadline:", error.message);
}

async function unreadCount(req) {
    const { count, error } = await req.auth.db
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", req.auth.user.id)
        .is("read_at", null);
    if (error) unwrap({ error });
    return count ?? 0;
}

// GET /api/notifications?unread=true&type=&page=&pageSize=
router.get("/", async (req, res) => {
    await refreshDeadlineNotifications(req);
    const { page, pageSize, from, to } = parsePaging(req.query, { defaultSize: 30 });
    let query = req.auth.db
        .from("notifications")
        .select(COLUMNS, { count: "exact" })
        .eq("user_id", req.auth.user.id)
        .order("created_at", { ascending: false });
    if (req.query.unread === "true") query = query.is("read_at", null);
    if (typeof req.query.type === "string" && req.query.type) query = query.eq("type", req.query.type);

    const { data, error, count } = await query.range(from, to);
    if (error) unwrap({ error }, "Không thể tải thông báo.");
    res.json({
        data: data.map(toNotification),
        meta: { page, pageSize, total: count ?? data.length, unreadCount: await unreadCount(req) },
    });
});

// GET /api/notifications/unread-count
router.get("/unread-count", async (req, res) => {
    await refreshDeadlineNotifications(req);
    res.json({ data: { unreadCount: await unreadCount(req) } });
});

// POST /api/notifications/read-all
router.post("/read-all", async (req, res) => {
    unwrap(
        await req.auth.db
            .from("notifications")
            .update({ read_at: new Date().toISOString() })
            .eq("user_id", req.auth.user.id)
            .is("read_at", null),
    );
    res.json({ data: { unreadCount: 0 } });
});

// PATCH /api/notifications/:id/read   (body { read: false } để đánh dấu chưa đọc)
router.patch("/:id/read", async (req, res) => {
    if (!isUuid(req.params.id)) throw notFound("Không tìm thấy thông báo.");
    const read = req.body?.read !== false;
    const row = unwrap(
        await req.auth.db
            .from("notifications")
            .update({ read_at: read ? new Date().toISOString() : null })
            .eq("id", req.params.id)
            .eq("user_id", req.auth.user.id)
            .select(COLUMNS)
            .maybeSingle(),
    );
    if (!row) throw notFound("Không tìm thấy thông báo.");
    res.json({ data: toNotification(row) });
});

// DELETE /api/notifications/:id
router.delete("/:id", async (req, res) => {
    if (!isUuid(req.params.id)) throw notFound("Không tìm thấy thông báo.");
    unwrap(await req.auth.db.from("notifications").delete().eq("id", req.params.id).eq("user_id", req.auth.user.id));
    res.status(204).end();
});

module.exports = router;
