import { prisma } from "../../src/helpers/Prisma";
import bcrypt from "bcrypt";

export default class UserSeeder {
    static async run() {
        console.log("Running UserSeeder...");

        const hashedPassword = await bcrypt.hash("password123", 10);

        // Buat user dummy
        await prisma.user.upsert({
            where: { username: "admintester" },
            update: {},
            create: {
                name: "Admin Tester",
                email: "admin@test.com",
                username: "admintester",
                phonenumber: "081234567890",
                password: hashedPassword,
            },
        });

        console.log("UserSeeder done.");
    }
}