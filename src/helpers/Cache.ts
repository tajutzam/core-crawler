import fs from "fs";
import path from "path";
import type Redis from "ioredis";
import { getRedisClient, isRedisConnected } from "./Redis";

type CacheEntry = {
    value: any;
    expiresAt: number;
};

class CacheSystem {
    private static instance: CacheSystem;

    private client?: Redis;
    private readonly cacheFile = path.join(
        __dirname,
        "..",
        "public",
        "storage",
        "cache.json"
    );

    private cacheData: Record<string, CacheEntry> = {};
    private loggedFileCache = false;

    private constructor() {
        if (process.env.NODE_ENV === "test") {
            // 🧪 Test mode → cache pakai memory saja
            return;
        }

        try {
            this.client = getRedisClient();
            this.setupRedisEventHandlers();
        } catch {
            // Redis disabled → fallback ke file cache
        }

        this.loadFileCache();
    }

    // ---------------- SINGLETON ----------------
    static getInstance(): CacheSystem {
        if (!CacheSystem.instance) {
            CacheSystem.instance = new CacheSystem();
        }
        return CacheSystem.instance;
    }

    // ---------------- REDIS HANDLER ----------------
    private setupRedisEventHandlers(): void {
        if (!this.client) return;

        this.client.on("error", (err) => {
            if (!this.loggedFileCache) {
                console.error(
                    "⚠️ Redis error, switching to file-based cache:",
                    err.message
                );
                this.loggedFileCache = true;
            }
        });
    }

    // ---------------- PUBLIC API ----------------
    async set(key: string, value: any, expired: number): Promise<void> {
        if (isRedisConnected() && this.client) {
            await this.client.set(
                key,
                JSON.stringify(value),
                "EX",
                expired
            );
            return;
        }

        this.cacheData[key] = {
            value,
            expiresAt: Date.now() + expired * 1000,
        };
        this.saveFileCache();
    }

    async get<T>(key: string): Promise<T | null> {
        if (isRedisConnected() && this.client) {
            const result = await this.client.get(key);
            return result ? JSON.parse(result) : null;
        }

        return this.getFileCache<T>(key);
    }

    async delete(key: string): Promise<void> {
        if (isRedisConnected() && this.client) {
            await this.client.del(key);
            return;
        }

        delete this.cacheData[key];
        this.saveFileCache();
    }

    async flush(): Promise<void> {
        if (isRedisConnected() && this.client) {
            await this.client.flushall();
            return;
        }

        this.cacheData = {};
        this.saveFileCache();
    }

    // ---------------- FILE CACHE ----------------
    private loadFileCache(): void {
        try {
            if (fs.existsSync(this.cacheFile)) {
                const content = fs.readFileSync(this.cacheFile, "utf-8");
                this.cacheData = JSON.parse(content);
                this.cleanupExpiredCache();
            }
        } catch (err) {
            console.error("❌ Error loading cache file:", err);
        }
    }

    private saveFileCache(): void {
        try {
            fs.mkdirSync(path.dirname(this.cacheFile), { recursive: true });
            fs.writeFileSync(
                this.cacheFile,
                JSON.stringify(this.cacheData, null, 2),
                "utf-8"
            );
        } catch (err) {
            console.error("❌ Error saving cache file:", err);
        }
    }

    private getFileCache<T>(key: string): T | null {
        const entry = this.cacheData[key];
        if (!entry || Date.now() > entry.expiresAt) {
            delete this.cacheData[key];
            this.saveFileCache();
            return null;
        }
        return entry.value as T;
    }

    private cleanupExpiredCache(): void {
        const now = Date.now();
        let changed = false;

        for (const key in this.cacheData) {
            if (this.cacheData[key].expiresAt < now) {
                delete this.cacheData[key];
                changed = true;
            }
        }

        if (changed) this.saveFileCache();
    }
}

// ✅ SAFE EXPORTS (NO INSTANCE AT IMPORT)
export function getCacheSystem(): CacheSystem {
    return CacheSystem.getInstance();
}

export const setCache = (key: string, value: any, expired: number) =>
    getCacheSystem().set(key, value, expired);

export const getCache = <T>(key: string) =>
    getCacheSystem().get<T>(key);

export const deleteCache = (key: string) =>
    getCacheSystem().delete(key);

export const flushCache = () =>
    getCacheSystem().flush();
