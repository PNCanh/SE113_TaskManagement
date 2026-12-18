const express = require("express");
const { badRequest, conflict, notFound, unwrap } = require("../utils/http");
const { isUuid, optionalBoolean, optionalString, requireString } = require("../utils/validate");
const { toFeatureFlag } = require("../utils/mappers");
const { assertCan, getProjectAccess } = require("../services/projectAccess");

// Gắn tại /api/projects/:projectId/feature-flags
const router = express.Router({ mergeParams: true });

const COLUMNS = "id, project_id, key, name, description, enabled, created_by, updated_by, created_at, updated_at";
const KEY_RE = /^[a-z0-9][a-z0-9_.-]{0,99}$/;

async function access(req) {
    return getProjectAccess(req, req.params.projectId, { select: "id, archived_at, owner_id" });
}

async function findFlag(req, projectId, idOrKey) {
    let query = req.auth.db.from("project_feature_flags").select(COLUMNS).eq("project_id", projectId).is("deleted_at", null);
    query = isUuid(idOrKey) ? query.eq("id", idOrKey) : query.eq("key", idOrKey);
    const flag = unwrap(await query.maybeSingle());
    if (!flag) throw notFound("Không tìm thấy feature flag.");
    return flag;
}

// GET /api/projects/:projectId/feature-flags  (mọi thành viên)
router.get("/", async (req, res) => {
    const { project } = await access(req);
    const rows = unwrap(
        await req.auth.db.from("project_feature_flags").select(COLUMNS).eq("project_id", project.id).is("deleted_at", null).order("name"),
    );
    res.json({ data: rows.map(toFeatureFlag) });
});

// GET /api/projects/:projectId/feature-flags/:flag  (id hoặc key)
router.get("/:flag", async (req, res) => {
    const { project } = await access(req);
    res.json({ data: toFeatureFlag(await findFlag(req, project.id, req.params.flag)) });
});

/** "Giao diện mới (Beta)" -> "giao-dien-moi-beta" */
function slugifyKey(name) {
    const slug = name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/gi, "d")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 90)
        .replace(/-+$/, "");
    return slug || "flag";
}

// POST /api/projects/:projectId/feature-flags { name, description?, enabled?, key? }  (owner / quản lý)
// key không hiển thị trên UI: nếu không gửi, BE tự sinh từ name (thêm hậu tố -2, -3... khi trùng).
router.post("/", async (req, res) => {
    const projectAccess = await access(req);
    assertCan(projectAccess, "canManage", "Chỉ chủ dự án hoặc quản lý dự án được tạo feature flag.");
    const name = requireString(req.body?.name, "name", { max: 200 });
    const explicitKey = req.body?.key !== undefined && req.body.key !== null && req.body.key !== "";
    const baseKey = explicitKey ? requireString(req.body.key, "key", { max: 100 }).toLowerCase() : slugifyKey(name);
    if (!KEY_RE.test(baseKey)) throw badRequest("key chỉ gồm a-z, 0-9, dấu _ . - và bắt đầu bằng chữ/số.", { field: "key" });

    const row = {
        project_id: projectAccess.project.id,
        name,
        description: optionalString(req.body?.description, "description", { max: 2000 }) ?? "",
        enabled: optionalBoolean(req.body?.enabled, "enabled") ?? false,
        created_by: req.auth.user.id,
        updated_by: req.auth.user.id,
    };

    for (let attempt = 1; attempt <= 50; attempt += 1) {
        const key = attempt === 1 ? baseKey : `${baseKey}-${attempt}`;
        const { data, error } = await req.auth.db
            .from("project_feature_flags")
            .insert({ ...row, key })
            .select(COLUMNS)
            .single();
        if (error?.code === "23505") {
            if (explicitKey) throw conflict("Feature flag với key này đã tồn tại.");
            continue;
        }
        return res.status(201).json({ data: toFeatureFlag(unwrap({ data, error })) });
    }
    throw conflict("Không thể tạo key cho feature flag, vui lòng đổi tên khác.");
});

// PATCH /api/projects/:projectId/feature-flags/:flag { enabled?, name?, description? }  (thành viên trừ viewer)
router.patch("/:flag", async (req, res) => {
    const projectAccess = await access(req);
    assertCan(projectAccess, "canEdit", "Người xem không được sửa feature flag.");
    const flag = await findFlag(req, projectAccess.project.id, req.params.flag);
    const updates = { updated_by: req.auth.user.id };
    const enabled = optionalBoolean(req.body?.enabled, "enabled");
    if (enabled !== undefined) updates.enabled = enabled;
    if (req.body?.name !== undefined) updates.name = requireString(req.body.name, "name", { max: 200 });
    if (req.body?.description !== undefined) updates.description = optionalString(req.body.description, "description", { max: 2000 });
    if (Object.keys(updates).length === 1) throw badRequest("Không có thông tin nào để cập nhật.");

    const row = unwrap(
        await req.auth.db.from("project_feature_flags").update(updates).eq("id", flag.id).select(COLUMNS).single(),
    );
    res.json({ data: toFeatureFlag(row) });
});

// DELETE /api/projects/:projectId/feature-flags/:flag  (owner / quản lý)
// Xóa mềm: flag ẩn khỏi danh sách, công việc đang gắn flag vẫn giữ nguyên (hiển thị tag đã xóa).
router.delete("/:flag", async (req, res) => {
    const projectAccess = await access(req);
    assertCan(projectAccess, "canManage", "Chỉ chủ dự án hoặc quản lý dự án được xóa feature flag.");
    const flag = await findFlag(req, projectAccess.project.id, req.params.flag);
    unwrap(
        await req.auth.db
            .from("project_feature_flags")
            .update({ deleted_at: new Date().toISOString(), deleted_by: req.auth.user.id, updated_by: req.auth.user.id })
            .eq("id", flag.id),
    );
    res.status(204).end();
});

module.exports = router;
