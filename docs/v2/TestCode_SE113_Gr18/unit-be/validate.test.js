// F01–F08: be/src/utils/validate.js
// Tiêu đề test: "Fxx-UTCIDnn | N/A/B | điều kiện | kỳ vọng" (khớp SE113_Gr18_Unit_Test_Case.xlsx).
const {
    isValidDate,
    requireString,
    optionalString,
    requirePassword,
    requireEmail,
    mapEnum,
    parsePaging,
    searchTerm,
} = require("@be/utils/validate");
const { INPUT } = require("@be/utils/mappers");

/** Gọi fn, trả lỗi ném ra (để kiểm tra status / message / details). */
function errorOf(fn) {
    try {
        fn();
    } catch (error) {
        return error;
    }
    throw new Error("Hàm không ném lỗi như mong đợi");
}

describe("F01 – isValidDate(value)", () => {
    test('F01-UTCID01 | N | value = "2026-12-18" | return true', () => expect(isValidDate("2026-12-18")).toBe(true));
    test('F01-UTCID02 | B | value = "2024-02-29" (năm nhuận) | return true', () => expect(isValidDate("2024-02-29")).toBe(true));
    test('F01-UTCID03 | A | value = "2026-02-29" (không nhuận) | return false', () => expect(isValidDate("2026-02-29")).toBe(false));
    test('F01-UTCID04 | B | value = "2026-12-31" | return true', () => expect(isValidDate("2026-12-31")).toBe(true));
    test('F01-UTCID05 | A | value = "2026-13-01" (tháng 13) | return false', () => expect(isValidDate("2026-13-01")).toBe(false));
    test('F01-UTCID06 | A | value = "2026-00-10" (tháng 0) | return false', () => expect(isValidDate("2026-00-10")).toBe(false));
    test('F01-UTCID07 | B | value = "2026-04-31" (ngày 31 tháng 4) | return false', () => expect(isValidDate("2026-04-31")).toBe(false));
    test('F01-UTCID08 | A | value = "18/12/2026" (sai định dạng) | return false', () => expect(isValidDate("18/12/2026")).toBe(false));
    test('F01-UTCID09 | A | value = "" | return false', () => expect(isValidDate("")).toBe(false));
    test("F01-UTCID10 | A | value = null | return false", () => expect(isValidDate(null)).toBe(false));
    test("F01-UTCID11 | A | value = 20261218 (number) | return false", () => expect(isValidDate(20261218)).toBe(false));
    test('F01-UTCID12 | A | value = " 2026-12-18" (khoảng trắng đầu) | return false', () => expect(isValidDate(" 2026-12-18")).toBe(false));
});

describe("F02 – requireString(value, field, {min,max})", () => {
    const opts = { max: 200 };
    test('F02-UTCID01 | N | value = "  Dự án A  ", max 200 | return "Dự án A"', () => {
        expect(requireString("  Dự án A  ", "title", opts)).toBe("Dự án A");
    });
    test.each([
        ["F02-UTCID02 | A | value = \"\" | throw 400 \"là bắt buộc\"", ""],
        ["F02-UTCID03 | A | value = \"   \" (chỉ khoảng trắng) | throw 400 \"là bắt buộc\"", "   "],
        ["F02-UTCID04 | A | value = undefined | throw 400 \"là bắt buộc\"", undefined],
        ["F02-UTCID05 | A | value = 123 (number) | throw 400 \"là bắt buộc\"", 123],
    ])("%s", (_title, value) => {
        const error = errorOf(() => requireString(value, "title", opts));
        expect(error.status).toBe(400);
        expect(error.message).toContain("là bắt buộc");
        expect(error.details).toEqual({ field: "title" });
    });
    test("F02-UTCID06 | B | độ dài = max (200 ký tự) | return chuỗi 200 ký tự", () => {
        expect(requireString("a".repeat(200), "title", opts)).toHaveLength(200);
    });
    test('F02-UTCID07 | B | độ dài = max + 1 (201 ký tự) | throw 400 "tối đa 200 ký tự"', () => {
        const error = errorOf(() => requireString("a".repeat(201), "title", opts));
        expect(error.status).toBe(400);
        expect(error.message).toContain("tối đa 200 ký tự");
    });
    test('F02-UTCID08 | B | độ dài = min (1 ký tự) | return "x"', () => {
        expect(requireString("x", "title", opts)).toBe("x");
    });
    test("F02-UTCID09 | B | 200 ký tự + khoảng trắng 2 đầu, max 200 | return chuỗi 200 ký tự (cắt trước khi đo)", () => {
        const result = requireString(`  ${"b".repeat(200)}  `, "title", opts);
        expect(result).toBe("b".repeat(200));
    });
});

describe("F03 – optionalString(value, field, {max})", () => {
    test("F03-UTCID01 | N | value = undefined | return undefined", () => expect(optionalString(undefined, "description")).toBeUndefined());
    test('F03-UTCID02 | N | value = null | return ""', () => expect(optionalString(null, "description")).toBe(""));
    test('F03-UTCID03 | N | value = " mô tả " | return "mô tả"', () => expect(optionalString(" mô tả ", "description")).toBe("mô tả"));
    test('F03-UTCID04 | A | value = 5 (number) | throw 400 "không hợp lệ"', () => {
        const error = errorOf(() => optionalString(5, "description"));
        expect(error.status).toBe(400);
        expect(error.message).toContain("không hợp lệ");
    });
    test("F03-UTCID05 | B | độ dài = 5000 (max mặc định) | return chuỗi 5000 ký tự", () => {
        expect(optionalString("c".repeat(5000), "description")).toHaveLength(5000);
    });
    test('F03-UTCID06 | B | độ dài = 5001 | throw 400 "tối đa 5000 ký tự"', () => {
        const error = errorOf(() => optionalString("c".repeat(5001), "description"));
        expect(error.status).toBe(400);
        expect(error.message).toContain("tối đa 5000 ký tự");
    });
    test('F03-UTCID07 | A | value = {} (object) | throw 400 "không hợp lệ"', () => {
        const error = errorOf(() => optionalString({}, "description"));
        expect(error.status).toBe(400);
        expect(error.message).toContain("không hợp lệ");
    });
    test('F03-UTCID08 | N | value = "" | return ""', () => expect(optionalString("", "description")).toBe(""));
});

describe("F04 – requirePassword(value, field)", () => {
    test('F04-UTCID01 | B | value = "12345678" (8 ký tự) | return "12345678"', () => expect(requirePassword("12345678")).toBe("12345678"));
    test('F04-UTCID02 | B | value = "1234567" (7 ký tự) | throw 400 "ít nhất 8 ký tự"', () => {
        const error = errorOf(() => requirePassword("1234567"));
        expect(error.status).toBe(400);
        expect(error.message).toContain("ít nhất 8 ký tự");
    });
    test("F04-UTCID03 | B | độ dài = 72 ký tự | return mật khẩu", () => {
        const value = "p".repeat(72);
        expect(requirePassword(value)).toBe(value);
    });
    test('F04-UTCID04 | B | độ dài = 73 ký tự | throw 400 "tối đa 72 ký tự"', () => {
        const error = errorOf(() => requirePassword("p".repeat(73)));
        expect(error.status).toBe(400);
        expect(error.message).toContain("tối đa 72 ký tự");
    });
    test("F04-UTCID05 | A | value = undefined | throw 400", () => expect(errorOf(() => requirePassword(undefined)).status).toBe(400));
    test("F04-UTCID06 | A | value = 12345678 (number) | throw 400", () => expect(errorOf(() => requirePassword(12345678)).status).toBe(400));
    test('F04-UTCID07 | N | value = "Abc@12345" | return "Abc@12345"', () => expect(requirePassword("Abc@12345")).toBe("Abc@12345"));
    test('F04-UTCID08 | N | field = "newPassword", value = "short" | throw 400, details.field = "newPassword"', () => {
        const error = errorOf(() => requirePassword("short", "newPassword"));
        expect(error.status).toBe(400);
        expect(error.details.field).toBe("newPassword");
    });
});

describe("F05 – requireEmail(value, field)", () => {
    test('F05-UTCID01 | N | value = " User@Example.com " | return "user@example.com"', () => {
        expect(requireEmail(" User@Example.com ")).toBe("user@example.com");
    });
    test.each([
        ['F05-UTCID02 | A | value = "userexample.com" (thiếu @) | throw 400', "userexample.com"],
        ['F05-UTCID03 | A | value = "user@example" (thiếu tên miền cấp cao) | throw 400', "user@example"],
        ['F05-UTCID04 | A | value = "" | throw 400', ""],
        ["F05-UTCID05 | A | value = null | throw 400", null],
        ['F05-UTCID06 | A | value = "user name@example.com" (có khoảng trắng) | throw 400', "user name@example.com"],
        // DEF-U-01: regex ^\S+@\S+\.\S+$ chấp nhận 2 ký tự @ → test này FAIL với mã hiện tại.
        ['F05-UTCID07 | A | value = "a@b@example.com" (2 ký tự @) | throw 400', "a@b@example.com"],
    ])("%s", (_title, value) => {
        const error = errorOf(() => requireEmail(value));
        expect(error.status).toBe(400);
        expect(error.message).toBe("Vui lòng nhập đúng địa chỉ email.");
    });
    test('F05-UTCID08 | B | value = "a@b.c" (email ngắn nhất hợp lệ) | return "a@b.c"', () => expect(requireEmail("a@b.c")).toBe("a@b.c"));
});

describe("F06 – mapEnum(value, map, field, {optional})", () => {
    const status = (value, options) => mapEnum(value, INPUT.taskStatus, "status", options);

    test('F06-UTCID01 | N | value = "todo" (mã) | return "todo"', () => expect(status("todo")).toBe("todo"));
    test('F06-UTCID02 | N | value = "Đang làm" (nhãn) | return "in_progress"', () => expect(status("Đang làm")).toBe("in_progress"));
    test('F06-UTCID03 | N | value = "hoàn thành" (nhãn chữ thường) | return "done"', () => expect(status("hoàn thành")).toBe("done"));
    test('F06-UTCID04 | N | value = " blocked " (có khoảng trắng) | return "blocked"', () => expect(status(" blocked ")).toBe("blocked"));
    test('F06-UTCID05 | N | value = "DONE" (mã chữ hoa) | return "done"', () => expect(status("DONE")).toBe("done"));
    test('F06-UTCID06 | A | value = "finished" (không có trong enum) | throw 400 kèm details.allowed', () => {
        const error = errorOf(() => status("finished"));
        expect(error.status).toBe(400);
        expect(error.details.field).toBe("status");
        expect(error.details.allowed).toEqual(expect.arrayContaining(["todo", "in_progress", "blocked", "done"]));
    });
    test('F06-UTCID07 | A | value = undefined, optional = false | throw 400 "là bắt buộc"', () => {
        const error = errorOf(() => status(undefined));
        expect(error.status).toBe(400);
        expect(error.message).toContain("là bắt buộc");
    });
    test("F06-UTCID08 | N | value = undefined, optional = true | return undefined", () => expect(status(undefined, { optional: true })).toBeUndefined());
    test('F06-UTCID09 | B | value = "", optional = true | return undefined', () => expect(status("", { optional: true })).toBeUndefined());
    // DEF-U-02: bảng tra là object thường ⇒ "constructor"/"toString" trả hàm của Object.prototype → 2 test này FAIL.
    test('F06-UTCID10 | A | value = "constructor" (tên thuộc tính của Object.prototype) | throw 400', () => {
        expect(errorOf(() => status("constructor")).status).toBe(400);
    });
    test('F06-UTCID11 | A | value = "toString" (tên thuộc tính của Object.prototype) | throw 400', () => {
        expect(errorOf(() => status("toString")).status).toBe(400);
    });
});

describe("F07 – parsePaging(query, {defaultSize,maxSize})", () => {
    test("F07-UTCID01 | N | query = {} | page 1, pageSize 20, from 0, to 19", () => {
        expect(parsePaging({})).toEqual({ page: 1, pageSize: 20, from: 0, to: 19 });
    });
    test('F07-UTCID02 | N | page = "3", pageSize = "10" | from 20, to 29', () => {
        expect(parsePaging({ page: "3", pageSize: "10" })).toEqual({ page: 3, pageSize: 10, from: 20, to: 29 });
    });
    test('F07-UTCID03 | B | page = "0" | page 1', () => expect(parsePaging({ page: "0" }).page).toBe(1));
    test('F07-UTCID04 | A | page = "-5" | page 1', () => expect(parsePaging({ page: "-5" }).page).toBe(1));
    test('F07-UTCID05 | A | page = "abc" | page 1', () => expect(parsePaging({ page: "abc" }).page).toBe(1));
    test('F07-UTCID06 | B | pageSize = "100" (max) | pageSize 100', () => expect(parsePaging({ pageSize: "100" }).pageSize).toBe(100));
    test('F07-UTCID07 | B | pageSize = "101" (max + 1) | pageSize 100', () => expect(parsePaging({ pageSize: "101" }).pageSize).toBe(100));
    test('F07-UTCID08 | B | pageSize = "1" (min) | pageSize 1', () => expect(parsePaging({ pageSize: "1" }).pageSize).toBe(1));
    // DEF-U-03: "0" là falsy ⇒ rơi về defaultSize 20 thay vì chặn về 1 → test này FAIL.
    test('F07-UTCID09 | B | pageSize = "0" (min - 1) | pageSize 1 (chặn dưới như giá trị âm)', () => {
        expect(parsePaging({ pageSize: "0" }).pageSize).toBe(1);
    });
    test('F07-UTCID10 | A | pageSize = "-3" | pageSize 1', () => expect(parsePaging({ pageSize: "-3" }).pageSize).toBe(1));
    test("F07-UTCID11 | N | options.defaultSize = 30 | pageSize 30", () => expect(parsePaging({}, { defaultSize: 30 }).pageSize).toBe(30));
});

describe("F08 – searchTerm(value)", () => {
    test('F08-UTCID01 | N | value = "  dự án  " | return "dự án"', () => expect(searchTerm("  dự án  ")).toBe("dự án"));
    test('F08-UTCID02 | A | value = 123 (không phải chuỗi) | return ""', () => expect(searchTerm(123)).toBe(""));
    test('F08-UTCID03 | N | value = "a,b(c)" | return "a b c"', () => expect(searchTerm("a,b(c)")).toBe("a b c"));
    test('F08-UTCID04 | N | value = "100%*" | return "100"', () => expect(searchTerm("100%*")).toBe("100"));
    test("F08-UTCID05 | B | value dài 150 ký tự | return 100 ký tự đầu", () => {
        const value = "k".repeat(150);
        expect(searchTerm(value)).toBe("k".repeat(100));
    });
    test('F08-UTCID06 | N | value = "user@mail.com" | giữ nguyên "user@mail.com"', () => expect(searchTerm("user@mail.com")).toBe("user@mail.com"));
    test('F08-UTCID07 | A | value = "   " | return ""', () => expect(searchTerm("   ")).toBe(""));
    test('F08-UTCID08 | N | value = x"y:z\\ | return "x y z"', () => expect(searchTerm('x"y:z\\')).toBe("x y z"));
});
