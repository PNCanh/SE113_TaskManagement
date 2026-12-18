const express = require("express");
const { badRequest, forbidden, notFound, unwrap } = require("../utils/http");
const { isUuid, mapEnum, optionalBoolean, parsePaging, requireString, searchTerm } = require("../utils/validate");
const { INPUT, toTask, toTodo } = require("../utils/mappers");
const { TASK_SELECT, assertCan, getProjectAccess, myProjectIds, resolveProjectMembers } = require("../services/projectAccess");
const { getTask, readTaskInput, resolveFeatureFlag, setAssignees } = require("../services/taskService");

const router = express.Router();

/** Ngày hiện tại theo giờ Việt Nam, dạng YYYY-MM-DD. */
function todayVN(offsetDays = 0) {
    const date = new Date(Date.now() + offsetDays * 86400000);
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(date);
}

const intersect = (a, b) => (a === null ? b : a.filter((id) => b.includes(id)));

async function loadTaskAccess(req, taskId) {
    const task = await getTask(req, taskId);
    const access = await getProjectAccess(req, task.project_id, { select: "id, archived_at, owner_id" });
    return { task, access };
}

// GET /api/tasks?projectId=&status=&priority=&assigneeId=&mine=true&due=overdue|upcoming|today&q=&sort=due|priority|status|created&page=&pageSize=
router.get("/", async (req, res) => {
    const { page, pageSize, from, to } = parsePaging(req.query, { defaultSize: 20 });
    const isAdmin = req.auth.profile.system_role === "admin";
    const userId = req.auth.user.id;

    let query = req.auth.db.from("tasks").select(TASK_SELECT, { count: "exact" });

    if (req.query.projectId && req.query.projectId !== "all") {
        if (!isUuid(req.query.projectId)) throw badRequest("projectId không hợp lệ.");
        query = query.eq("project_id", req.query.projectId);
    } else if (!(isAdmin && req.query.scope === "all")) {
        let ids = await myProjectIds(req);
        if (req.query.includeArchived !== "true" && ids.length) {
            const active = unwrap(await req.auth.db.from("projects").select("id").in("id", ids).is("archived_at", null));
            ids = active.map((row) => row.id);
        }
        if (!ids.length) return res.json({ data: [], meta: { page, pageSize, total: 0, pageCount: 1 } });
        query = query.in("project_id", ids);
    }

    const status = req.query.status === "all" ? undefined : mapEnum(req.query.status, INPUT.taskStatus, "status", { optional: true });
    if (status) query = query.eq("status", status);
    const priority = req.query.priority === "all" ? undefined : mapEnum(req.query.priority, INPUT.taskPriority, "priority", { optional: true });
    if (priority) query = query.eq("priority", priority);

    // Lọc theo người được giao / "của tôi" bằng tập id task
    let taskIds = null;
    if (req.query.assigneeId && req.query.assigneeId !== "all") {
        if (!isUuid(req.query.assigneeId)) throw badRequest("assigneeId không hợp lệ.");
        const rows = unwrap(await req.auth.db.from("task_assignees").select("task_id").eq("user_id", req.query.assigneeId));
        taskIds = intersect(taskIds, rows.map((row) => row.task_id));
    }
    if (req.query.mine === "true") {
        const assigned = unwrap(await req.auth.db.from("task_assignees").select("task_id").eq("user_id", userId));
        const created = unwrap(await req.auth.db.from("tasks").select("id").eq("created_by", userId));
        taskIds = intersect(taskIds, [...new Set([...assigned.map((r) => r.task_id), ...created.map((r) => r.id)])]);
    }
    if (taskIds !== null) {
        if (!taskIds.length) return res.json({ data: [], meta: { page, pageSize, total: 0, pageCount: 1 } });
        query = query.in("id", taskIds);
    }

    const today = todayVN();
    if (req.query.due === "overdue") query = query.lt("due_date", today).neq("status", "done");
    else if (req.query.due === "today") query = query.eq("due_date", today);
    else if (req.query.due === "upcoming") query = query.gte("due_date", today).lte("due_date", todayVN(7));

    const term = searchTerm(req.query.q);
    if (term) query = query.or(`title.ilike.*${term}*,description.ilike.*${term}*`);

    if (req.query.sort === "priority") query = query.order("priority", { ascending: false });
    else if (req.query.sort === "status") query = query.order("status", { ascending: true });
    else if (req.query.sort === "created") query = query.order("created_at", { ascending: false });
    query = query.order("due_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false });

    const { data, error, count } = await query.range(from, to);
    if (error) unwrap({ error }, "Không thể tải danh sách công việc.");
    const total = count ?? data.length;
    res.json({ data: data.map(toTask), meta: { page, pageSize, total, pageCount: Math.max(1, Math.ceil(total / pageSize)) } });
});

// GET /api/tasks/:taskId
router.get("/:taskId", async (req, res) => {
    const { task, access } = await loadTaskAccess(req, req.params.taskId);
    res.json({ data: { ...toTask(task), permissions: { canEdit: access.canEdit, canDelete: access.canManage || (access.canEdit && task.created_by === req.auth.user.id) } } });
});

// PATCH /api/tasks/:taskId { title?, description?, status?, priority?, dueDate?, assigneeIds?, featureFlagId? }
router.patch("/:taskId", async (req, res) => {
    const { task, access } = await loadTaskAccess(req, req.params.taskId);
    assertCan(access, "canEdit", "Bạn chỉ có quyền xem trong dự án này.");
    const body = req.body ?? {};
    const input = readTaskInput(body, { partial: true });
    const assigneeIds = await resolveProjectMembers(req, task.project_id, body.assigneeIds ?? body.assignees);
    const featureFlagId = await resolveFeatureFlag(req, task.project_id, body.featureFlagId, task.feature_flag_id);
    if (featureFlagId !== undefined) input.feature_flag_id = featureFlagId;
    if (!Object.keys(input).length && assigneeIds === undefined) throw badRequest("Không có thông tin nào để cập nhật.");

    if (Object.keys(input).length) {
        unwrap(await req.auth.db.from("tasks").update(input).eq("id", task.id), "Không thể cập nhật công việc.");
    }
    if (assigneeIds !== undefined) {
        await setAssignees(req, task.id, assigneeIds, (task.task_assignees ?? []).map((item) => item.user_id));
    }
    res.json({ data: toTask(await getTask(req, task.id)) });
});

// DELETE /api/tasks/:taskId
router.delete("/:taskId", async (req, res) => {
    const { task, access } = await loadTaskAccess(req, req.params.taskId);
    const canDelete = access.canManage || (access.canEdit && task.created_by === req.auth.user.id);
    if (!canDelete) throw forbidden("Chỉ người tạo hoặc quản lý dự án được xóa công việc.");
    unwrap(await req.auth.db.from("tasks").delete().eq("id", task.id), "Không thể xóa công việc.");
    res.status(204).end();
});

// ---------------------------------------------------------------- Todo (checklist)

// POST /api/tasks/:taskId/todos { content }
router.post("/:taskId/todos", async (req, res) => {
    const { task, access } = await loadTaskAccess(req, req.params.taskId);
    assertCan(access, "canEdit", "Bạn chỉ có quyền xem trong dự án này.");
    const content = requireString(req.body?.content, "content", { max: 500 });
    const position = (task.task_todos ?? []).reduce((max, todo) => Math.max(max, todo.position + 1), 0);
    const todo = unwrap(
        await req.auth.db.from("task_todos").insert({ task_id: task.id, content, position }).select("id, content, is_done, position").single(),
    );
    res.status(201).json({ data: toTodo(todo) });
});

// PATCH /api/tasks/:taskId/todos/:todoId { content?, isDone?, position? }
router.patch("/:taskId/todos/:todoId", async (req, res) => {
    const { task, access } = await loadTaskAccess(req, req.params.taskId);
    assertCan(access, "canEdit", "Bạn chỉ có quyền xem trong dự án này.");
    if (!(task.task_todos ?? []).some((todo) => todo.id === req.params.todoId)) throw notFound("Không tìm thấy mục checklist.");
    const updates = {};
    if (req.body?.content !== undefined) updates.content = requireString(req.body.content, "content", { max: 500 });
    const isDone = optionalBoolean(req.body?.isDone, "isDone");
    if (isDone !== undefined) updates.is_done = isDone;
    if (req.body?.position !== undefined) {
        if (!Number.isInteger(req.body.position) || req.body.position < 0) throw badRequest("position không hợp lệ.");
        updates.position = req.body.position;
    }
    if (!Object.keys(updates).length) throw badRequest("Không có thông tin nào để cập nhật.");
    const todo = unwrap(
        await req.auth.db.from("task_todos").update(updates).eq("id", req.params.todoId).select("id, content, is_done, position").single(),
    );
    res.json({ data: toTodo(todo) });
});

// DELETE /api/tasks/:taskId/todos/:todoId
router.delete("/:taskId/todos/:todoId", async (req, res) => {
    const { task, access } = await loadTaskAccess(req, req.params.taskId);
    assertCan(access, "canEdit", "Bạn chỉ có quyền xem trong dự án này.");
    if (!(task.task_todos ?? []).some((todo) => todo.id === req.params.todoId)) throw notFound("Không tìm thấy mục checklist.");
    unwrap(await req.auth.db.from("task_todos").delete().eq("id", req.params.todoId));
    res.status(204).end();
});

module.exports = router;
