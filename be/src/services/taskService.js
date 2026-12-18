const { badRequest, notFound, unwrap } = require("../utils/http");
const { isUuid, mapEnum, optionalDate, optionalString, requireString } = require("../utils/validate");
const { INPUT, toTask } = require("../utils/mappers");
const { TASK_SELECT, resolveProjectMembers } = require("./projectAccess");

/** Đọc các trường task từ body. `partial` = PATCH. */
function readTaskInput(body, { partial }) {
    const input = {};
    if (!partial || body.title !== undefined) input.title = requireString(body.title, "title", { max: 300 });
    if (body.description !== undefined || !partial) input.description = optionalString(body.description, "description") ?? "";
    const status = mapEnum(body.status, INPUT.taskStatus, "status", { optional: true });
    if (status) input.status = status;
    const priority = mapEnum(body.priority, INPUT.taskPriority, "priority", { optional: true });
    if (priority) input.priority = priority;
    const dueDate = optionalDate(body.dueDate, "dueDate");
    if (dueDate !== undefined) input.due_date = dueDate;
    return input;
}

function readTodoContents(todos) {
    if (todos === undefined) return [];
    if (!Array.isArray(todos)) throw badRequest('"todos" phải là mảng.', { field: "todos" });
    return todos
        .map((todo) => (typeof todo === "string" ? todo : todo?.content))
        .filter((content) => typeof content === "string" && content.trim())
        .map((content) => content.trim().slice(0, 500));
}

/**
 * Đọc featureFlagId từ body và kiểm tra flag thuộc project.
 * Không cho chọn flag đang tắt / đã xóa, trừ khi task đã gắn sẵn flag đó (`currentFlagId`).
 * Trả về undefined (không đổi), null (gỡ flag) hoặc id flag.
 */
async function resolveFeatureFlag(req, projectId, value, currentFlagId = null) {
    if (value === undefined) return undefined;
    if (value === null || value === "") return null;
    if (!isUuid(value)) throw badRequest("Feature flag không hợp lệ.", { field: "featureFlagId" });
    if (value === currentFlagId) return value;
    const flag = unwrap(
        await req.auth.db
            .from("project_feature_flags")
            .select("id, enabled")
            .eq("project_id", projectId)
            .eq("id", value)
            .is("deleted_at", null)
            .maybeSingle(),
    );
    if (!flag) throw badRequest("Feature flag không thuộc dự án này.", { field: "featureFlagId" });
    if (!flag.enabled) throw badRequest("Feature flag đang tắt, không thể chọn.", { field: "featureFlagId" });
    return flag.id;
}

async function getTask(req, taskId) {
    if (!isUuid(taskId)) throw notFound("Không tìm thấy công việc.");
    const task = unwrap(await req.auth.db.from("tasks").select(TASK_SELECT).eq("id", taskId).maybeSingle());
    if (!task) throw notFound("Không tìm thấy công việc.");
    return task;
}

async function setAssignees(req, taskId, nextIds, currentIds = []) {
    const toAdd = nextIds.filter((id) => !currentIds.includes(id));
    const toRemove = currentIds.filter((id) => !nextIds.includes(id));
    if (toRemove.length) {
        unwrap(await req.auth.db.from("task_assignees").delete().eq("task_id", taskId).in("user_id", toRemove));
    }
    if (toAdd.length) {
        unwrap(
            await req.auth.db
                .from("task_assignees")
                .insert(toAdd.map((userId) => ({ task_id: taskId, user_id: userId, assigned_by: req.auth.user.id }))),
            "Không thể giao việc.",
        );
    }
}

async function createTaskInProject(req, projectId, body) {
    const input = readTaskInput(body, { partial: false });
    const assigneeIds = (await resolveProjectMembers(req, projectId, body.assigneeIds ?? body.assignees)) ?? [];
    const todos = readTodoContents(body.todos);
    const featureFlagId = (await resolveFeatureFlag(req, projectId, body.featureFlagId)) ?? null;

    const created = unwrap(
        await req.auth.db
            .from("tasks")
            .insert({ ...input, project_id: projectId, feature_flag_id: featureFlagId })
            .select("id")
            .single(),
        "Không thể tạo công việc.",
    );
    await setAssignees(req, created.id, assigneeIds);
    if (todos.length) {
        unwrap(
            await req.auth.db
                .from("task_todos")
                .insert(todos.map((content, position) => ({ task_id: created.id, content, position }))),
        );
    }
    return toTask(await getTask(req, created.id));
}

module.exports = { readTaskInput, readTodoContents, resolveFeatureFlag, getTask, setAssignees, createTaskInProject };
