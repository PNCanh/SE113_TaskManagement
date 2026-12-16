const express = require("express");
const { PROFILE_COLUMNS } = require("../middleware/auth");
const { badRequest, unwrap } = require("../utils/http");
const { optionalBoolean, optionalString, requireString } = require("../utils/validate");
const { toUser } = require("../utils/mappers");

const router = express.Router();

// GET /api/me
router.get("/", (req, res) => {
    res.json({ data: toUser(req.auth.profile) });
});

// PATCH /api/me { fullName?, avatarUrl?, notifyInApp?, notifyEmail? }
router.patch("/", async (req, res) => {
    const body = req.body ?? {};
    const updates = {};
    if (body.fullName !== undefined) updates.full_name = requireString(body.fullName, "fullName", { max: 120 });
    if (body.avatarUrl !== undefined) {
        const avatar = optionalString(body.avatarUrl, "avatarUrl", { max: 2000 });
        if (avatar && !/^https?:\/\//i.test(avatar)) throw badRequest("avatarUrl phải là URL http(s).", { field: "avatarUrl" });
        updates.avatar_url = avatar || null;
    }
    const notifyInApp = optionalBoolean(body.notifyInApp, "notifyInApp");
    const notifyEmail = optionalBoolean(body.notifyEmail, "notifyEmail");
    if (notifyInApp !== undefined) updates.notify_in_app = notifyInApp;
    if (notifyEmail !== undefined) updates.notify_email = notifyEmail;
    if (!Object.keys(updates).length) throw badRequest("Không có thông tin nào để cập nhật.");

    const profile = unwrap(
        await req.auth.db.from("profiles").update(updates).eq("id", req.auth.user.id).select(PROFILE_COLUMNS).single(),
        "Không thể cập nhật hồ sơ.",
    );
    res.json({ data: toUser(profile) });
});

module.exports = router;
