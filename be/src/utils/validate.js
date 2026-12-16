const { badRequest } = require("./http");

const EMAIL_RE = /^\S+@\S+\.\S+$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

const isEmail = (value) => typeof value === "string" && EMAIL_RE.test(value.trim());
const isUuid = (value) => typeof value === "string" && UUID_RE.test(value);

function isValidDate(value) {
    if (typeof value !== "string") return false;
    const match = value.match(DATE_RE);
    if (!match) return false;
    const date = new Date(Date.UTC(+match[1], +match[2] - 1, +match[3]));
    return date.getUTCFullYear() === +match[1] && date.getUTCMonth() === +match[2] - 1 && date.getUTCDate() === +match[3];
}

function requireString(value, field, { min = 1, max = 1000 } = {}) {
    if (typeof value !== "string" || value.trim().length < min) {
        throw badRequest(`Trường "${field}" là bắt buộc.`, { field });
    }
    const trimmed = value.trim();
    if (trimmed.length > max) throw badRequest(`Trường "${field}" tối đa ${max} ký tự.`, { field });
    return trimmed;
}

function optionalString(value, field, { max = 5000 } = {}) {
    if (value === undefined) return undefined;
    if (value === null) return "";
    if (typeof value !== "string") throw badRequest(`Trường "${field}" không hợp lệ.`, { field });
    const trimmed = value.trim();
    if (trimmed.length > max) throw badRequest(`Trường "${field}" tối đa ${max} ký tự.`, { field });
    return trimmed;
}

function optionalDate(value, field) {
    if (value === undefined) return undefined;
    if (value === null || value === "") return null;
    if (!isValidDate(value)) throw badRequest(`Trường "${field}" phải có dạng YYYY-MM-DD.`, { field });
    return value;
}

function optionalBoolean(value, field) {
    if (value === undefined) return undefined;
    if (typeof value !== "boolean") throw badRequest(`Trường "${field}" phải là true/false.`, { field });
    return value;
}

function requireUuid(value, field = "id") {
    if (!isUuid(value)) throw badRequest(`"${field}" không hợp lệ.`, { field });
    return value;
}

function requirePassword(value, field = "password") {
    if (typeof value !== "string" || value.length < 8) {
        throw badRequest("Mật khẩu phải có ít nhất 8 ký tự.", { field });
    }
    if (value.length > 72) throw badRequest("Mật khẩu tối đa 72 ký tự.", { field });
    return value;
}

function requireEmail(value, field = "email") {
    if (!isEmail(value)) throw badRequest("Vui lòng nhập đúng địa chỉ email.", { field });
    return value.trim().toLowerCase();
}

/** Chuyển giá trị (tiếng Việt hoặc mã) sang mã enum trong DB. */
function mapEnum(value, map, field, { optional = false } = {}) {
    if (value === undefined || value === null || value === "") {
        if (optional) return undefined;
        throw badRequest(`Trường "${field}" là bắt buộc.`, { field });
    }
    const key = String(value).trim();
    const mapped = map[key] ?? map[key.toLowerCase()];
    if (!mapped) throw badRequest(`Giá trị "${field}" không hợp lệ.`, { field, allowed: Object.keys(map) });
    return mapped;
}

function parsePaging(query, { defaultSize = 20, maxSize = 100 } = {}) {
    const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
    const pageSize = Math.min(maxSize, Math.max(1, Number.parseInt(query.pageSize, 10) || defaultSize));
    return { page, pageSize, from: (page - 1) * pageSize, to: page * pageSize - 1 };
}

/** Bỏ các ký tự phá cú pháp filter or()/ilike của PostgREST (giữ lại . @ _ cho email). */
function searchTerm(value) {
    if (typeof value !== "string") return "";
    return value.trim().slice(0, 100).replace(/[%\\,()"*:]/g, " ").replace(/\s+/g, " ").trim();
}

module.exports = {
    isEmail,
    isUuid,
    isValidDate,
    requireString,
    optionalString,
    optionalDate,
    optionalBoolean,
    requireUuid,
    requirePassword,
    requireEmail,
    mapEnum,
    parsePaging,
    searchTerm,
};
