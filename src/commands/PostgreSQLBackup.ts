import "dotenv/config";
import fs from "fs";
import path from "path";
import os from "os";
import { spawnSync } from "child_process";

export const postgresBackup = async (): Promise<void> => {
    try {
        const isWindows = process.platform === "win32";

        const pgDumpPath =
            process.env.pgDumpPath ||
            (isWindows
                ? "C:\\Program Files\\PostgreSQL\\16\\bin\\pg_dump.exe"
                : "/usr/bin/pg_dump");

        const backupPath =
            process.env.DB_backupPath ||
            path.join(__dirname, "../public/storage/backup");

        const dbName = process.env.DB_DATABASE;
        const dbUser = process.env.DB_USER;
        const dbPassword = process.env.DB_PASSWORD;
        const dbHost = process.env.DB_HOST || "127.0.0.1";
        const dbPort = process.env.DB_PORT || "5432";

        const format = process.env.DB_BACKUP_FORMAT || "c"; // c | p
        const retentionDays = Number(process.env.DB_BACKUP_RETENTION_DAYS || 7);

        /* ================= VALIDATION ================= */

        if (!dbName || !dbUser) {
            console.log("dbName :", dbName, "dbUser :", dbUser);
            console.error("DB_DATABASE dan dbUser wajib di-set");
            process.exit(1);
        }

        if (!fs.existsSync(pgDumpPath)) {
            console.error(`pg_dump tidak ditemukan di: ${pgDumpPath}`);
            process.exit(1);
        }

        if (!fs.existsSync(backupPath)) {
            fs.mkdirSync(backupPath, { recursive: true });
        }

        /* ================= FILE NAME ================= */

        const timestamp = new Date()
            .toISOString()
            .replace(/[-:.TZ]/g, "")
            .slice(0, 14);

        const extension = format === "c" ? ".backup" : ".sql";
        const filename = `dump-${dbName}-${timestamp}${extension}`;
        const filePath = path.join(backupPath, filename);

        /* ================= PGPASS ================= */

        const pgpassDir = fs.mkdtempSync(path.join(os.tmpdir(), "pgpass-"));
        const pgpassFile = path.join(pgpassDir, ".pgpass");

        fs.writeFileSync(
            pgpassFile,
            `${dbHost}:${dbPort}:${dbName}:${dbUser}:${dbPassword ?? ""}\n`
        );
        fs.chmodSync(pgpassFile, 0o600);

        /* ================= RUN PG_DUMP ================= */

        try {
            const args = [
                "-h", dbHost,
                "-p", String(dbPort),
                "-U", dbUser,
                "-d", dbName,
                "-F", format,
                "-Z", "9",
                "-f", filePath,
                "-v",
            ];

            const result = spawnSync(pgDumpPath, args, {
                stdio: "inherit",
                shell: false,
                windowsHide: true,
                env: {
                    ...process.env,
                    PGPASSFILE: pgpassFile,
                },
            });

            if (result.error) throw result.error;
            if (typeof result.status === "number" && result.status !== 0) {
                throw new Error(`pg_dump exit code ${result.status}`);
            }
        } finally {
            /* ================= CLEANUP (ALWAYS) ================= */
            fs.rmSync(pgpassDir, { recursive: true, force: true });
        }

        /* ================= RETENTION ================= */

        const now = Date.now();
        const maxAge = retentionDays * 24 * 60 * 60 * 1000;

        const files = fs.readdirSync(backupPath);

        for (const file of files) {
            if (!file.endsWith(".sql") && !file.endsWith(".backup")) continue;

            const fullPath = path.join(backupPath, file);
            const stat = fs.statSync(fullPath);

            if (now - stat.mtimeMs > maxAge) {
                fs.unlinkSync(fullPath);
            }
        }
        
    } catch (error: any) {
        console.error("Terjadi kesalahan:", error.message);
        process.exit(1);
    }
};