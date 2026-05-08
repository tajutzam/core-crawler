import moment from "moment-timezone";
import { PrismaClient, Prisma } from "../../prisma/generated/client";
import { authStore } from "../utils/Store";
import axios from "axios";

const MASK_FIELDS = ["password", "token", "accessToken"];
const SKIP_MODELS = ["AuditLog", "audit_logs", "errsole_logs_v3"];

const globalForPrisma = global as unknown as { prisma?: any };

const basePrisma = new PrismaClient({ log: ["error", "warn"] });

const auditPrisma = new PrismaClient({ log: ["error"] });

function maskSensitiveFields(obj: any, fields: string[]): any {
    if (!obj || typeof obj !== "object") return obj;
    const masked = { ...obj };
    for (const field of fields) {
        if (field in masked) masked[field] = "***";
    }
    return masked;
}

function getModelClient(client: any, model: string) {
    const key = model.charAt(0).toLowerCase() + model.slice(1);
    return client[key];
}

async function writeAuditLog(data: {
    model: string;
    operation: "CREATE" | "UPDATE" | "DELETE";
    record_id: string;
    old_values: any;
    new_values: any;
}) {
    const store = authStore.getStore();
    if (!store?.userId || store.userAgent === "Next.js Middleware") {
        console.warn("No user context available for audit log:", data.model, data.operation);
        return;
    }

    try {
        const payload = {
            model: data.model,
            operation: data.operation,
            record_id: data.record_id,
            old_values: data.old_values as any,
            new_values: data.new_values as any,
            user_id: parseInt(store.userId),
            ip_address: store.ip,
            user_agent: store.userAgent,
        };

        await auditPrisma.auditLog.create({
            data: payload,
        });

        axios.post(process.env.AUDIT_LOG_WEBHOOK_URL || "", payload).catch((err: any) => {
            console.error("Failed to send audit log to webhook", err);
        });
    } catch (err) {
        console.error("CRITICAL: Failed to save audit log to database", err);
    }
}

function createAuditExtension() {
    return Prisma.defineExtension((client) => {
        return client.$extends({
            query: {
                $allModels: {
                    async create({ model, args, query }) {
                        const result = await query(args);

                        if (!SKIP_MODELS.includes(model)) {
                            setImmediate(() =>
                                writeAuditLog({
                                    model,
                                    operation: "CREATE",
                                    record_id: String((result as any)?.id ?? ""),
                                    old_values: null,
                                    new_values: maskSensitiveFields((args as any).data, MASK_FIELDS),
                                })
                            );
                        }

                        return result;
                    },

                    async update({ model, args, query }) {
                        if (SKIP_MODELS.includes(model)) return query(args);

                        let oldData: any = null;
                        try {
                            const modelClient = getModelClient(client, model);
                            if (modelClient) {
                                oldData = await modelClient.findFirst({
                                    where: (args as any).where,
                                });
                            }
                        } catch {
                            console.error("Failed to fetch old data for audit log", { model, args });
                        }

                        const result = await query(args);

                        let newData: any = null;
                        try {
                            const modelClient = getModelClient(client, model);
                            if (modelClient) {
                                newData = await modelClient.findFirst({
                                    where: (args as any).where,
                                });
                            }
                        } catch {
                            console.error("Failed to fetch new data for audit log after update", { model, args });
                        }

                        setImmediate(() =>
                            writeAuditLog({
                                model,
                                operation: "UPDATE",
                                record_id: String((oldData as any)?.id ?? (args as any).where?.id ?? ""),
                                old_values: maskSensitiveFields(oldData, MASK_FIELDS),
                                new_values: maskSensitiveFields(newData, MASK_FIELDS),
                            })
                        );

                        return result;
                    },

                    async updateMany({ model, args, query }) {
                        if (SKIP_MODELS.includes(model)) return query(args);

                        const result = await query(args);

                        setImmediate(() =>
                            writeAuditLog({
                                model,
                                operation: "UPDATE",
                                record_id: "bulk",
                                old_values: null,
                                new_values: maskSensitiveFields((args as any).data, MASK_FIELDS),
                            })
                        );

                        return result;
                    },

                    async delete({ model, args, query }) {
                        if (SKIP_MODELS.includes(model)) return query(args);

                        let oldData: any = null;
                        try {
                            const modelClient = getModelClient(client, model);
                            if (modelClient) {
                                oldData = await modelClient.findFirst({
                                    where: (args as any).where,
                                });
                            }
                        } catch {
                            console.error("Failed to fetch old data for audit log", { model, args });
                        }

                        const result = await query(args);

                        setImmediate(() =>
                            writeAuditLog({
                                model,
                                operation: "DELETE",
                                record_id: String((oldData as any)?.id ?? ""),
                                old_values: maskSensitiveFields(oldData, MASK_FIELDS),
                                new_values: null,
                            })
                        );

                        return result;
                    },
                },
            },
        });
    });
}

export const prisma = (globalForPrisma.prisma ?? basePrisma.$extends(createAuditExtension())) as PrismaClient;

if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = prisma;
}

function formatDatesToJakarta(obj: any): any {
    if (!obj || typeof obj !== "object") return obj;
    for (const key in obj) {
        if (obj[key] instanceof Date) {
            obj[key] = moment(obj[key]).tz("Asia/Jakarta").format("YYYY-MM-DD HH:mm:ss");
        } else if (typeof obj[key] === "object") {
            obj[key] = formatDatesToJakarta(obj[key]);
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