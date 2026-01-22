import Redis from "ioredis";

class RedisManager {
    private static instance: RedisManager;
    private client?: Redis;
    private isConnected = false;

    private constructor() {
        if (process.env.NODE_ENV === "test") {
            return; // ⛔ jangan connect Redis saat test
        }

        const user = process.env.REDIS_USER || "default";
        const pass = process.env.REDIS_PASSWORD || "";
        const host = process.env.REDIS_HOST || "127.0.0.1";
        const port = Number(process.env.REDIS_PORT || "6379");

        this.client = new Redis({
            host,
            port,
            username: user !== "default" ? user : undefined,
            password: pass || undefined,
            retryStrategy: (times) => {
                if (times > 100) return null;
                return Math.min(times * 100, 3000);
            },
            maxRetriesPerRequest: null,
            enableReadyCheck: true,
            lazyConnect: false,
        });

        this.setupEventHandlers();
    }

    private setupEventHandlers() {
        if (!this.client) return;

        this.client.on("error", () => {
            this.isConnected = false;
        });

        this.client.on("connect", () => {
            console.log("Redis connecting...");
        });

        this.client.on("ready", () => {
            this.isConnected = true;
            console.log("✅ Redis connected successfully");
        });
    }

    static getInstance(): RedisManager {
        if (!RedisManager.instance) {
            RedisManager.instance = new RedisManager();
        }
        return RedisManager.instance;
    }

    getClient(): Redis {
        if (!this.client) {
            throw new Error("Redis is disabled in test environment");
        }
        return this.client;
    }

    isRedisConnected(): boolean {
        return this.isConnected;
    }

    async disconnect(): Promise<void> {
        if (this.client) {
            await this.client.quit();
        }
    }
}

// ✅ SAFE EXPORTS (NO SIDE EFFECT)
export function getRedisClient(): Redis {
    if (process.env.NODE_ENV === "test") {
        throw new Error("Redis is disabled in test environment");
    }
    return RedisManager.getInstance().getClient();
}

export function isRedisConnected(): boolean {
    if (process.env.NODE_ENV === "test") return false;
    return RedisManager.getInstance().isRedisConnected();
}
