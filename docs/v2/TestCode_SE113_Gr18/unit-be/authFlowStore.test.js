// F20: be/src/services/authFlowStore.js – createFlow / takeFlow / issueSessionCode / takeSessionCode
// Đồng hồ giả lập (jest fake timers) để kiểm tra TTL 10 phút (flow) và 2 phút (mã phiên).
const FLOW_TTL = 10 * 60 * 1000;
const CODE_TTL = 2 * 60 * 1000;
const START = new Date("2026-12-18T08:00:00Z").getTime();

let store;
beforeEach(() => {
    jest.useFakeTimers({ now: START });
    jest.isolateModules(() => {
        store = require("@be/services/authFlowStore");
    });
});
afterEach(() => {
    jest.useRealTimers();
});

describe("F20 – createFlow / takeFlow / issueSessionCode / takeSessionCode", () => {
    test("F20-UTCID01 | N | createFlow rồi takeFlow(id) | trả về flow (type, redirectTo)", () => {
        const flow = store.createFlow("google", { redirectTo: "http://localhost:5180/#home" });
        const taken = store.takeFlow(flow.id);
        expect(taken).toMatchObject({ id: flow.id, type: "google", redirectTo: "http://localhost:5180/#home" });
    });
    test("F20-UTCID02 | A | takeFlow(id) lần thứ 2 | null (dùng 1 lần)", () => {
        const flow = store.createFlow("google");
        store.takeFlow(flow.id);
        expect(store.takeFlow(flow.id)).toBeNull();
    });
    test('F20-UTCID03 | A | takeFlow("khong-co") | null', () => {
        expect(store.takeFlow("khong-co")).toBeNull();
    });
    test("F20-UTCID04 | B | takeFlow sau đúng 10 phút (TTL) | vẫn trả flow", () => {
        const flow = store.createFlow("recovery");
        jest.setSystemTime(START + FLOW_TTL);
        expect(store.takeFlow(flow.id)).not.toBeNull();
    });
    test("F20-UTCID05 | B | takeFlow sau 10 phút + 1 ms | null (hết hạn)", () => {
        const flow = store.createFlow("recovery");
        jest.setSystemTime(START + FLOW_TTL + 1);
        expect(store.takeFlow(flow.id)).toBeNull();
    });
    test("F20-UTCID06 | N | issueSessionCode rồi takeSessionCode | trả payload {type, session}", () => {
        const session = { accessToken: "a", refreshToken: "r" };
        const code = store.issueSessionCode({ type: "google", session });
        expect(store.takeSessionCode(code)).toMatchObject({ type: "google", session });
    });
    test("F20-UTCID07 | A | takeSessionCode lần thứ 2 | null (dùng 1 lần)", () => {
        const code = store.issueSessionCode({ type: "google", session: {} });
        store.takeSessionCode(code);
        expect(store.takeSessionCode(code)).toBeNull();
    });
    test("F20-UTCID08 | B | takeSessionCode sau 2 phút + 1 ms | null (hết hạn)", () => {
        const code = store.issueSessionCode({ type: "google", session: {} });
        jest.setSystemTime(START + CODE_TTL + 1);
        expect(store.takeSessionCode(code)).toBeNull();
    });
    test("F20-UTCID09 | N | flow.storage setItem/getItem/removeItem | lưu - đọc - xóa đúng (null sau khi xóa)", () => {
        const { storage } = store.createFlow("google");
        storage.setItem("code_verifier", "abc");
        expect(storage.getItem("code_verifier")).toBe("abc");
        storage.removeItem("code_verifier");
        expect(storage.getItem("code_verifier")).toBeNull();
    });
    test("F20-UTCID10 | N | 2 flow tạo liên tiếp | id khác nhau, độ dài 32 ký tự base64url", () => {
        const a = store.createFlow("google");
        const b = store.createFlow("google");
        expect(a.id).not.toBe(b.id);
        for (const id of [a.id, b.id]) expect(id).toMatch(/^[A-Za-z0-9_-]{32}$/);
    });
});
