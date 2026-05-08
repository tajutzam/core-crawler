import type { Request, Response } from "express";
import Controller from "./Controller";
import { Prisma, prisma } from "@helpers/Prisma";
import AuthMiddleware from "@middlewares/AuthMiddleware";
import ApiKeyMiddleware from "@middlewares/ApiKeyMiddleware";
import { autobind } from "@utils/Autobind";

class LogController extends Controller {

    constructor() {
        super();
        autobind(this);
        this.routes();
    }

    public routes(): void {
        this.router.get("/", ApiKeyMiddleware, this.getLogs);
        this.router.get("/data", ApiKeyMiddleware, AuthMiddleware, this.data);
    }

    public getRouter() {
        return this.router;
    }

    public async data(req: Request, res: Response) {
        try {
            const users = await prisma.user.findMany();
            const models = Object.values(Prisma.ModelName).filter(
                (model) => !["AuditLog", "Token", "Otp"].includes(model)
            );
            const activities = ["CREATE", "UPDATE", "DELETE"];
            return super.success(res,{
                data: {
                    users,
                    models,
                    activities,
                },
            }, "Data retrieved successfully");
        } catch (error) {
            console.error("Error fetching data:", error);
            return super.error(res, "Failed to retrieve data");
        }
    }

    public async getLogs(req: Request, res: Response) {
        try {
            const page = parseInt(req.query.page as string) || 1;
            const limit = parseInt(req.query.limit as string) || 10;
            const skip = (page - 1) * limit;
            const model = req.query.model as string | undefined;
            const operation = req.query.operation as string | undefined;
            const search = req.query.search as string | undefined;
            const startDate = req.query.start_date as string | undefined;
            const endDate = req.query.end_date as string | undefined;

            const [logs, total] = await Promise.all([
                prisma.auditLog.findMany({
                    where: {
                        ...(model && { model }),
                        ...(operation && { operation }),
                        ...(startDate &&
                            endDate && {
                                created_at: {
                                    gte: new Date(startDate),
                                    lte: new Date(endDate),
                                },
                            }),
                        ...(search && {
                            OR: [
                                { model: { contains: search } },
                                { operation: { contains: search } },
                                { User: { OR: [{ name: { contains: search } }, { email: { contains: search } }] } },
                            ],
                        }),
                    },
                    skip: skip,
                    take: limit,
                    orderBy: {
                        created_at: "desc",
                    },
                    include: {
                        User: {
                            select: {
                                name: true,
                                email: true,
                            },
                        },
                    },
                }),
                prisma.auditLog.count({
                    where: {
                        ...(model && { model }),
                        ...(operation && { operation }),
                        ...(search && {
                            OR: [
                                { model: { contains: search } },
                                { operation: { contains: search } },
                                { User: { OR: [{ name: { contains: search } }, { email: { contains: search } }] } },
                            ],
                        }),
                    },
                }),
            ]);

            const totalPages = Math.ceil(total / limit);

            const mappedLogs = logs.map((log) => {
                const date = new Date(log.created_at);
                date.setHours(date.getHours() + 7);

                return {
                    ...log,
                    created_at: date.toISOString(), 
                };
            });

            return super.success(res, {
                data: mappedLogs,
                meta: {
                    total: total,
                    last_page: totalPages,
                    page,
                    limit: limit,
                },
            }, "Logs retrieved successfully");
        } catch (error) {
            console.error("Error fetching logs:", error);
            return super.error(res, "Failed to retrieve logs");
        }
    }
}

export default new LogController().getRouter();
