const { badRequest, forbidden, notFound, unwrap } = require("../utils/http");
const { isEmail, isUuid } = require("../utils/validate");

const PROFILE_SUMMARY = "id, email, full_name, avatar_url";

const PROJECT_SELECT = `id, name, description, owner_id, start_date, end_date, archived_at, created_at, updated_at,
    project_members(user_id, role, created_at, profile:profiles(${PROFILE_SUMMARY}))`;

const TASK_SELECT = `id, project_id, title, description, status, priority, due_date, completed_at, created_by, created_at, updated_at,
    feature_flag_id,
    feature_flag:project_feature_flags!tasks_feature_flag_fkey(id, name, enabled, deleted_at),
    creator:profiles!tasks_created_by_fkey(full_name),
    project:projects(name),
    task_assignees(user_id, profile:profiles!task_assignees_user_id_fkey(${PROFILE_SUMMARY})),
    task_todos(id, content, is_done, position)`;

/**
 * Đọc project và quyền của user hiện tại trong project đó.
 *   canView   — thành viên bất kỳ / admin hệ thống
 *   canEdit   — owner, admin, member (tạo/sửa task, sửa feature flag)
 *   canManage — owner, admin dự án (sửa project, quản lý thành viên)
 */
async function getProjectAccess(req, projectId, { select = PROJECT_SELECT } = {}) {
    if (!isUuid(projectId)) throw notFound("Không tìm thấy dự án.");
    const project = unwrap(await req.auth.db.from("projects").select(select).eq("id", projectId).maybeSingle());
    if (!project) throw notFound("Không tìm thấy dự án.");

    const isSystemAdmin = req.auth.profile.system_role === "admin";
    let role = project.project_members?.find((member) => member.user_id === req.auth.user.id)?.role;
    if (role === undefined && !project.project_members) {
        const row = unwrap(
            await req.auth.db
                .from("project_members")
                .select("role")
                .eq("project_id", projectId)
                .eq("user_id", req.auth.user.id)
                .maybeSingle(),
        );
        role = row?.role;
    }
    role = role ?? null;
    return {
        project,
        role,
        isSystemAdmin,
        isOwner: role === "owner",
        canView: true,
        canEdit: isSystemAdmin || ["owner", "admin", "member"].includes(role),
        canManage: isSystemAdmin || ["owner", "admin"].includes(role),
    };
}

function assertCan(access, permission, message) {
    if (!access[permission]) throw forbidden(message);
}

/** ID các project mà user là thành viên. */
async function myProjectIds(req) {
    const rows = unwrap(await req.auth.db.from("project_members").select("project_id").eq("user_id", req.auth.user.id));
    return rows.map((row) => row.project_id);
}

/** Đếm task / task hoàn thành theo project. */
async function taskStats(req, projectIds) {
    const stats = new Map(projectIds.map((id) => [id, { total: 0, done: 0 }]));
    if (!projectIds.length) return stats;
    const rows = unwrap(await req.auth.db.from("tasks").select("project_id, status").in("project_id", projectIds));
    for (const row of rows) {
        const entry = stats.get(row.project_id);
        if (!entry) continue;
        entry.total += 1;
        if (row.status === "done") entry.done += 1;
    }
    return stats;
}

/**
 * Chuyển danh sách người dùng (uuid hoặc email) thành user id, bắt buộc là thành viên project.
 */
async function resolveProjectMembers(req, projectId, refs, field = "assigneeIds") {
    if (refs === undefined) return undefined;
    if (!Array.isArray(refs)) throw badRequest(`"${field}" phải là mảng.`, { field });
    const wanted = [...new Set(refs.map((ref) => (typeof ref === "string" ? ref.trim() : ref)).filter(Boolean))];
    if (!wanted.length) return [];
    if (wanted.some((ref) => !isUuid(ref) && !isEmail(ref))) {
        throw badRequest(`"${field}" chỉ chứa id hoặc email người dùng.`, { field });
    }

    const members = unwrap(
        await req.auth.db
            .from("project_members")
            .select("user_id, profile:profiles(id, email)")
            .eq("project_id", projectId),
    );
    const byKey = new Map();
    for (const member of members) {
        byKey.set(member.user_id, member.user_id);
        if (member.profile?.email) byKey.set(member.profile.email.toLowerCase(), member.user_id);
    }
    const ids = [];
    for (const ref of wanted) {
        const id = byKey.get(isUuid(ref) ? ref : ref.toLowerCase());
        if (!id) throw badRequest(`Người dùng "${ref}" không phải thành viên dự án.`, { field });
        ids.push(id);
    }
    return [...new Set(ids)];
}

module.exports = {
    PROFILE_SUMMARY,
    PROJECT_SELECT,
    TASK_SELECT,
    getProjectAccess,
    assertCan,
    myProjectIds,
    taskStats,
    resolveProjectMembers,
};
