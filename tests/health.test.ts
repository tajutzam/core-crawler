
process.env.NODE_ENV = "test";


import request from "supertest";
import App from "../src/app";

describe("TEST ", () => {
    let app: App;

    beforeAll(() => {
        app = new App(0);
    });

    it("should return ok", async () => {
        const res = await request(app.app).get("/");
        expect(res.status).toBe(404);
    });
});
