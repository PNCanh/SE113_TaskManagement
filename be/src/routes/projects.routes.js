const express = require("express");
const { badRequest, forbidden, notFound, unwrap, conflict } = require("../utils/http");
const { isEmail, isUuid, mapEnum, optionalBoolean, optionalDate, optionalString, requireString, searchTerm } = require("../utils/validate");
const { INPUT, toMember, toProject, toTask } = require("../utils/mappers");
const {
    PROFILE_SUMMARY,
    PROJECT_SELECT,
    TASK_SELECT,
    assertCan,
    getProjectAccess,
    myProjectIds,
    taskStats,
} = require("../services/projectAccess");
const { createTaskInProject } = require("../services/taskService");

const router = express.Router();

async function loadProject(req, projectId) {
    const access = await getProjectAccess(req, projectId);
    const stats = await taskStats(req, [projectId]);
    return toProject(access.project, { userId: req.auth.user.id, taskStats: stats.get(projectId) });
}

function readProjectInput(body, { partial }) {
    const input = {};
    if (!partial || body.title !== undefined) input.name = requireString(body.title, "title", { max: 200 });
    if (!partial || body.description !== undefined) input.description = optionalString(body.description, "description") ?? "";
    const startDate = optionalDate(body.startDate, "startDate");
    const endDate = optionalDate(body.endDate, "endDate");
    if (startDate !== undefined) input.start_date = startDate;
    if (endDate !== undefined) input.end_date = endDate;
    if (input.start_date && input.end_date && input.end_date < input.start_date) {
        throw badRequest("Ngày kết thúc phải sau ngày bắt đầu.", { field: "endDate" });
    }
    return input;
}

/** Tìm user đang hoạt động theo id hoặc email. */
async function findActiveUser(req, ref) {
    let query = req.auth.db.from("profiles").select(`${PROFILE_SUMMARY}, account_status`);
    if (isUuid(ref)) query = query.eq("id", ref);
    else if (isEmail(ref)) query = query.ilike("email", ref.trim());
    else throw badRequest("Cần userId hoặc email hợp lệ.", { field: "userId" });
    const user = unwrap(await query.maybeSingle());
    if (!user || user.account_status !== "active") throw notFound("Không tìm thấy tài khoản đang hoạt động.");
    return user;
}

// ---------------------------------------------------------------- Projects

// GET /api/projects?archived=false|true|all&q=&scope=mine|all
router.get("/", async (req, res) => {
    const isAdmin = req.auth.profile.system_role === "admin";
    let query = req.auth.db.from("projects").select(PROJECT_SELECT).order("created_at", { ascending: false });

    if (!(isAdmin && req.query.scope === "all")) {
        const ids = await myProjectIds(req);
        if (!ids.length) return res.json({ data: [] });
        query = query.in("id", ids);
    }
    const archived = req.query.archived ?? "false";
    if (archived === "false") query = query.is("archived_at", null);
    else if (archived === "true") query = query.not("archived_at", "is", null);
    const term = searchTerm(req.query.q);
    if (term) query = query.or(`name.ilike.*${term}*,description.ilike.*${term}*`);

    const rows = unwrap(await query, "Không thể tải danh sách dự án.");
    const stats = await taskStats(req, rows.map((row) => row.id));
    res.json({ data: rows.map((row) => toProject(row, { userId: req.auth.user.id, taskStats: stats.get(row.id) })) });
});

// POST /api/projects { title, description, startDate?, endDate?, members?: [userId|email] }
router.post("/", async (req, res) => {
    const body = req.body ?? {};
    const input = readProjectInput(body, { partial: false });
    const memberRefs = body.memberIds ?? body.members;
    if (memberRefs !== undefined && !Array.isArray(memberRefs)) throw badRequest('"members" phải là mảng.', { field: "members" });

    // Kiểm tra thành viên trước khi tạo để không tạo project dở dang
    const memberIds = new Set();
    for (const ref of memberRefs ?? []) {
        const user = await findActiveUser(req, ref);
        if (user.id !== req.auth.user.id) memberIds.add(user.id);
    }

    const project = unwrap(
        await req.auth.db.from("projects").insert({ ...input, owner_id: req.auth.user.id }).select("id").single(),
        "Không thể tạo dự án.",
    );
    if (memberIds.size) {
        unwrap(
            await req.auth.db
                .from("project_members")
                .insert([...memberIds].map((userId) => ({ project_id: project.id, user_id: userId, role: "member" }))),
            "Đã tạo dự án nhưng không thể thêm thành viên.",
        );
    }
    res.status(201).json({ data: await loadProject(req, project.id) });
});

// GET /api/projects/:projectId  (kèm danh sách task chi tiết)
router.get("/:projectId", async (req, res) => {
    const access = await getProjectAccess(req, req.params.projectId);
    const tasks = unwrap(
        await req.auth.db
            .from("tasks")
            .select(TASK_SELECT)
            .eq("project_id", access.project.id)
            .order("due_date", { ascending: true, nullsFirst: false })
            .order("created_at", { ascending: false }),
    );
    const done = tasks.filter((task) => task.status === "done").length;
    res.json({
        data: {
            ...toProject(access.project, { userId: req.auth.user.id, taskStats: { total: tasks.length, done } }),
            permissions: { canEdit: access.canEdit, canManage: access.canManage, canDelete: access.isOwner || access.isSystemAdmin },
            tasks: tasks.map(toTask),
        },
    });
});

// PATCH /api/projects/:projectId { title?, description?, startDate?, endDate?, archived? }
router.patch("/:projectId", async (req, res) => {
    const access = await getProjectAccess(req, req.params.projectId);
    assertCan(access, "canManage", "Chỉ chủ dự án hoặc quản lý dự án được sửa dự án.");
    const body = req.body ?? {};
    const input = readProjectInput(body, { partial: true });

    const start = input.start_date !== undefined ? input.start_date : access.project.start_date;
    const end = input.end_date !== undefined ? input.end_date : access.project.end_date;
    if (start && end && end < start) throw badRequest("Ngày kết thúc phải sau ngày bắt đầu.", { field: "endDate" });

    const archived = optionalBoolean(body.archived, "archived");
    if (archived !== undefined) input.archived_at = archived ? access.project.archived_at ?? new Date().toISOString() : null;
    if (!Object.keys(input).length) throw badRequest("Không có thông tin nào để cập nhật.");

    unwrap(await req.auth.db.from("projects").update(input).eq("id", access.project.id), "Không thể cập nhật dự án.");
    res.json({ data: await loadProject(req, access.project.id) });
});

// POST /api/projects/:projectId/archive  |  /unarchive
for (const [path, archived] of [["archive", true], ["unarchive", false]]) {
    router.post(`/:projectId/${path}`, async (req, res) => {
        const access = await getProjectAccess(req, req.params.projectId);
        assertCan(access, "canManage", "Chỉ chủ dự án hoặc quản lý dự án được lưu trữ dự án.");
        unwrap(
            await req.auth.db
                .from("projects")
                .update({ archived_at: archived ? new Date().toISOString() : null })
                .eq("id", access.project.id),
        );
        res.json({ data: await loadProject(req, access.project.id) });
    });
}

// DELETE /api/projects/:projectId
router.delete("/:projectId", async (req, res) => {
    const access = await getProjectAccess(req, req.params.projectId);
    if (!access.isOwner && !access.isSystemAdmin) throw forbidden("Chỉ chủ dự án được xóa dự án.");
    unwrap(await req.auth.db.from("projects").delete().eq("id", access.project.id), "Không thể xóa dự án.");
    res.status(204).end();
});

// ---------------------------------------------------------------- Members

// GET /api/projects/:projectId/members
router.get("/:projectId/members", async (req, res) => {
    const access = await getProjectAccess(req, req.params.projectId);
    res.json({ data: (access.project.project_members ?? []).map(toMember) });
});

// POST /api/projects/:projectId/members { userId | email, role? }
router.post("/:projectId/members", async (req, res) => {
    const access = await getProjectAccess(req, req.params.projectId);
    assertCan(access, "canManage", "Chỉ chủ dự án hoặc quản lý dự án được thêm thành viên.");
    const role = mapEnum(req.body?.role ?? "member", INPUT.projectRole, "role");
    if (role === "owner") throw badRequest("Không thể thêm thành viên với vai trò chủ dự án.", { field: "role" });

    const user = await findActiveUser(req, req.body?.userId ?? req.body?.email);
    if (access.project.project_members?.some((member) => member.user_id === user.id)) {
        throw conflict("Người dùng đã là thành viên dự án.");
    }
    unwrap(
        await req.auth.db.from("project_members").insert({ project_id: access.project.id, user_id: user.id, role }),
        "Không thể thêm thành viên.",
    );
    const updated = await getProjectAccess(req, access.project.id);
    res.status(201).json({ data: (updated.project.project_members ?? []).map(toMember) });
});

// PATCH /api/projects/:projectId/members/:userId { role }
router.patch("/:projectId/members/:userId", async (req, res) => {
    const access = await getProjectAccess(req, req.params.projectId);
    assertCan(access, "canManage", "Chỉ chủ dự án hoặc quản lý dự án được đổi vai trò.");
    const member = access.project.project_members?.find((item) => item.user_id === req.params.userId);
    if (!member) throw notFound("Không tìm thấy thành viên.");
    if (member.role === "owner") throw forbidden("Không thể đổi vai trò của chủ dự án.");
    const role = mapEnum(req.body?.role, INPUT.projectRole, "role");
    if (role === "owner") throw badRequest("Không thể chuyển thành chủ dự án.", { field: "role" });

    unwrap(
        await req.auth.db
            .from("project_members")
            .update({ role })
            .eq("project_id", access.project.id)
            .eq("user_id", member.user_id),
    );
    const updated = await getProjectAccess(req, access.project.id);
    res.json({ data: (updated.project.project_members ?? []).map(toMember) });
});

// DELETE /api/projects/:projectId/members/:userId  (quản lý xóa người khác, hoặc tự rời dự án)
router.delete("/:projectId/members/:userId", async (req, res) => {
    const access = await getProjectAccess(req, req.params.projectId);
    const member = access.project.project_members?.find((item) => item.user_id === req.params.userId);
    if (!member) throw notFound("Không tìm thấy thành viên.");
    if (member.role === "owner") throw forbidden("Không thể xóa chủ dự án khỏi dự án.");
    if (member.user_id !== req.auth.user.id) assertCan(access, "canManage", "Chỉ chủ dự án hoặc quản lý dự án được xóa thành viên.");

    // Gỡ người này khỏi các task trong dự án
    const taskIds = unwrap(await req.auth.db.from("tasks").select("id").eq("project_id", access.project.id)).map((t) => t.id);
    if (taskIds.length) {
        unwrap(await req.auth.db.from("task_assignees").delete().eq("user_id", member.user_id).in("task_id", taskIds));
    }
    unwrap(
        await req.auth.db
            .from("project_members")
            .delete()
            .eq("project_id", access.project.id)
            .eq("user_id", member.user_id),
    );
    res.status(204).end();
});

// ---------------------------------------------------------------- Tasks của project

// GET /api/projects/:projectId/tasks -> chuyển sang /api/tasks?projectId=
router.get("/:projectId/tasks", async (req, res) => {
    const access = await getProjectAccess(req, req.params.projectId);
    const tasks = unwrap(
        await req.auth.db
            .from("tasks")
            .select(TASK_SELECT)
            .eq("project_id", access.project.id)
            .order("due_date", { ascending: true, nullsFirst: false }),
    );
    res.json({ data: tasks.map(toTask) });
});

// POST /api/projects/:projectId/tasks { title, description, status?, priority, dueDate, assigneeIds?, todos? }
router.post("/:projectId/tasks", async (req, res) => {
    const access = await getProjectAccess(req, req.params.projectId);
    assertCan(access, "canEdit", "Bạn chỉ có quyền xem trong dự án này.");
    if (access.project.archived_at) throw badRequest("Dự án đã lưu trữ, không thể thêm công việc.");
    res.status(201).json({ data: await createTaskInProject(req, access.project.id, req.body ?? {}) });
});

module.exports = router;
