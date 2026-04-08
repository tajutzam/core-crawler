import Controller from "./Controller";
import type { Request, Response, Router } from "express";
import { prisma } from "@helpers/Prisma";
import { SocketService } from "@services/Socket";
import { autobind } from "@utils/Autobind";
import { joiValidate } from "@helpers/Joi";
import Joi from "joi";
import { saveFile } from "@helpers/File";
import { getCache } from "@helpers/Cache";

class MessageController extends Controller {
    constructor() {
        super();
        autobind(this);
        this.routes();
    }

    public getRouter(): Router {
        return this.router;
    }

    public routes(): void {
        this.router.get("/", this.contactIndex);
        this.router.get("/:user_id", this.index);
        this.router.post("/:user_id", this.store);
        this.router.put("/:user_id/:id", this.update);
        this.router.delete("/:user_id/:id", this.destroy);
    }

    public async contactIndex(req: Request, res: Response): Promise<Response> {
        try {
            const { page = 1, perPage = 10 } = req.query;
            
            const parsedPage = parseInt(page.toString());
            const parsedPerPage = parseInt(perPage.toString());
            const skipCount = (parsedPage - 1) * parsedPerPage;

            const users = await prisma.user.findMany({
                skip: skipCount,
                take: parsedPerPage,
                distinct: ["id"],
                where: {
                    messagesReceived: {
                        some: {
                            sender: {
                                id: req.user.id,
                            },
                        },
                    },
                },
            });

            return super.success(
                res,
                users.map((user) => {
                    // eslint-disable-next-line @typescript-eslint/no-unused-vars
                    const { password, ...userWithoutSensitiveData } = user;
                    return userWithoutSensitiveData;
                })
            );
        } catch (error: any) {
            console.error(error);
            return super.error(res);
        }
    }

    public async index(req: Request, res: Response): Promise<Response> {
        try {
            const { page = 1, perPage = 10 } = req.query;
            const { user_id: userId } = req.params; // Aliasing ke camelCase

            const parsedPage = parseInt(page.toString());
            const parsedPerPage = parseInt(perPage.toString());
            const skipCount = (parsedPage - 1) * parsedPerPage;

            const messages = await prisma.message.findMany({
                where: {
                    OR: [
                        { sender_id: req.user.id, receiver_id: parseInt(userId) },
                        { sender_id: parseInt(userId), receiver_id: req.user.id },
                    ],
                },
                skip: skipCount,
                take: parsedPerPage,
                orderBy: {
                    created_at: "asc",
                },
            });
            return super.success(res, messages);
        } catch (error: any) {
            console.error(error);
            return super.error(res);
        }
    }

    public async store(req: Request, res: Response): Promise<Response> {
        try {
            const { user_id: userId } = req.params;
            const validationErrors = await joiValidate(
                req,
                Joi.object({
                    content: Joi.string().optional(),
                    medias: Joi.array().items(Joi.object()).optional(),
                })
            );
            if (validationErrors) return super.badRequest(res, validationErrors);

            let processedMedias:any[] = [];
            if (req.body.medias && req.body.medias.length > 0) {
                const files = req.body.medias as Express.Multer.File[];
                processedMedias = await Promise.all(
                    files.map(async (file) => {
                        const savedFile = await saveFile(file, "messages");
                        return {
                            filename: file.originalname,
                            filepath: savedFile,
                            filetype: file.mimetype,
                            filesize: file.size,
                        };
                    })
                );
            }

            const message = await prisma.message.create({
                data: {
                    sender_id: req.user.id,
                    receiver_id: parseInt(userId),
                    content: req.body.content || null,
                    medias: processedMedias.length > 0
                        ? {
                              create: processedMedias.map((media) => ({
                                  filename: media.filename,
                                  filepath: media.filepath,
                                  filetype: media.filetype,
                                  filesize: media.filesize,
                              })),
                          }
                        : undefined,
                },
                include: {
                    medias: true,
                },
            });

            const receiverSocketId = (await getCache(`socket:${userId}`)) as string | null;
            if (receiverSocketId) {
                SocketService.getIO().to(receiverSocketId).emit("message", message);
            }

            return super.success(res);
        } catch (error: any) {
            console.error(error);
            return super.error(res);
        }
    }

    public async update(req: Request, res: Response): Promise<Response> {
        try {
            const { user_id: userId, id } = req.params;
            const validationErrors = await joiValidate(
                req,
                Joi.object({
                    content: Joi.string().required(),
                })
            );
            if (validationErrors) return super.badRequest(res, validationErrors);

            const message = await prisma.message.update({
                where: {
                    id: parseInt(id),
                    sender_id: req.user.id,
                    receiver_id: parseInt(userId),
                    content: {
                        not: null,
                    },
                },
                data: {
                    content: req.body.content || null,
                },
            });

            const receiverSocketId = (await getCache(`socket:${userId}`)) as string | null;
            if (receiverSocketId) {
                SocketService.getIO().to(receiverSocketId).emit("message", message);
            }

            return super.success(res);
        } catch (error: any) {
            console.error(error);
            return super.error(res);
        }
    }

    public async destroy(req: Request, res: Response): Promise<Response> {
        try {
            const { user_id: userId, id } = req.params;
            await prisma.message.delete({
                where: {
                    id: parseInt(id),
                    sender_id: req.user.id,
                    receiver_id: parseInt(userId),
                },
            });

            return super.success(res);
        } catch (error: any) {
            console.error(error);
            return super.error(res);
        }
    }
}

export default new MessageController().getRouter();