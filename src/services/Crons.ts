
import { getRedisClient } from "@helpers/Redis";
import { LeaderElection } from "./LeaderElection";

import type { ScheduledTask } from "node-cron";

export type CronInstance = {
    task: ScheduledTask;
    is_running: boolean;
};
export const cronInstances = new Map<string, CronInstance>();


let leaderElection: LeaderElection | null = null;
let isCurrentlyLeader = false;

export async function initCronLeader() {
    const redis = getRedisClient();

    try {
        const pong = await redis.ping();
        console.log("Redis PING:", pong);

        const existingLeader = await redis.get("cron:leader");
        if (existingLeader) {
            const ttl = await redis.ttl("cron:leader");
            console.log("Existing leader found:", existingLeader);
            console.log("Leader key TTL:", ttl, "seconds");
            if (ttl === -1) {
                console.log("STUCK KEY DETECTED (TTL = -1)! Deleting...");
                await redis.del("cron:leader");
                console.log("Stuck key deleted, election can proceed");
            } else if (ttl > 0) {
                console.log(`Waiting for current leader key to expire in ${ttl}s...`);
            }
        } else {
            console.log("No existing leader, ready to elect");
        }
    } catch (error) {
        console.error("Redis connection failed:", error);
        throw error;
    }

    leaderElection = new LeaderElection({
        redis: redis as any,
        key: "cron:leader",
        ttl: 900,           // 15 menit
        renewInterval: 300000 // 5 menit
    });

    leaderElection.on("elected", async () => {
        console.log("This node became the CRON leader - starting cron tasks...");
        isCurrentlyLeader = true;

        try {
            await startCrons();
        } catch (error) {
            console.error("Error starting crons:", error);
        }
    });

    leaderElection.on("deposed", () => {
        console.log("This node lost CRON leadership - stopping cron tasks...");
        isCurrentlyLeader = false;
        stopCrons();
    });

    leaderElection.on("error", (error) => {
        console.error("Leader election error:", error);
        if (isCurrentlyLeader) {
            stopCrons();
            isCurrentlyLeader = false;
        }
    });

    console.log("Event listeners registered:", {
        elected: leaderElection.listenerCount("elected"),
        deposed: leaderElection.listenerCount("deposed"),
        error: leaderElection.listenerCount("error"),
    });

    console.log("Starting leader election...");
    await leaderElection.start();

    setTimeout(() => {
        console.log("\n Leadership Status:");
        console.log("   Instance ID:", leaderElection?.getInstanceId());
        console.log("   Is Leader:", leaderElection?.getIsLeader() ? "👑 YES" : "📦 NO");
        console.log("   Cron Jobs Running:", cronInstances.size);
    }, 2000);
}
/**
 * Check if this instance is currently the leader
 */
export function isLeader(): boolean {
    return isCurrentlyLeader;
}

export const startCrons = async () => {
    console.log("Deleting old crons...");
    console.log("Starting crons...");
    console.log("Cron started");
};
export const stopCrons = () => {
    for (const cronInstance of cronInstances.values()) {
        cronInstance.task.stop();
    }
    cronInstances.clear();
    console.log("All cron instances stopped.");
};
export const updateCronInstanceStatus = (jobUuid: string, is_running: boolean) => {
    const entry = cronInstances.get(jobUuid);
    if (entry) {
        cronInstances.set(jobUuid, { ...entry, is_running });
    }
};

export const redisConfig = {
    password: encodeURIComponent(process.env.REDIS_PASSWORD || "") as string,
    host: process.env.REDIS_HOST || "127.0.0.1",
    port: Number(process.env.REDIS_PORT || "6379"),
};
