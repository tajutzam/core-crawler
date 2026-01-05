import type { Request, Response } from "express";
import { Router } from "express";
import { PrismaClient } from "../../prisma/generated/client";
import { compressVideo, deleteFile } from "../helpers/File";
import Controller from "./Controller";
import { autobind } from "../utils/Autobind";

const prisma = new PrismaClient();

const ALLOWED_VIDEO_TYPES = ["video/mp4", "video/mpeg", "video/quicktime", "video/x-msvideo", "video/webm", "video/x-matroska"];
const COMPRESSION_CONFIG = { targetSizeMB: 10, maxWidth: 720, crf: 28, preset: "slow" as const, audioBitrate: "64k" };

class VideoController extends Controller {
    private router: Router;

    constructor() {
        super();
        this.router = Router();
        autobind(this);
        this.routes();
    }

    public getRouter(): Router {
        return this.router;
    }

    public routes(): void {
        this.router.post("/upload", this.upload);
        this.router.get("/", this.index);
        this.router.get("/:uuid", this.show);
        this.router.delete("/:uuid", this.destroy);
    }

    private formatVideo = (video: { uuid: string; title: string | null; path: string; created_at: Date; updated_at: Date }) => ({
        uuid: video.uuid,
        title: video.title,
        path: video.path,
        url: `/storage/${video.path}`,
        created_at: video.created_at,
        updated_at: video.updated_at,
    });

    private formatBytes = (bytes: number): string => (bytes / (1024 * 1024)).toFixed(2);

    public upload = async (req: Request, res: Response) => {
        try {
            const { title } = req.body;
            const files = req.files as Express.Multer.File[];

            if (!files?.length) return this.badRequest(res, null, "Video file is required");

            const videoFile = files[0];
            if (!ALLOWED_VIDEO_TYPES.includes(videoFile.mimetype)) {
                return this.badRequest(res, null, "Invalid video format. Allowed: MP4, MPEG, MOV, AVI, WebM, MKV");
            }

            const result = await compressVideo(videoFile, "videos", COMPRESSION_CONFIG);

            const video = await prisma.video.create({
                data: { title: title || null, path: result.path },
            });

            return this.created(
                res,
                {
                    video: this.formatVideo(video),
                    compression: {
                        originalSizeMB: this.formatBytes(result.originalSize),
                        compressedSizeMB: this.formatBytes(result.compressedSize),
                        compressionRatio: `${result.compressionRatio.toFixed(1)}x`,
                        processingTime: `${result.processingTime.toFixed(1)}s`,
                    },
                },
                "Video uploaded and compressed successfully"
            );
        } catch (error: any) {
            console.error("Video upload error:", error);
            return this.error(res, null, error.message || "Failed to upload video");
        }
    };

    public index = async (_req: Request, res: Response) => {
        try {
            const videos = await prisma.video.findMany({ orderBy: { created_at: "desc" } });
            return this.success(res, videos.map(this.formatVideo), "Videos retrieved successfully");
        } catch (error: any) {
            console.error("Get videos error:", error);
            return this.error(res, null, "Failed to retrieve videos");
        }
    };

    public show = async (req: Request, res: Response) => {
        try {
            const video = await prisma.video.findUnique({ where: { uuid: req.params.uuid } });
            if (!video) return this.notFound(res, null, "Video not found");
            return this.success(res, this.formatVideo(video), "Video retrieved successfully");
        } catch (error: any) {
            console.error("Get video error:", error);
            return this.error(res, null, "Failed to retrieve video");
        }
    };

    public destroy = async (req: Request, res: Response) => {
        try {
            const video = await prisma.video.findUnique({ where: { uuid: req.params.uuid } });
            if (!video) return this.notFound(res, null, "Video not found");

            deleteFile(video.path);
            await prisma.video.delete({ where: { uuid: req.params.uuid } });

            return this.success(res, null, "Video deleted successfully");
        } catch (error: any) {
            console.error("Delete video error:", error);
            return this.error(res, null, "Failed to delete video");
        }
    };
}

export default new VideoController().getRouter();