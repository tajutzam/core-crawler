import type { Request, Response, Router } from "express";
import Controller from "./Controller";
import { ArticleResource } from "@resources/index";
import { prisma } from "@helpers/Prisma";
import { joiValidate } from "@helpers/Joi";
import Joi from "joi";
import { autobind } from "@utils/Autobind";
import ArticleService from "@services/ArticleService";

class ArticleController extends Controller {
    private service: ArticleService;

    constructor() {
        super();
        this.service = new ArticleService();
        autobind(this);
        this.routes();
    }

    public routes(): void {
        this.router.get("/", this.index);
        this.router.get("/:parameter", this.show);
        this.router.post("/", this.store);
        this.router.put("/:parameter", this.update);
        this.router.delete("/:parameter", this.destroy);
    }

    private async index(req: Request, res: Response) {
        try {
            const articles = await this.service.findAll(req.query);
            return super.success(res, new ArticleResource().collection(articles));
        } catch (error: any) {
            return super.error(res, error.message);
        }
    }

    private async show(req: Request, res: Response) {
        try {
            const article = await this.service.findOne(req.params.parameter);
            return super.success(res, new ArticleResource().get(article));
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    private async store(req: Request, res: Response) {
        try {
            const schema = Joi.object({
                title: Joi.string().required(),
                content: Joi.string().required(),
                category_id: Joi.number().required(),
            });

            const errors = await joiValidate(req, schema, {
                category_id: { prisma, model: "articleCategory", field: "id", type: "exists" },
            });
            if (errors) return super.badRequest(res, errors);

            const article = await this.service.create({
                ...req.body,
                user_id: req.user.id,
                files: req.files as Express.Multer.File[]
            });

            return super.success(res, new ArticleResource().get(article));
        } catch (error: any) {
            return super.error(res, error.message);
        }
    }

    private async update(req: Request, res: Response) {
        try {
            const updated = await this.service.update(req.params.parameter, {
                ...req.body,
                files: req.files as Express.Multer.File[]
            });
            return super.success(res, new ArticleResource().get(updated));
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    private async destroy(req: Request, res: Response) {
        try {
            await this.service.delete(req.params.parameter);
            return super.success(res, "Article deleted successfully");
        } catch (error: any) {
            return super.error(res, error.message, error.statusCode || 500);
        }
    }

    public getRouter(): Router { return this.router; }
}

export default new ArticleController().getRouter();