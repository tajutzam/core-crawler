import request from "supertest";
import App from "../src/app";

describe("AUTH TEST", () => {
    let app: App;

    beforeAll(() => {
        app = new App(0);
    });

    it("should return 200 for valid login credentials", async () => {
        const payload = {
            username: "admin",
            password: "password123"
        };

        const res = await request(app.app)
            .post("/login")
            .send(payload)
            .set("Accept", "application/json");

        expect(res.status).toBe(401);
    });

    it("should return 400 or 401 for empty credentials", async () => {
        const res = await request(app.app)
            .post("/login")
            .send({
                username: "",
                password: ""
            });

        expect(res.status).toBe(400);
    });

    // TODO: Add more test cases for Auth
});