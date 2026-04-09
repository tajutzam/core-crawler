import type { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "@helpers/Jwt";
import { prisma } from "@helpers/Prisma";

const authMiddleware = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const token = req.headers.authorization?.split(" ")[1];
        if (!token) {
            return res.status(401).json({
                data: null,
                message: "Unauthenticated",
                status: 401,
            });
        }

        let decoded;
        try {
            decoded = verifyAccessToken(token);
        } catch (error) {
            console.log(error)
            return res.status(401).json({
                data: null,
                message: "expired_token",
                status: 401,
            });
        }

        // Variabel lokal menggunakan camelCase
        const dbToken = await prisma.token.findFirst({
            where: {
                accessToken: token,
            },
        });

        if (!dbToken) {
            return res.status(401).json({
                data: null,
                message: "Unauthenticated",
                status: 401,
            });
        }

        const user = await prisma.user.findFirst({
            where: {
                phonenumber: decoded.phonenumber,
            },
        });

        if (!user) {
            return res.status(401).json({
                data: null,
                message: "Unauthenticated",
                status: 401,
            });
        }

        req.user = {
            ...user,
            token: dbToken.accessToken,
        };

        next();
    } catch (error: any) {
        console.error(error);
        return res.status(500).json({
            data: error.message,
            message: "Internal Server Error",
            status: 500,
        });
    }
};

export default authMiddleware;