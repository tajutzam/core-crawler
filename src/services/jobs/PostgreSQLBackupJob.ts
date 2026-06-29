import { postgresBackup } from "commands/PostgreSQLBackup";
import moment from "moment-timezone";
import Queue from "bull";

import { getRedisClient } from "@helpers/Redis"

const redis = getRedisClient()

const backupQueue = new Queue("backup_postgres_cron", {
    createClient: (type) => {
        if (type === "client") {
            return redis.duplicate();
        }

        return redis.duplicate({
            enableReadyCheck: false,
            maxRetriesPerRequest: null,
        });
    },
});

const initBackupJob = async () => {
    const repeatables = await backupQueue.getRepeatableJobs();
    for (const job of repeatables) {
        await backupQueue.removeRepeatableByKey(job.key);
    }

    const cron = "0 2 * * *";
    const tz = "Asia/Jakarta";

    const now = moment().tz(tz);

    const nextRun = moment()
        .tz(tz)
        .hour(2)
        .minute(0)
        .second(0);

    if (now.isAfter(nextRun)) {
        nextRun.add(1, "day");
    }


    backupQueue.add(
        {},
        {
            jobId: 'backup_postgres_dash',
            repeat: {
                cron: cron,
                tz: tz,
            },
        }
    );

    console.log(`
        [BACKUP][SCHEDULED]
        Job ID        : backup_postgres_dash
        Cron          : ${cron}
        Timezone      : ${tz}
        Scheduled at  : ${now.format("YYYY-MM-DD HH:mm:ss")}
        Next run at   : ${nextRun.format("YYYY-MM-DD HH:mm:ss")}
            `);
};

backupQueue.process(async () => {
    
    try {

        await postgresBackup();
    }
    catch (error) {
        console.error("[POSTGRES BACKUP]: Error during backup job", error);
    }
});

export { initBackupJob, backupQueue };