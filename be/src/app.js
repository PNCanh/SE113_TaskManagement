const express = require("express");
const cors = require("cors");
const env = require("./config/env");
const { requireAuth, requireAdmin } = require("./middleware/auth");
const { errorHandler, notFoundHandler } = require("./middleware/error");

const app = express();

app.disable("x-powered-by");
app.use(cors({ origin: env.corsOrigins, credentials: true }));
app.use(express.json({ limit: "1mb" }));

app.get("/", (_req, res) => {
    res.json({ message: "Task Management API is running" });
});

app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
});

app.use("/api/auth", require("./routes/auth.routes"));
app.use("/api/me", requireAuth, require("./routes/me.routes"));
app.use("/api/users", requireAuth, require("./routes/users.routes"));
app.use("/api/search", requireAuth, require("./routes/search.routes"));
app.use("/api/admin", requireAuth, requireAdmin, require("./routes/admin.routes"));
app.use("/api/projects/:projectId/feature-flags", requireAuth, require("./routes/featureFlags.routes"));
app.use("/api/projects", requireAuth, require("./routes/projects.routes"));
app.use("/api/tasks", requireAuth, require("./routes/tasks.routes"));
app.use("/api/notifications", requireAuth, require("./routes/notifications.routes"));

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
