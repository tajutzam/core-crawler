import fs from "fs";
import path from "path";

const name = process.argv[2];

if (!name) {
    console.error("Test name is required. Example:");
    console.error("pnpm make:test User");
    process.exit(1);
}

const testsDir = path.join(process.cwd(), "tests");

if (!fs.existsSync(testsDir)) {
    fs.mkdirSync(testsDir, { recursive: true });
}

const fileName = `${name}.test.ts`;
const filePath = path.join(testsDir, fileName);

if (fs.existsSync(filePath)) {
    console.error(`Test file "${fileName}" already exists!`);
    process.exit(1);
}

const template = `
import request from "supertest";
import App from "../src/app";

describe("${name.toUpperCase()} TEST", () => {
    let app: App;

    beforeAll( async () => {
        app = new App(0);
        app.bostrap()
    });

    it("should return 404 for unknown route", async () => {
        const res = await request(app.app).get("/unknown-route-test");
        expect(res.status).toBe(404);
    });

    // TODO: Add test cases for ${name}
});
`;

fs.writeFileSync(filePath, template.trim());

console.log(`Test created: tests/${fileName}`);