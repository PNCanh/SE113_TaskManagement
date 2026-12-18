// Chuyển dữ liệu DB (snake_case, mã enum tiếng Anh) sang dạng FE đang dùng
// (camelCase, nhãn tiếng Việt). API nhận cả nhãn tiếng Việt lẫn mã enum.

const TASK_STATUS = { todo: "Cần làm", in_progress: "Đang làm", blocked: "Bị chặn", done: "Hoàn thành" };
const TASK_PRIORITY = { low: "Thấp", medium: "Trung bình", high: "Cao", urgent: "Khẩn cấp" };
const SYSTEM_ROLE = { user: "User", admin: "Admin" };
const ACCOUNT_STATUS = { active: "Hoạt động", banned: "Đã khóa", deleted: "Đã xóa" };
const PROJECT_ROLE = { owner: "Chủ dự án", admin: "Quản lý", member: "Thành viên", viewer: "Người xem" };

/** Tạo map đầu vào: chấp nhận cả mã ("todo") lẫn nhãn ("Cần làm"). */
function inputMap(labels) {
    const map = {};
    for (const [code, label] of Object.entries(labels)) {
        map[code] = code;
        map[label] = code;
        map[label.toLowerCase()] = code;
    }
    return map;
}

const INPUT = {
    taskStatus: inputMap(TASK_STATUS),
    taskPriority: inputMap(TASK_PRIORITY),
    systemRole: inputMap(SYSTEM_ROLE),
    accountStatus: inputMap(ACCOUNT_STATUS),
    projectRole: inputMap(PROJECT_ROLE),
};

function toUser(profile) {
    if (!profile) return null;
    return {
        id: profile.id,
        email: profile.email,
        fullName: profile.full_name,
        avatarUrl: profile.avatar_url ?? null,
        role: SYSTEM_ROLE[profile.system_role] ?? profile.system_role,
        roleCode: profile.system_role,
        status: ACCOUNT_STATUS[profile.account_status] ?? profile.account_status,
        statusCode: profile.account_status,
        statusReason: profile.status_reason ?? null,
        authProvider: profile.auth_provider,
        notifyInApp: profile.notify_in_app,
        notifyEmail: profile.notify_email,
        createdAt: profile.created_at,
        updatedAt: profile.updated_at,
    };
}

/** Thông tin tối giản khi hiển thị người khác (thành viên, người được giao). */
function toUserSummary(profile) {
    if (!profile) return null;
    return {
        id: profile.id,
        email: profile.email,
        fullName: profile.full_name,
        avatarUrl: profile.avatar_url ?? null,
    };
}

function toMember(row) {
    return {
        ...toUserSummary(row.profile),
        id: row.user_id,
        role: row.role,
        roleLabel: PROJECT_ROLE[row.role] ?? row.role,
        joinedAt: row.created_at,
    };
}

function toProject(row, { userId, taskStats } = {}) {
    const memberRows = row.project_members ?? [];
    const members = memberRows.map(toMember);
    const ownerMember = members.find((member) => member.id === row.owner_id);
    const stats = taskStats ?? { total: 0, done: 0 };
    const myRow = memberRows.find((member) => member.user_id === userId);
    return {
        id: row.id,
        title: row.name,
        description: row.description,
        ownerId: row.owner_id,
        owner: ownerMember?.fullName ?? null,
        members: members.map((member) => member.fullName),
        memberList: members,
        myRole: myRow?.role ?? null,
        startDate: row.start_date,
        endDate: row.end_date,
        archived: Boolean(row.archived_at),
        archivedAt: row.archived_at,
        totalTasks: stats.total,
        completedTasks: stats.done,
        tasksCount: `${stats.done}/${stats.total} công việc`,
        progress: stats.total ? Math.round((stats.done / stats.total) * 100) : 0,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

function toTodo(row) {
    return { id: row.id, content: row.content, isDone: row.is_done, position: row.position };
}

function toTask(row) {
    const assigneeList = (row.task_assignees ?? []).map((item) => toUserSummary(item.profile)).filter(Boolean);
    const names = assigneeList.map((user) => user.fullName);
    const todos = (row.task_todos ?? []).slice().sort((a, b) => a.position - b.position).map(toTodo);
    return {
        id: row.id,
        projectId: row.project_id,
        projectTitle: row.project?.name ?? undefined,
        title: row.title,
        description: row.description,
        status: TASK_STATUS[row.status] ?? row.status,
        statusCode: row.status,
        priority: TASK_PRIORITY[row.priority] ?? row.priority,
        priorityCode: row.priority,
        dueDate: row.due_date ?? "",
        completedAt: row.completed_at,
        assignee: names.join(", "),
        assignees: names,
        assigneeIds: assigneeList.map((user) => user.id),
        assigneeList,
        createdById: row.created_by,
        createdBy: row.creator?.full_name ?? undefined,
        todos,
        // Chỉ trả tên + trạng thái, không trả key (key chỉ dùng trong CSDL / tích hợp)
        featureFlagId: row.feature_flag_id ?? null,
        featureFlag: row.feature_flag
            ? {
                  id: row.feature_flag.id,
                  name: row.feature_flag.name,
                  enabled: row.feature_flag.enabled,
                  deleted: Boolean(row.feature_flag.deleted_at),
              }
            : null,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

function relativeTime(iso, now = Date.now()) {
    const diff = Math.max(0, now - new Date(iso).getTime());
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return "Vừa xong";
    if (minutes < 60) return `${minutes} phút trước`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} giờ trước`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days} ngày trước`;
    return new Date(iso).toLocaleDateString("vi-VN");
}

function toNotification(row) {
    return {
        id: row.id,
        type: row.type,
        title: row.title,
        body: row.body,
        time: relativeTime(row.created_at),
        read: Boolean(row.read_at),
        readAt: row.read_at,
        projectId: row.project_id,
        taskId: row.task_id,
        data: row.data,
        createdAt: row.created_at,
    };
}

function toFeatureFlag(row) {
    return {
        id: row.id,
        projectId: row.project_id,
        key: row.key,
        name: row.name,
        description: row.description,
        enabled: row.enabled,
        createdBy: row.created_by,
        updatedBy: row.updated_by,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
    };
}

module.exports = {
    TASK_STATUS,
    TASK_PRIORITY,
    SYSTEM_ROLE,
    ACCOUNT_STATUS,
    PROJECT_ROLE,
    INPUT,
    toUser,
    toUserSummary,
    toMember,
    toProject,
    toTask,
    toTodo,
    toNotification,
    toFeatureFlag,
};
