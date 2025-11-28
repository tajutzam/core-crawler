import { EventEmitter } from 'events';
import type { Redis } from 'ioredis';

interface LeaderElectionOptions {
    redis: Redis;
    key: string;
    ttl: number;
    renewInterval?: number;
}

export class LeaderElection extends EventEmitter {
    private redis: Redis;
    private key: string;
    private ttl: number;
    private renewInterval: number;
    private instanceId: string;
    private isLeader: boolean = false;
    private renewTimer?: NodeJS.Timeout;
    private electionTimer?: NodeJS.Timeout;
    private stopped: boolean = false;

    constructor(options: LeaderElectionOptions) {
        super();
        this.redis = options.redis;
        this.key = options.key;
        this.ttl = options.ttl;
        this.renewInterval = options.renewInterval || (this.ttl * 1000) / 2;
        this.instanceId = `instance-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Start the leader election process
     */
    async start(): Promise<void> {
        this.stopped = false;
        await this.tryBecomeLeader();
    }

    /**
     * Stop the leader election and release leadership if held
     */
    async stop(): Promise<void> {
        this.stopped = true;

        if (this.renewTimer) {
            clearTimeout(this.renewTimer);
            this.renewTimer = undefined;
        }
        if (this.electionTimer) {
            clearTimeout(this.electionTimer);
            this.electionTimer = undefined;
        }

        if (this.isLeader) {
            await this.releaseLeadership();
        }
    }

    /**
     * Check if this instance is currently the leader
     */
    getIsLeader(): boolean {
        return this.isLeader;
    }

    /**
     * Get the current instance ID
     */
    getInstanceId(): string {
        return this.instanceId;
    }

    /**
     * Try to become the leader using Redis SET NX (set if not exists)
     */
    private async tryBecomeLeader(): Promise<void> {
        if (this.stopped) return;

        try {
            // Try to set the key with our instance ID if it doesn't exist
            const result = await this.redis.set(
                this.key,
                this.instanceId,
                'EX',
                this.ttl,
                'NX'
            );

            if (result === 'OK') {
                const wasLeader = this.isLeader;
                this.isLeader = true;

                if (!wasLeader) {
                    console.log(`[${this.instanceId}] ✅ Became leader`);
                    this.emit('elected');
                }

                this.scheduleRenewal();
            } else {
                if (this.isLeader) {
                    console.log(`[${this.instanceId}] ⚠️  Lost leadership during election`);
                    this.isLeader = false;
                    this.emit('deposed');
                }

                this.scheduleElection();
            }
        } catch (error) {
            console.error(`[${this.instanceId}] ❌ Error in leader election:`, error);
            this.emit('error', error);
            this.scheduleElection();
        }
    }

    /**
     * Renew our leadership by extending the TTL
     */
    private async renewLeadership(): Promise<void> {
        if (this.stopped) return;

        try {
            // Lua script to atomically check if we're still the leader and renew
            const script = `
        if redis.call("get", KEYS[1]) == ARGV[1] then
          return redis.call("expire", KEYS[1], ARGV[2])
        else
          return 0
        end
      `;

            const result = await this.redis.eval(
                script,
                1,
                this.key,
                this.instanceId,
                this.ttl.toString()
            ) as number;

            if (result === 1) {
                this.scheduleRenewal();
            } else {
                console.log(`[${this.instanceId}] ⚠️  Lost leadership (could not renew)`);
                this.isLeader = false;
                this.emit('deposed');

                this.scheduleElection();
            }
        } catch (error) {
            console.error(`[${this.instanceId}] ❌ Error renewing leadership:`, error);
            this.isLeader = false;
            this.emit('error', error);
            this.emit('deposed');
            this.scheduleElection();
        }
    }

    /**
     * Release leadership voluntarily
     */
    private async releaseLeadership(): Promise<void> {
        try {
            // Lua script to atomically check and delete only if we're the leader
            const script = `
        if redis.call("get", KEYS[1]) == ARGV[1] then
          return redis.call("del", KEYS[1])
        else
          return 0
        end
      `;

            const result = await this.redis.eval(
                script,
                1,
                this.key,
                this.instanceId
            ) as number;

            if (result === 1) {
                console.log(`[${this.instanceId}] 🔓 Released leadership`);
            } else {
                console.log(`[${this.instanceId}] ⚠️  Could not release leadership (already lost)`);
            }

            this.isLeader = false;
            this.emit('deposed');
        } catch (error) {
            console.error(`[${this.instanceId}] ❌ Error releasing leadership:`, error);
        }
    }

    /**
     * Schedule the next leadership renewal
     */
    private scheduleRenewal(): void {
        if (this.stopped) return;

        if (this.renewTimer) {
            clearTimeout(this.renewTimer);
        }

        this.renewTimer = setTimeout(() => {
            this.renewLeadership();
        }, this.renewInterval);
    }

    /**
     * Schedule the next election attempt
     */
    private scheduleElection(): void {
        if (this.stopped) return;

        if (this.electionTimer) {
            clearTimeout(this.electionTimer);
        }

        // Add some jitter to avoid thundering herd
        const jitter = Math.random() * 1000;
        const delay = this.renewInterval + jitter;

        this.electionTimer = setTimeout(() => {
            this.tryBecomeLeader();
        }, delay);
    }
}
