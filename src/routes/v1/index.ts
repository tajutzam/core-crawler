import { Router } from "express";
import {
    AuthController,
    ArticleController,
    ArticleCategoryController,
    VideoController
} from "@controllers/index";

import {
    AuthMiddleware
} from "@middlewares/index";

const router = Router();


router.use("/", AuthController);
router.use("/article-categories", AuthMiddleware, ArticleCategoryController);
router.use("/articles", AuthMiddleware, ArticleController);

export default router;