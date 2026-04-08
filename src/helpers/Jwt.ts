import jwt from "jsonwebtoken";
import type { SignOptions } from "jsonwebtoken";

const secretAccessToken = process.env.JWT_SECRET_ACCESS_TOKEN || "secret_access";
const expiredAccessToken = process.env.JWT_EXPIRED_ACCESS_TOKEN || "1d";

const secretRefreshToken = process.env.JWT_SECRET_REFRESH_TOKEN || "secret_refresh";
const expiredRefreshToken = process.env.JWT_EXPIRED_REFRESH_TOKEN || "7d";

type Payload = {
    phonenumber: string;
};

export const getRefreshToken = (payload: Payload): string => {
    return jwt.sign(payload, secretRefreshToken, { 
        expiresIn: expiredRefreshToken 
    } as SignOptions);
};

export const getAccessToken = (payload: Payload): string => {
    return jwt.sign(payload, secretAccessToken, { 
        expiresIn: expiredAccessToken 
    } as SignOptions);
};

export const verifyRefreshToken = (token: string): any => {
    return jwt.verify(token, secretRefreshToken);
};

export const verifyAccessToken = (token: string): any => {
    return jwt.verify(token, secretAccessToken);
};