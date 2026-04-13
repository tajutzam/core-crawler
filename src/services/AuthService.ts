import { hashPassword, comparePassword } from "@helpers/Bcrypt";
import { prisma } from "@helpers/Prisma";
import { ErrorHandler } from "@exceptions/ErrorHandler"; 
import { getRefreshToken, getAccessToken, verifyRefreshToken } from "@helpers/Jwt";
import { formatPhonenumber } from "@helpers/Formatter";
import { verifyOtp } from "@helpers/Otp";
import type { RegisterDTO, LoginDTO, VerifyOtpDTO } from "@interfaces/IAuth";

class AuthService {
    public async register(data: RegisterDTO) {
        const existingUser = await prisma.user.findFirst({
            where: { OR: [{ username: data.username }, { email: data.email }] },
        });

        if (existingUser) throw new ErrorHandler("Ops, user already exists", 400);

        const hashedPassword = await hashPassword(data.password);
        return await prisma.user.create({
            data: { ...data, password: hashedPassword },
        });
    }

    public async login(data: LoginDTO) {
        const user = await prisma.user.findFirst({
            where: { OR: [{ username: data.username }, { email: data.username }] },
        });

        if (!user) throw new ErrorHandler("Invalid credentials", 401);

        const isMatch = await comparePassword(data.password, user.password);
        if (!isMatch) throw new ErrorHandler("Invalid credentials", 401);

        return await this.generateUserToken(user.id, user.phonenumber!);
    }

    public async verifyOtpLogin(data: VerifyOtpDTO) {
        const user = await prisma.user.findFirst({
            where: { phonenumber: formatPhonenumber(data.phonenumber) },
        });

        if (!user) throw new ErrorHandler("User Not Found", 404);

        await verifyOtp(user.id, "login", data.otp);
        return await this.generateUserToken(user.id, user.phonenumber!);
    }

    public async refresh(refreshToken: string) {
        const decoded = verifyRefreshToken(refreshToken);
        if (!decoded) throw new ErrorHandler("Unauthorized", 401);

        const dbtoken = await prisma.token.findFirst({
            where: { refreshToken, user: { phonenumber: decoded.phonenumber } },
            include: { user: true }
        });

        if (!dbtoken) throw new ErrorHandler("Unauthorized", 401);

        const newAccessToken = getAccessToken({ phonenumber: dbtoken.user.phonenumber! });
        
        await prisma.token.update({
            where: { id: dbtoken.id },
            data: { accessToken: newAccessToken },
        });

        return { accessToken: newAccessToken };
    }

    // Helper private agar tidak redudansi
    private async generateUserToken(userId: number, phonenumber: string) {
        const refreshToken = getRefreshToken({ phonenumber });
        const accessToken = getAccessToken({ phonenumber });

        await prisma.token.create({
            data: { user_id: userId, accessToken, refreshToken },
        });

        return { accessToken, refreshToken };
    }
}

export default AuthService;