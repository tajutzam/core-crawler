import Controller from "./Controller";
import type { Request, Response } from "express";
import { AuthMiddleware } from "../middlewares";
import { UserResource } from "@resources/index";
import Joi from "joi";
import { joiValidate } from "@helpers/Joi";
import { autobind } from "@utils/Autobind";
import AuthService from "@services/AuthService";
import { prisma } from "@helpers/Prisma";

class AuthController extends Controller {
    private service: AuthService;

    constructor() {
        super();
        this.service = new AuthService();
        autobind(this);
        this.routes();
    }

    public routes(): void {
        this.router.post("/register", this.register);
        this.router.post("/login", this.login);
        this.router.post("/verify-otp", this.verifyOtp);
        this.router.post("/logout", AuthMiddleware, this.logout);
        this.router.post("/refresh", this.refreshAccessToken);
    }

    public register = async (req: Request, res: Response) => {
        try {
            const schema = Joi.object({
                name: Joi.string().required(),
                phonenumber: Joi.string().required(),
                username: Joi.string().required(),
                email: Joi.string().email().required(),
                password: Joi.string().min(6).required()
            });

            const errors = await joiValidate(req, schema);
            if (errors) return super.badRequest(res, errors);

            const user = await this.service.register(req.body);
            return super.success(res, { user: new UserResource().get(user) });
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    };

    public login = async (req: Request, res: Response) => {
        try {
            const schema = Joi.object({
                username: Joi.string().required(),
                password: Joi.string().required(),
            });

            const errors = await joiValidate(req, schema);
            if (errors) return super.badRequest(res, errors);

            const tokens = await this.service.login(req.body);
            return super.success(res, tokens);
        } catch (error: any) {
            return super.unauthorized(res, null, error.message);
        }
    };

    public verifyOtp = async (req: Request, res: Response) => {
        try {
            const schema = Joi.object({
                phonenumber: Joi.string().required(),
                otp: Joi.string().required(),
            });

            const errors = await joiValidate(req, schema);
            if (errors) return super.badRequest(res, errors);

            const tokens = await this.service.verifyOtpLogin(req.body);
            return super.success(res, tokens);
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    };

    public refreshAccessToken = async (req: Request, res: Response) => {
        try {
            const result = await this.service.refresh(req.body.refreshToken);
            return super.success(res, result);
        } catch (error: any) {
            return super.unauthorized(res, error.message);
        }
    };

    public logout = async (req: Request, res: Response) => {
        try {
            const { user, token } = req.body; // Dari AuthMiddleware
            await prisma.token.deleteMany({
                where: { user_id: user.id, accessToken: token }
            });
            return super.success(res, "Logged out successfully");
        } catch (_error: any) {
            return super.error(res);
        }
    };

    public getRouter() { return this.router; }
}

export default new AuthController().getRouter();