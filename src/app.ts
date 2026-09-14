import "dotenv/config";
import express from "express";
import type { Application, Request, Response, NextFunction, RequestHandler } from "express";
import http from "http";
import { initCronLeader } from "@services/Crons";
import { prisma } from "@helpers/Prisma";
import { errsole, initializeErrsole } from "@services/Errsole";
import { ApiKeyMiddleware, MulterMiddleware, MorganMiddleware } from "@middlewares/index";
import cors from "cors";
import compression from "compression";
import helmet from "helmet";
import path from "path";
import Routes from "@routes/index";
import swaggerUi from "swagger-ui-express";
import SwaggerParser from "@apidevtools/swagger-parser";
import { apiReference } from "@scalar/express-api-reference";
import { createBullBoard } from "@bull-board/api";
import { BullAdapter } from "@bull-board/api/bullAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { backupQueue } from "@services/jobs/PostgreSQLBackupJob";

class App {
    public app: Application;
    public port: number;
    public server: http.Server;
    private serverAdapter: ExpressAdapter;

    constructor(port: number) {
        initializeErrsole();
        this.app = express();
        this.serverAdapter = new ExpressAdapter();
        this.server = http.createServer(this.app);
        this.port = port;

        const isProduction = process.env.NODE_ENV === "production";
        const basePath = isProduction ? "/backend/bull-queues" : "/bull-queues";
        this.serverAdapter.setBasePath(basePath);

        const adapters: BullAdapter[] = [];
        adapters.push(new BullAdapter(backupQueue));

        createBullBoard({
            queues: adapters,
            serverAdapter: this.serverAdapter,
        });

        this.middlewares();
    }

    public async bootstrap() {
        await this.initDocumentations();
        this.routes();
    }

    public async initDocumentations() {
        try {
            const api = await SwaggerParser.bundle(path.join(process.cwd(), "src/docs/openapi.yaml"));

            const swaggerOptions = {
                swaggerOptions: {
                    persistAuthorization: true,
                },
            };

            this.app.use("/docs", swaggerUi.serve, swaggerUi.setup(api, swaggerOptions));
            this.app.use(
                "/reference",
                apiReference({
                    theme: "purple",
                    spec: {
                        content: api,
                    },
                })
            );
            console.log(`Swagger running at http://localhost:${this.port}/docs`);
            console.log(`Scalar API Reference running at http://localhost:${this.port}/reference`);
        } catch (error) {
            console.error("Swagger init error:", error);
        }
    }

    public middlewares(): void {
        this.app.set("trust proxy", true);

        if (process.env.NODE_ENV != "test") {
            this.app.use("/errsole", errsole.expressProxyMiddleware());
            this.app.use(MorganMiddleware);
            this.app.use(MulterMiddleware);
            this.app.use(ApiKeyMiddleware);
            this.setupCors();
        }

        this.app.use(express.json());
        this.app.use(express.urlencoded({ extended: true }));
        this.app.use(compression());

        if (process.env.NODE_ENV != "development") {
            this.app.use(
                helmet({
                    crossOriginResourcePolicy: false,
                    crossOriginEmbedderPolicy: false,
                })
            );
        }

        if (process.env.NODE_ENV != "test") {
            this.app.use("/storage", express.static(process.env.STORAGE_PATH || path.join(__dirname, "public/storage/media")));
        }
    }

    private setupCors() {
        const rawOrigins = process.env.CORS_ORIGINS || "";
        const allowedOrigins = rawOrigins
            .split(",")
            .map((o) => o.trim())
            .filter((o) => o.length > 0);

        console.log("Allowed CORS Origins:", allowedOrigins);

        this.app.use(
            cors({
                origin: (origin, callback) => {
                    if (!origin) return callback(null, true);

                    if (allowedOrigins.includes(origin)) {
                        return callback(null, true);
                    }

                    console.warn("CORS blocked for origin:", origin);
                    return callback(new Error("Not allowed by CORS"));
                },
                credentials: true,
            })
        );
    }

    public routes(): void {
        // insert routes here

        this.app.use("/api", Routes);
        this.app.use("/bull-queues", this.serverAdapter.getRouter());

        // Handle unknown routes (catch-all route)
        const notFoundHandler: RequestHandler = (_req: Request, res: Response, _next: NextFunction): void => {
            res.status(404).json({
                data: null,
                message: "Route not found",
                status: 404,
            });
        };

        this.app.all("*", notFoundHandler); // Use the function handler directly
    }

    public async listen(): Promise<void> {
        await this.bootstrap();

        this.server.listen(this.port, async () => {
            console.log(`App running on port: ${this.port}`);

            try {
                await prisma.$connect();
                await initCronLeader();
            } catch (err) {
                console.error(err);
                process.exit(1);
            }
        });

        process.on("SIGTERM", this.gracefulShutdown.bind(this));
        process.on("SIGINT", this.gracefulShutdown.bind(this));

        process.on("uncaughtException", (err) => {
            console.error("Uncaught Exception:", err);
            this.gracefulShutdown();
        });

        process.on("unhandledRejection", (reason) => {
            console.error("Unhandled Promise Rejection:", reason);
            this.gracefulShutdown();
        });
    }

    private async gracefulShutdown(): Promise<void> {
        console.log("Gracefully shutting down...");

        const forcedExitTimeout = setTimeout(() => {
            console.error("Forced shutdown initiated after timeout");
            process.exit(1);
        }, 10000);

        try {
            await Promise.all([prisma.$disconnect()]);

            this.server.close(() => {
                console.log("Server closed successfully");
                clearTimeout(forcedExitTimeout);
                process.exit(0);
            });
        } catch (err) {
            console.error("Error during shutdown:", err);
            clearTimeout(forcedExitTimeout);
            process.exit(1);
        }
    }
}

export default App;
