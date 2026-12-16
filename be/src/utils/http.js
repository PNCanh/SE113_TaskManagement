class HttpError extends Error {
    constructor(status, message, code, details) {
        super(message);
        this.status = status;
        this.code = code || defaultCode(status);
        this.details = details;
    }
}

function defaultCode(status) {
    return (
        {
            400: "BAD_REQUEST",
            401: "UNAUTHORIZED",
            403: "FORBIDDEN",
            404: "NOT_FOUND",
            409: "CONFLICT",
            422: "VALIDATION_ERROR",
        }[status] || "INTERNAL_ERROR"
    );
}

const badRequest = (message, details) => new HttpError(400, message, "BAD_REQUEST", details);
const unauthorized = (message = "Bạn cần đăng nhập.") => new HttpError(401, message);
const forbidden = (message = "Bạn không có quyền thực hiện thao tác này.") => new HttpError(403, message);
const notFound = (message = "Không tìm thấy dữ liệu.") => new HttpError(404, message);
const conflict = (message) => new HttpError(409, message);

/**
 * Chuyển lỗi PostgREST / Postgres trả về từ Supabase thành HttpError dễ hiểu.
 */
function fromSupabase(error, fallbackMessage = "Lỗi truy vấn dữ liệu.") {
    if (!error) return null;
    if (error instanceof HttpError) return error;
    const code = error.code;
    if (code === "PGRST116") return notFound();
    if (code === "42501" || code === "PGRST301") return forbidden();
    if (code === "23505") return conflict("Dữ liệu đã tồn tại.");
    if (code === "23503") return badRequest("Dữ liệu tham chiếu không hợp lệ.");
    if (code === "23514" || code === "22P02" || code === "22007" || code === "22008") {
        return badRequest("Dữ liệu không hợp lệ.");
    }
    const err = new HttpError(500, fallbackMessage, "DATABASE_ERROR");
    err.cause = error;
    return err;
}

/** Ném lỗi nếu kết quả Supabase có error, ngược lại trả về data. */
function unwrap({ data, error }, fallbackMessage) {
    if (error) throw fromSupabase(error, fallbackMessage);
    return data;
}

module.exports = {
    HttpError,
    badRequest,
    unauthorized,
    forbidden,
    notFound,
    conflict,
    fromSupabase,
    unwrap,
};
