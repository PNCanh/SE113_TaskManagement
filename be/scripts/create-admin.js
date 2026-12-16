#!/usr/bin/env node
/**
 * Tạo (hoặc nâng quyền) tài khoản admin hệ thống. Cần SUPABASE_SECRET_KEY trong .env.
 *
 *   node scripts/create-admin.js <email> ["Họ tên"] [mật khẩu]
 *
 * - Email chưa tồn tại: tạo tài khoản đã xác thực email, đặt system_role = admin.
 *   Không truyền mật khẩu thì sinh mật khẩu ngẫu nhiên và in ra.
 * - Email đã tồn tại: chỉ nâng quyền admin (và mở khóa nếu đang bị khóa), không đổi mật khẩu.
 */
const crypto = require("crypto");
const { adminClient } = require("../src/config/supabase");

async function main() {
    const [email, fullName = "Quản trị viên", passwordArg] = process.argv.slice(2);
    if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
        console.error('Cách dùng: node scripts/create-admin.js <email> ["Họ tên"] [mật khẩu]');
        process.exit(1);
    }
    if (!adminClient) {
        console.error("Thiếu SUPABASE_SECRET_KEY (hoặc SUPABASE_SERVICE_ROLE_KEY) trong .env.");
        process.exit(1);
    }
    if (passwordArg && passwordArg.length < 8) {
        console.error("Mật khẩu phải có ít nhất 8 ký tự.");
        process.exit(1);
    }

    const normalized = email.trim().toLowerCase();
    const { data: existing, error: findError } = await adminClient
        .from("profiles")
        .select("id, email")
        .ilike("email", normalized)
        .maybeSingle();
    if (findError) throw new Error(`Không đọc được profiles (đã chạy migration chưa?): ${findError.message}`);

    let userId = existing?.id;
    let password = null;
    if (!userId) {
        password = passwordArg || `${crypto.randomBytes(9).toString("base64url")}Aa1!`;
        const { data, error } = await adminClient.auth.admin.createUser({
            email: normalized,
            password,
            email_confirm: true,
            user_metadata: { full_name: fullName },
        });
        if (error) throw new Error(`Không tạo được tài khoản: ${error.message}`);
        userId = data.user.id;
    }

    const { data: profile, error: updateError } = await adminClient
        .from("profiles")
        .update({ system_role: "admin", account_status: "active", banned_at: null, deleted_at: null })
        .eq("id", userId)
        .select("id, email, full_name, system_role, account_status")
        .single();
    if (updateError) throw new Error(`Không gán được quyền admin: ${updateError.message}`);
    await adminClient.auth.admin.updateUserById(userId, { ban_duration: "none" });

    console.log(existing ? "Đã nâng quyền admin cho tài khoản có sẵn:" : "Đã tạo tài khoản admin:");
    console.log(`  Email     : ${profile.email}`);
    console.log(`  Họ tên    : ${profile.full_name}`);
    console.log(`  Vai trò   : ${profile.system_role} (${profile.account_status})`);
    if (password) console.log(`  Mật khẩu  : ${password}`);
}

main().catch((error) => {
    console.error(error.message);
    process.exit(1);
});
