import type { User as PrismaUser } from "@prisma/client";

type User = PrismaUser & {
    token: string;
};

declare global {
    namespace Express {
        interface Request {
            user: User;
        }
    }
}

declare module "ffmpeg-static" {
    const ffmpegPath: string | null;
    export default ffmpegPath;
}

export {};
