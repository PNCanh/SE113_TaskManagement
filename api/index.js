// Entry serverless khi deploy CẢ FE + BE trong MỘT project Vercel (Root Directory = gốc repo).
// FE build tĩnh ra fe/dist; mọi request /api/* và /health được rewrite về hàm này (xem vercel.json).
module.exports = require("../be/src/app");
