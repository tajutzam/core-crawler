import { Router } from "express";
import {
    NotificationController,
    AuthController,
    ArticleController,
    ArticleCategoryController,
    MessageController,
    VideoController
} from "@controllers/index";

import {
    AuthMiddleware
} from "@middlewares/index";

const router = Router();


router.use("/", AuthController);
router.use("/videos", VideoController);
router.use("/notifications", AuthMiddleware, NotificationController);
router.use("/article-categories", AuthMiddleware, ArticleCategoryController);
router.use("/articles", AuthMiddleware, ArticleController);
router.use("/messages", AuthMiddleware, MessageController);

export default router;