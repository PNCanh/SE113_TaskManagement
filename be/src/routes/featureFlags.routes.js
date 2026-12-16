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
    let query = req.auth.db.from("project_feature_flags").select(COLUMNS).eq("project_id", projectId);
    query = isUuid(idOrKey) ? query.eq("id", idOrKey) : query.eq("key", idOrKey);
    const flag = unwrap(await query.maybeSingle());
    if (!flag) throw notFound("Không tìm thấy feature flag.");
    return flag;
}

// GET /api/projects/:projectId/feature-flags  (mọi thành viên)
router.get("/", async (req, res) => {
    const { project } = await access(req);
    const rows = unwrap(
        await req.auth.db.from("project_feature_flags").select(COLUMNS).eq("project_id", project.id).order("key"),
    );
    res.json({ data: rows.map(toFeatureFlag) });
});

// GET /api/projects/:projectId/feature-flags/:flag  (id hoặc key)
router.get("/:flag", async (req, res) => {
    const { project } = await access(req);
    res.json({ data: toFeatureFlag(await findFlag(req, project.id, req.params.flag)) });
});

// POST /api/projects/:projectId/feature-flags { key, name?, description?, enabled? }  (owner / quản lý)
router.post("/", async (req, res) => {
    const projectAccess = await access(req);
    assertCan(projectAccess, "canManage", "Chỉ chủ dự án hoặc quản lý dự án được tạo feature flag.");
    const key = requireString(req.body?.key, "key", { max: 100 }).toLowerCase();
    if (!KEY_RE.test(key)) throw badRequest("key chỉ gồm a-z, 0-9, dấu _ . - và bắt đầu bằng chữ/số.", { field: "key" });

    const { data, error } = await req.auth.db
        .from("project_feature_flags")
        .insert({
            project_id: projectAccess.project.id,
            key,
            name: optionalString(req.body?.name, "name", { max: 200 }) || key,
            description: optionalString(req.body?.description, "description", { max: 2000 }) ?? "",
            enabled: optionalBoolean(req.body?.enabled, "enabled") ?? false,
            created_by: req.auth.user.id,
            updated_by: req.auth.user.id,
        })
        .select(COLUMNS)
        .single();
    if (error?.code === "23505") throw conflict("Feature flag với key này đã tồn tại.");
    res.status(201).json({ data: toFeatureFlag(unwrap({ data, error })) });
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
router.delete("/:flag", async (req, res) => {
    const projectAccess = await access(req);
    assertCan(projectAccess, "canManage", "Chỉ chủ dự án hoặc quản lý dự án được xóa feature flag.");
    const flag = await findFlag(req, projectAccess.project.id, req.params.flag);
    unwrap(await req.auth.db.from("project_feature_flags").delete().eq("id", flag.id));
    res.status(204).end();
});

module.exports = router;
