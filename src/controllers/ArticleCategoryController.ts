import type { Request, Response, Router } from "express";
import Controller from "./Controller";
import { joiValidate } from "@helpers/Joi";
import Joi from "joi";
import { autobind } from "@utils/Autobind";
import { prisma } from "@helpers/Prisma";
import ArticleCategoryService from "@services/ArticleCategoryService";

class ArticleCategoryController extends Controller {
    private service: ArticleCategoryService;

    constructor() {
        super();
        this.service = new ArticleCategoryService();
        autobind(this);
        this.routes();
    }

    public routes(): void {
        this.router.get("/", this.index);
        this.router.get("/:parameter", this.show);
        this.router.post("/", this.store);
        this.router.put("/:id", this.update);
        this.router.delete("/:parameter", this.destroy);
    }

    private async index(req: Request, res: Response) {
        try {
            const schema = Joi.object({
                page: Joi.number().integer().min(1).optional(),
                perPage: Joi.number().integer().min(1).optional(),
                search: Joi.string().allow("").optional(),
                all: Joi.string().valid("true", "false").optional(),
                orderby: Joi.string().optional(),
                order: Joi.string().valid("asc", "desc").optional(),
            });

            const errors = await joiValidate(req, schema);
            if (errors) return super.badRequest(res, errors);

            const categories = await this.service.findAll(req.query);
            return super.success(res, categories);
        } catch (error: any) {
            return super.error(res, error.message);
        }
    }

    private async show(req: Request, res: Response) {
        try {
            const category = await this.service.findOne(req.params.parameter);
            return super.success(res, category);
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    private async store(req: Request, res: Response) {
        try {
            const schema = Joi.object({ name: Joi.string().required() });
            const errors = await joiValidate(req, schema, { 
                name: { prisma, model: "articleCategory", field: "name", type: "unique" } 
            });
            if (errors) return super.badRequest(res, errors);

            const category = await this.service.create(req.body);
            return super.success(res, category);
        } catch (error: any) {
            return super.error(res, error.message);
        }
    }

    private async update(req: Request, res: Response) {
        try {
            const { id } = req.params;
            const schema = Joi.object({ name: Joi.string().optional() });
            const errors = await joiValidate(req, schema, {
                name: { prisma, model: "articleCategory", field: "name", type: "unique", exceptId: +id },
            });
            if (errors) return super.badRequest(res, errors);

            const updated = await this.service.update(+id, req.body);
            return super.success(res, updated);
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    private async destroy(req: Request, res: Response) {
        try {
            await this.service.delete(req.params.parameter);
            return super.success(res, "Category deleted successfully");
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    public getRouter(): Router { return this.router; }
}

export default new ArticleCategoryController().getRouter();