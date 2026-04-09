import request from "supertest";
import App from "../src/app";
import { string } from "joi";

describe("AUTH TEST", () => {
    let app: App;

    beforeAll( async () => {
        app = new App(0);
        await app.bootstrap()
    });

    it("should return 401 for invalid credentials", async () => {
        const payload = {
            username: "admin1112312",
            password: "salah12312312"
        };

        const res = await request(app.app)
            .post("/api/v1/login")
            .send(payload)
            .set("Accept", "application/json");

        expect(res.status).toBe(401);
        expect(res.body).toMatchObject({
            status: 401,
            message: expect.any(String)
        })
    });

    it("should return 400  for bad req", async () => {
        const res = await request(app.app)
            .post("/api/v1/login")
            .send({
                username: "",
                password: ""
            });

        expect(res.status).toBe(400);
        expect(res.body).toMatchObject({
            status: 400,
            message: expect.any(String),
            data: expect.anything()
        })
    });

});