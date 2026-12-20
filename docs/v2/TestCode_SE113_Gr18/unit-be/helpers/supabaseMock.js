// Thay thế be/src/config/supabase.js: không tạo client thật, không gọi mạng.
module.exports = {
    createPublicClient: jest.fn(),
    createUserClient: jest.fn(),
    createPkceClient: jest.fn(),
    adminClient: null,
};
