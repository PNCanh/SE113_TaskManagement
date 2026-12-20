/**
 * Supabase client giả lập: builder ghi lại mọi lời gọi (from/select/eq/insert/...)
 * và trả kết quả do test quy định.
 *
 *   const db = fakeSupabase({
 *     "projects.select": { data: {...}, error: null },          // trả cố định
 *     "tasks.select": [{ data: [] }, { data: [...] }],           // trả lần lượt theo từng lời gọi
 *     "project_feature_flags.insert": (q) => ({ data: q.payload }) // tính từ truy vấn
 *   });
 *
 * Mỗi truy vấn (q) có: table, action (select|insert|update|delete|upsert), payload, ops, single,
 * và hàm tiện ích q.filter("eq", "id") trả giá trị điều kiện.
 */
const CHAIN = ["select", "eq", "neq", "in", "is", "not", "or", "ilike", "like", "gte", "lte", "gt", "lt", "order", "range", "limit", "match"];
const WRITE = ["insert", "update", "delete", "upsert"];

function fakeSupabase(handlers = {}) {
    const calls = [];
    const queues = new Map();

    function resolve(q) {
        const key = `${q.table}.${q.action}`;
        let handler = handlers[key];
        if (Array.isArray(handler)) {
            const index = queues.get(key) ?? 0;
            queues.set(key, index + 1);
            handler = handler[Math.min(index, handler.length - 1)];
        }
        if (typeof handler === "function") handler = handler(q);
        return { data: null, error: null, ...(handler ?? {}) };
    }

    const db = {
        calls,
        /** Các truy vấn tới một bảng (lọc theo action nếu có). */
        queries(table, action) {
            return calls.filter((q) => q.table === table && (!action || q.action === action));
        },
        from(table) {
            const q = {
                table,
                action: "select",
                payload: undefined,
                columns: undefined,
                single: null,
                ops: [],
                filter(method, column) {
                    const op = this.ops.find((item) => item.method === method && item.args[0] === column);
                    return op ? op.args[1] : undefined;
                },
            };
            calls.push(q);
            const builder = {};
            for (const method of CHAIN) {
                builder[method] = (...args) => {
                    q.ops.push({ method, args });
                    if (method === "select" && q.action === "select") q.columns = args[0];
                    return builder;
                };
            }
            for (const method of WRITE) {
                builder[method] = (payload) => {
                    q.action = method;
                    q.payload = payload;
                    q.ops.push({ method, args: [payload] });
                    return builder;
                };
            }
            builder.maybeSingle = () => {
                q.single = "maybe";
                return builder;
            };
            builder.single = () => {
                q.single = "single";
                return builder;
            };
            builder.then = (onFulfilled, onRejected) => Promise.resolve().then(() => resolve(q)).then(onFulfilled, onRejected);
            return builder;
        },
    };
    return db;
}

module.exports = { fakeSupabase };
