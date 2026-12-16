const { HttpError } = require("../utils/http");

function notFoundHandler(req, res) {
    res.status(404).json({ error: { code: "NOT_FOUND", message: `Không tìm thấy ${req.method} ${req.path}` } });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
    if (err?.type === "entity.parse.failed") {
        return res.status(400).json({ error: { code: "INVALID_JSON", message: "Body JSON không hợp lệ." } });
    }
    const status = err instanceof HttpError ? err.status : 500;
    if (status >= 500) {
        console.error(`[${req.method} ${req.originalUrl}]`, err.message, err.cause ?? err.stack);
    }
    res.status(status).json({
        error: {
            code: err.code && typeof err.code === "string" ? err.code : "INTERNAL_ERROR",
            message: status >= 500 && !(err instanceof HttpError) ? "Lỗi máy chủ." : err.message,
            ...(err.details ? { details: err.details } : {}),
        },
    });
}

module.exports = { notFoundHandler, errorHandler };
