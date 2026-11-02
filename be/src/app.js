require("dotenv").config();

const express = require("express");
const cors = require("cors");

const app = express();

app.use(
    cors({
        origin: "http://localhost:5173",
    }),
);

app.use(express.json());

app.get("/", (req, res) => {
    res.json({
        message: "Task Management API is running",
    });
});

app.get("/health", (req, res) => {
    res.json({ status: "ok" });
});

const taskRoutes = require("./routes/task.routes");
app.use("/api/tasks", taskRoutes); // thay thế sau

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});
