import { Router } from "express";
import {
    AuthController,
    ArticleController,
    ArticleCategoryController,

    TipeSosmedController,
    SocialPostController,
    ScrapingInstagramController
} from "@controllers/index";

import {
    AuthMiddleware
} from "@middlewares/index";

const router = Router();


router.use("/", AuthController);
router.use("/article-categories", AuthMiddleware, ArticleCategoryController);
router.use("/articles", AuthMiddleware, ArticleController);
router.use("/tipe-sosmed", AuthMiddleware, TipeSosmedController);
router.use("/social-posts", AuthMiddleware, SocialPostController);
router.use("/scraping-instagram", ScrapingInstagramController);

export default router;