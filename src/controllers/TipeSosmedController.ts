import type { Request, Response, Router } from "express";
import Controller from "./Controller";
import { TipeSosmedResource } from "@resources/index";
import Joi from "joi";
import { autobind } from "@utils/Autobind";
import TipeSosmedService from "@services/TipeSosmedService";
import { joiValidate } from "@helpers/Joi";

class TipeSosmedController extends Controller {
    private service: TipeSosmedService;

    constructor() {
        super();
        this.service = new TipeSosmedService();
        autobind(this);
        this.routes();
    }

    public routes(): void {
        this.router.get("/", this.index);
        this.router.get("/:id", this.show);
        this.router.post("/", this.store);
        this.router.put("/:id", this.update);
        this.router.delete("/:id", this.destroy);
    }

    private async index(req: Request, res: Response) {
        try {
            const items = await this.service.findAll();
            return super.success(res, new TipeSosmedResource().collection(items));
        } catch (error: any) {
            return super.error(res, error.message);
        }
    }

    private async show(req: Request, res: Response) {
        try {
            const item = await this.service.findOne(Number(req.params.id));
            return super.success(res, new TipeSosmedResource().get(item));
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    private async store(req: Request, res: Response) {
        try {
            const schema = Joi.object({
                name: Joi.string().required(),
            });

            const errors = await joiValidate(req, schema);
            if (errors) return super.badRequest(res, errors);

            const item = await this.service.create(req.body);
            return super.success(res, new TipeSosmedResource().get(item));
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    private async update(req: Request, res: Response) {
        try {
            const schema = Joi.object({
                name: Joi.string().required(),
            });

            const errors = await joiValidate(req, schema);
            if (errors) return super.badRequest(res, errors);

            const updated = await this.service.update(Number(req.params.id), req.body);
            return super.success(res, new TipeSosmedResource().get(updated));
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    private async destroy(req: Request, res: Response) {
        try {
            await this.service.delete(Number(req.params.id));
            return super.success(res, "Tipe Sosmed deleted successfully");
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    public getRouter(): Router { return this.router; }
}

export default new TipeSosmedController().getRouter();
