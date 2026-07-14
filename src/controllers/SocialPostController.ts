import type { Request, Response, Router } from "express";
import Controller from "./Controller";
import { SocialPostResource } from "@resources/index";
import Joi from "joi";
import { autobind } from "@utils/Autobind";
import SocialPostService from "@services/SocialPostService";
import { joiValidate } from "@helpers/Joi";
import { prisma } from "@helpers/Prisma";

class SocialPostController extends Controller {
    private service: SocialPostService;

    constructor() {
        super();
        this.service = new SocialPostService();
        autobind(this);
        this.routes();
    }

    public routes(): void {
        this.router.get("/", this.index);
        this.router.get("/:uuid", this.show);
        this.router.post("/", this.store);
        this.router.put("/:uuid", this.update);
        this.router.delete("/:uuid", this.destroy);
    }

    private async index(req: Request, res: Response) {
        try {
            const items = await this.service.findAll(req.query);
            return super.success(res, new SocialPostResource().collection(items));
        } catch (error: any) {
            return super.error(res, error.message);
        }
    }

    private async show(req: Request, res: Response) {
        try {
            const item = await this.service.findOne(Number(req.params.id));
            return super.success(res, new SocialPostResource().get(item));
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    private async store(req: Request, res: Response) {
        try {
            const schema = Joi.object({
                text: Joi.string().required().messages({
                    "string.empty": "Text tidak boleh kosong",
                }),
                likes: Joi.number().optional().default(0),
                comment: Joi.string().optional(),
                tipe_sosmed_id: Joi.number().required(),
            });

            const errors = await joiValidate(req, schema, {
                tipe_sosmed_id: { prisma, model: "tipeSosmed", field: "id", type: "exists" },
            });
            if (errors) return super.badRequest(res, errors);

            const item = await this.service.create({
                ...req.body,
                user_id: req.user.id,
            });

            return super.success(res, new SocialPostResource().get(item));
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    private async update(req: Request, res: Response) {
        try {
            const schema = Joi.object({
                text: Joi.string().optional(),
                likes: Joi.number().optional(),
                comment: Joi.string().optional(),
                tipe_sosmed_id: Joi.number().optional(),
            });

            const errors = await joiValidate(req, schema, {
                tipe_sosmed_id: { prisma, model: "tipeSosmed", field: "id", type: "exists" },
            });
            if (errors) return super.badRequest(res, errors);

            const updated = await this.service.update(Number(req.params.id), req.body);
            return super.success(res, new SocialPostResource().get(updated));
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    private async destroy(req: Request, res: Response) {
        try {
            await this.service.delete(Number(req.params.id));
            return super.success(res, "Social Post deleted successfully");
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    public getRouter(): Router { return this.router; }
}

export default new SocialPostController().getRouter();
