const env = require("./config/env");
const app = require("./app");
const { adminClient } = require("./config/supabase");

const server = app.listen(env.port, () => {
    console.log(`Server running at ${env.backendUrl}`);
    console.log(`Supabase: ${env.supabaseUrl} | admin key: ${adminClient ? "có" : "không (chạy chế độ publishable key)"}`);
});

// Quét deadline cho mọi người dùng. Cần secret key; nếu không có, thông báo
// deadline được sinh khi user mở danh sách thông báo (hoặc qua pg_cron trong DB).
if (adminClient && env.deadlineScanMinutes > 0) {
    const scan = async () => {
        const { data, error } = await adminClient.rpc("refresh_my_deadline_notifications");
        if (error) console.warn("[deadline-scan]", error.message);
        else if (data) console.log(`[deadline-scan] tạo ${data} thông báo`);
    };
    setTimeout(scan, 5000).unref();
    setInterval(scan, env.deadlineScanMinutes * 60 * 1000).unref();
}

const shutdown = () => server.close(() => process.exit(0));
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
