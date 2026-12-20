// Unit test BE (Jest 30 + Supertest). Mã nguồn được test nằm ở be/src, không chỉnh sửa be/.
const path = require("path");

const REPO = path.resolve(__dirname, "../../..");

/** @type {import('jest').Config} */
module.exports = {
    rootDir: REPO,
    roots: ["<rootDir>/docs/v2/TestCode_SE113_Gr18/unit-be", "<rootDir>/be/src"],
    testMatch: ["<rootDir>/docs/v2/TestCode_SE113_Gr18/unit-be/**/*.test.js"],
    testEnvironment: "node",
    setupFiles: ["<rootDir>/docs/v2/TestCode_SE113_Gr18/unit-be/helpers/env.js"],
    moduleNameMapper: { "^@be/(.*)$": "<rootDir>/be/src/$1" },
    // express (dùng trong test F19) lấy từ be/node_modules để cùng phiên bản với BE
    modulePaths: ["<rootDir>/be/node_modules"],
    coverageProvider: "v8",
    collectCoverageFrom: [
        "<rootDir>/be/src/utils/**/*.js",
        "<rootDir>/be/src/middleware/**/*.js",
        "<rootDir>/be/src/services/**/*.js",
        "<rootDir>/be/src/routes/**/*.js",
    ],
    coverageDirectory: "<rootDir>/docs/v2/TestCode_SE113_Gr18/evidence/coverage-unit-be",
    restoreMocks: true,
};
