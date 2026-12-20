// F25–F28: fe/src/modules/projects/projects.ts – deadlineState, formatDate, todayISO, initials
// F29–F30: fe/src/modules/auth/passwordReset.ts – validateEmail, validateNewPassword
import { describe, expect, test } from 'vitest';
import { deadlineState, formatDate, initials, todayISO, type TaskStatus } from '@fe/modules/projects/projects';
import { validateEmail, validateNewPassword } from '@fe/modules/auth/passwordReset';

describe('F25 – deadlineState(task, today)', () => {
  const TODAY = '2026-12-18';
  const task = (dueDate: string, status: TaskStatus = 'Đang làm') => ({ status, dueDate });

  test('F25-UTCID01 | N | status "Hoàn thành", hạn đã qua | null', () => {
    expect(deadlineState(task('2026-12-01', 'Hoàn thành'), TODAY)).toBeNull();
  });
  test('F25-UTCID02 | N | không có hạn (dueDate "") | null', () => expect(deadlineState(task(''), TODAY)).toBeNull());
  test('F25-UTCID03 | B | hạn = hôm qua | {kind overdue, days 1}', () => {
    expect(deadlineState(task('2026-12-17'), TODAY)).toEqual({ kind: 'overdue', days: 1 });
  });
  test('F25-UTCID04 | B | hạn = hôm nay | {kind soon, days 0}', () => {
    expect(deadlineState(task('2026-12-18'), TODAY)).toEqual({ kind: 'soon', days: 0 });
  });
  test('F25-UTCID05 | B | hạn = hôm nay + 2 | {kind soon, days 2}', () => {
    expect(deadlineState(task('2026-12-20'), TODAY)).toEqual({ kind: 'soon', days: 2 });
  });
  test('F25-UTCID06 | B | hạn = hôm nay + 3 (= DUE_SOON_DAYS) | null', () => {
    expect(deadlineState(task('2026-12-21'), TODAY)).toBeNull();
  });
  test('F25-UTCID07 | A | dueDate = "abc" | null', () => expect(deadlineState(task('abc'), TODAY)).toBeNull());
  test('F25-UTCID08 | N | dueDate có giờ "2026-12-19T10:00:00Z" | {kind soon, days 1}', () => {
    expect(deadlineState(task('2026-12-19T10:00:00Z'), TODAY)).toEqual({ kind: 'soon', days: 1 });
  });
  test('F25-UTCID09 | N | hạn cách đây 10 ngày | {kind overdue, days 10}', () => {
    expect(deadlineState(task('2026-12-08'), TODAY)).toEqual({ kind: 'overdue', days: 10 });
  });
  test('F25-UTCID10 | B | qua năm mới: today 2027-01-01, hạn 2026-12-31 | {kind overdue, days 1}', () => {
    expect(deadlineState(task('2026-12-31'), '2027-01-01')).toEqual({ kind: 'overdue', days: 1 });
  });
});

describe('F26 – formatDate(value)', () => {
  test('F26-UTCID01 | N | "2026-12-16" | "16/12/2026"', () => expect(formatDate('2026-12-16')).toBe('16/12/2026'));
  test('F26-UTCID02 | A | null | "—"', () => expect(formatDate(null)).toBe('—'));
  test('F26-UTCID03 | A | "" | "—"', () => expect(formatDate('')).toBe('—'));
  test('F26-UTCID04 | A | undefined | "—"', () => expect(formatDate(undefined)).toBe('—'));
  test('F26-UTCID05 | N | "2026-12-16T08:30:00Z" (có giờ) | "16/12/2026"', () => expect(formatDate('2026-12-16T08:30:00Z')).toBe('16/12/2026'));
  test('F26-UTCID06 | A | "16/12/2026" (không khớp mẫu) | trả nguyên "16/12/2026"', () => expect(formatDate('16/12/2026')).toBe('16/12/2026'));
});

describe('F27 – todayISO(offsetDays, referenceDate)', () => {
  // Ngày tham chiếu theo giờ địa phương (todayISO dùng getFullYear/getMonth/getDate).
  const local = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12, 0, 0);

  test('F27-UTCID01 | N | ref = 2026-12-18, offset 0 | "2026-12-18"', () => expect(todayISO(0, local(2026, 12, 18))).toBe('2026-12-18'));
  test('F27-UTCID02 | N | ref = 2026-12-18, offset 1 | "2026-12-19"', () => expect(todayISO(1, local(2026, 12, 18))).toBe('2026-12-19'));
  test('F27-UTCID03 | B | ref = 2026-12-31, offset 1 | "2027-01-01" (sang năm)', () => expect(todayISO(1, local(2026, 12, 31))).toBe('2027-01-01'));
  test('F27-UTCID04 | B | ref = 2024-02-28, offset 1 | "2024-02-29" (năm nhuận)', () => expect(todayISO(1, local(2024, 2, 28))).toBe('2024-02-29'));
  test('F27-UTCID05 | B | ref = 2026-02-28, offset 1 | "2026-03-01"', () => expect(todayISO(1, local(2026, 2, 28))).toBe('2026-03-01'));
  test('F27-UTCID06 | N | ref = 2026-01-01, offset -1 | "2025-12-31"', () => expect(todayISO(-1, local(2026, 1, 1))).toBe('2025-12-31'));
  test('F27-UTCID07 | N | ref = 2026-03-05 | "2026-03-05" (đệm số 0)', () => expect(todayISO(0, local(2026, 3, 5))).toBe('2026-03-05'));
  test('F27-UTCID08 | N | không truyền ref (ngày hiện tại của máy) | khớp định dạng YYYY-MM-DD', () => {
    const now = new Date();
    const expected = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    expect(todayISO()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(todayISO()).toBe(expected);
  });
});

describe('F28 – initials(name)', () => {
  test('F28-UTCID01 | N | "Nguyễn Văn An" | "VA"', () => expect(initials('Nguyễn Văn An')).toBe('VA'));
  test('F28-UTCID02 | B | "An" (1 từ) | "A"', () => expect(initials('An')).toBe('A'));
  test('F28-UTCID03 | A | "" | "?"', () => expect(initials('')).toBe('?'));
  test('F28-UTCID04 | A | null | "?"', () => expect(initials(null)).toBe('?'));
  test('F28-UTCID05 | N | "  trần   bình  " (thừa khoảng trắng, chữ thường) | "TB"', () => expect(initials('  trần   bình  ')).toBe('TB'));
  test('F28-UTCID06 | N | "Lê Thị Hồng Nhung" (4 từ) | "HN"', () => expect(initials('Lê Thị Hồng Nhung')).toBe('HN'));
});

describe('F29 – validateEmail(email)', () => {
  const ERROR = 'Vui lòng nhập đúng địa chỉ email.';
  test('F29-UTCID01 | N | "a@b.co" | null (hợp lệ)', () => expect(validateEmail('a@b.co')).toBeNull());
  test('F29-UTCID02 | N | " user@mail.com " (có khoảng trắng 2 đầu) | null', () => expect(validateEmail(' user@mail.com ')).toBeNull());
  test('F29-UTCID03 | A | "user@mail" | "Vui lòng nhập đúng địa chỉ email."', () => expect(validateEmail('user@mail')).toBe(ERROR));
  test('F29-UTCID04 | A | "" | thông báo lỗi', () => expect(validateEmail('')).toBe(ERROR));
  test('F29-UTCID05 | A | "a b@c.d" (có khoảng trắng) | thông báo lỗi', () => expect(validateEmail('a b@c.d')).toBe(ERROR));
});

describe('F30 – validateNewPassword(password, confirm)', () => {
  const TOO_SHORT = 'Mật khẩu mới phải có ít nhất 8 ký tự.';
  test('F30-UTCID01 | N | "12345678" / "12345678" | null', () => expect(validateNewPassword('12345678', '12345678')).toBeNull());
  test('F30-UTCID02 | B | "1234567" / "1234567" (7 ký tự) | "Mật khẩu mới phải có ít nhất 8 ký tự."', () => {
    expect(validateNewPassword('1234567', '1234567')).toBe(TOO_SHORT);
  });
  test('F30-UTCID03 | A | "12345678" / "12345679" (không khớp) | "Mật khẩu xác nhận không khớp."', () => {
    expect(validateNewPassword('12345678', '12345679')).toBe('Mật khẩu xác nhận không khớp.');
  });
  test('F30-UTCID04 | A | "123" / "456" (ngắn và không khớp) | báo lỗi độ dài trước', () => {
    expect(validateNewPassword('123', '456')).toBe(TOO_SHORT);
  });
  test('F30-UTCID05 | B | "" / "" | báo lỗi độ dài', () => expect(validateNewPassword('', '')).toBe(TOO_SHORT));
  test('F30-UTCID06 | B | 72 ký tự / 72 ký tự | null', () => {
    const value = 'p'.repeat(72);
    expect(validateNewPassword(value, value)).toBeNull();
  });
  // DEF-U-05: FE không kiểm tra độ dài tối đa 72 (BE có) → test này FAIL với mã hiện tại.
  test('F30-UTCID07 | B | 73 ký tự / 73 ký tự (vượt giới hạn BE 72) | báo lỗi tối đa 72 ký tự', () => {
    const value = 'p'.repeat(73);
    expect(validateNewPassword(value, value)).toBe('Mật khẩu tối đa 72 ký tự.');
  });
});
