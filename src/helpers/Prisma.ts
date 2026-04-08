import moment from "moment-timezone";
import { PrismaClient, Prisma } from "../../prisma/generated/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = global as unknown as { prisma?: PrismaClient };

const createPrismaClient = () => {
    let client: PrismaClient;

    if (process.env.USE_PGBOUNCER === "true") {
        const pool = new Pool({
            connectionString: String(process.env.DATABASE_URL),
        });
        const adapter = new PrismaPg(pool);

        client = new PrismaClient({
            adapter,
            log: [
                { emit: "event", level: "query" },
                { emit: "stdout", level: "error" },
                { emit: "stdout", level: "warn" },
            ],
        });
    } else {
        client = new PrismaClient({
            datasources: {
                db: {
                    url: process.env.DIRECT_URL,
                },
            },
            log: [
                { emit: "event", level: "query" },
                { emit: "stdout", level: "error" },
                { emit: "stdout", level: "warn" },
            ],
        });
    }

    (client as any).$on("query", (e: any) => {
        const threshold = 5000;
        const durationInSeconds = e.duration / 1000;
        const thresholdInSeconds = threshold / 1000;

        if (durationInSeconds >= thresholdInSeconds) {
            console.warn(`⚠️  SLOW QUERY DETECTED [${durationInSeconds.toFixed(3)}s]`);
            console.warn(`Query: ${e.query}`);
            console.warn(`Params: ${e.params}`);
            console.warn(`---`);
        }
    });

    return client;
};

export const prisma = globalForPrisma.prisma || createPrismaClient();

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = prisma;
}

/**
 * Memformat objek Date menjadi string dengan timezone Jakarta
 */
function formatDatesToJakarta(obj: any) {
    if (obj && typeof obj === "object") {
        for (const key in obj) {
            if (obj[key] instanceof Date) {
                obj[key] = moment(obj[key])
                    .tz("Asia/Jakarta")
                    .format("YYYY-MM-DD HH:mm:ss");
            } else if (typeof obj[key] === "object") {
                obj[key] = formatDatesToJakarta(obj[key]);
            }
        }
    }
    return obj;
}

export async function findManyWithTimezone(model: any, args: any) {
    const result = await model.findMany(args);
    return result.map(formatDatesToJakarta);
}

export async function findFirstWithTimezone(model: any, args: any) {
    const result = await model.findFirst(args);
    if (!result) return null;
    return formatDatesToJakarta(result);
}

// Mengubah dari IncludeAddress ke includeAddress (camelCase)
export const includeAddress = {
    village: {
        include: {
            district: {
                include: {
                    city: {
                        include: {
                            province: true,
                        },
                    },
                },
            },
        },
    },
};

export { Prisma };