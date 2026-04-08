import { randomBytes } from 'crypto';
import { prisma } from "@helpers/Prisma";
import { ms } from 'humanize-ms';

// Variabel global menggunakan camelCase
const otpExpiredTime = ms(process.env.OTP_EXPIRED_TIME || "5m");
const otpThrottleLimit = ms(process.env.OTP_THROTTLE_LIMIT || "1m");
const otpTryDailyLimit = parseInt(process.env.OTP_TRY_DAILY_LIMIT || "10");

export const generateOtp = (): string => {
    const randomNumber = randomBytes(4).readUInt32BE() % 1000000;
    return randomNumber.toString().padStart(6, '0');
};

export const checkThrottle = async (phonenumber: string, type: string): Promise<{ throttling: boolean; remaining: number }> => {
    const otpData = await prisma.otp.findFirst({
        where: {
            user: {
                phonenumber,
            },
            type: type,
        },
        orderBy: {
            created_at: "desc", // Tetap sesuai skema DB
        },
    });
    
    if (!otpData) return { throttling: false, remaining: 0 };

    const timeSinceLastOtp = (new Date().getTime() - new Date(otpData.created_at).getTime());
    if (timeSinceLastOtp < otpThrottleLimit) {
        return { 
            throttling: true, 
            remaining: Math.floor((otpThrottleLimit - timeSinceLastOtp) / 1000) 
        };
    }

    return { throttling: false, remaining: 0 };
};

export const checkDailyLimit = async (phonenumber: string, type: string): Promise<boolean> => {
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const otpDataCount = await prisma.otp.count({
        where: {
            user: {
                phonenumber,
            },
            type: type,
            created_at: {
                gte: startOfDay,
            },
        },
    });

    return otpDataCount >= otpTryDailyLimit;
};

export const sendOtp = async (phonenumber: string, otp: string, type: string) => {
    const user = await prisma.user.findFirst({
        where: { phonenumber },
    });

    if (user) {
        await prisma.otp.create({
            data: {
                otp: otp,
                type: type,
                user: {
                    connect: {
                        id: user.id,
                    },
                },
            },
        });
    }

    console.log(`Sending OTP to ${phonenumber}: ${otp}`);
};

export const verifyOtp = async (userId: any, type: string, inputOtp: string): Promise<boolean> => {
    const otpData = await prisma.otp.findFirst({
        where: {
            user_id: userId, // Mapping dari userId (camelCase) ke user_id (Prisma schema)
            otp: inputOtp,
            type: type,
        },
    });

    if (!otpData) throw new Error("Unauthorized");

    const timeDifference = new Date().getTime() - new Date(otpData.created_at).getTime();
    if (timeDifference > otpExpiredTime) {
        throw new Error("OTP Expired");
    }

    return true;
};