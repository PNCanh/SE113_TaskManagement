// Entry serverless cho Vercel: mọi request được rewrite về đây (xem vercel.json).
// Chạy local vẫn dùng `npm run dev` / `npm start` (src/server.js).
module.exports = require("../src/app");
