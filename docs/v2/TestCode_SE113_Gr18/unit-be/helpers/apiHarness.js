/**
 * Dựng ứng dụng Express thật (be/src/app.js) với Supabase giả lập cho test route.
 * File test phải gọi trước: jest.mock("@be/config/supabase", () => require("./helpers/supabaseMock"));
 */
const request = require("supertest");
const supabase = require("@be/config/supabase");
const { fakeSupabase } = require("./fakeSupabase");

const TOKEN = "good-token";

const UUID = {
    owner: "11111111-1111-4111-8111-111111111111",
    member: "22222222-2222-4222-8222-222222222222",
    viewer: "33333333-3333-4333-8333-333333333333",
    other: "44444444-4444-4444-8444-444444444444",
    project: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    task: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    flag: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    todo: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
};

function makeProfile(id, overrides = {}) {
    return {
        id,
        email: `${id.slice(0, 4)}@mail.test`,
        full_name: `User ${id.slice(0, 4)}`,
        avatar_url: null,
        notify_email: false,
        notify_in_app: true,
        system_role: "user",
        account_status: "active",
        status_reason: null,
        auth_provider: "email",
        created_at: "2026-12-01T00:00:00Z",
        updated_at: "2026-12-01T00:00:00Z",
        ...overrides,
    };
}

/**
 * Đăng nhập giả: token "good-token" ↔ `profile`. Truy vấn profiles theo id của chính user
 * trả `profile`; mọi truy vấn khác do `handlers` quyết định.
 */
function signIn(profile, handlers = {}) {
    const own = handlers["profiles.select"];
    const db = fakeSupabase({
        ...handlers,
        "profiles.select": (q) => {
            if (q.filter("eq", "id") === profile.id && q.single === "maybe" && !q.ops.some((op) => op.method === "update")) {
                return { data: profile };
            }
            return typeof own === "function" ? own(q) : own;
        },
    });
    supabase.createPublicClient.mockImplementation(() => ({
        auth: {
            getUser: async (token) =>
                token === TOKEN ? { data: { user: { id: profile.id, email: profile.email } }, error: null } : { data: { user: null }, error: { message: "invalid JWT" } },
        },
    }));
    supabase.createUserClient.mockImplementation(() => db);
    return db;
}

function api() {
    const app = require("@be/app");
    return request(app);
}

const auth = { Authorization: `Bearer ${TOKEN}` };

module.exports = { UUID, TOKEN, auth, api, signIn, makeProfile, fakeSupabase };
