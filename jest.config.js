/** @type {import('jest').Config} */
module.exports = {
    preset: "ts-jest",
    testEnvironment: "node",
    testMatch: ["**/tests/**/*.test.ts"],
    clearMocks: true,

    moduleNameMapper: {
        "^slug$": "<rootDir>/tests/mocks/slug.ts",

        "^@controllers/(.*)$": "<rootDir>/src/controllers/$1",
        "^@helpers/(.*)$": "<rootDir>/src/helpers/$1",
        "^@middlewares/(.*)$": "<rootDir>/src/middlewares/$1",
        "^@resources/(.*)$": "<rootDir>/src/resources/$1",
        "^@services/(.*)$": "<rootDir>/src/services/$1",
        "^@utils/(.*)$": "<rootDir>/src/utils/$1",
        "^@prisma/(.*)$": "<rootDir>/prisma/generated/$1",
    },
};
