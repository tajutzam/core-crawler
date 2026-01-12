import "dotenv/config";
import fs from "fs";
import path from "path";
import os from "os";
import { spawnSync } from "child_process";

export const PostgresBackup = async (): Promise<void> => {
    try {
        const isWindows = process.platform === "win32";

        const PG_DUMP_PATH =
            process.env.PG_DUMP_PATH ||
            (isWindows
                ? "C:\\Program Files\\PostgreSQL\\16\\bin\\pg_dump.exe"
                : "/usr/bin/pg_dump");

        const BACKUP_PATH =
            process.env.DB_BACKUP_PATH ||
            path.join(__dirname, "../public/storage/backup");

        const DB_NAME = process.env.DB_DATABASE;
        const DB_USER = process.env.DB_USER;
        const DB_PASSWORD = process.env.DB_PASSWORD;
        const DB_HOST = process.env.DB_HOST || "127.0.0.1";
        const DB_PORT = process.env.DB_PORT || "5432";

        const FORMAT = process.env.DB_BACKUP_FORMAT || "c"; // c | p
        const RETENTION_DAYS = Number(process.env.DB_BACKUP_RETENTION_DAYS || 7);

        /* ================= VALIDATION ================= */

        if (!DB_NAME || !DB_USER) {
            console.log("DB_NAME :", DB_NAME, "DB_USER :", DB_USER);
            console.error("DB_DATABASE dan DB_USER wajib di-set");
            process.exit(1);
        }

        if (!fs.existsSync(PG_DUMP_PATH)) {
            console.error(`pg_dump tidak ditemukan di: ${PG_DUMP_PATH}`);
            process.exit(1);
        }

        if (!fs.existsSync(BACKUP_PATH)) {
            fs.mkdirSync(BACKUP_PATH, { recursive: true });
        }

        /* ================= FILE NAME ================= */

        const timestamp = new Date()
            .toISOString()
            .replace(/[-:.TZ]/g, "")
            .slice(0, 14);

        const extension = FORMAT === "c" ? ".backup" : ".sql";
        const filename = `dump-${DB_NAME}-${timestamp}${extension}`;
        const filePath = path.join(BACKUP_PATH, filename);

        /* ================= PGPASS ================= */

        const pgpassDir = fs.mkdtempSync(path.join(os.tmpdir(), "pgpass-"));
        const pgpassFile = path.join(pgpassDir, ".pgpass");

        fs.writeFileSync(
            pgpassFile,
            `${DB_HOST}:${DB_PORT}:${DB_NAME}:${DB_USER}:${DB_PASSWORD ?? ""}\n`
        );
        fs.chmodSync(pgpassFile, 0o600);

        /* ================= RUN PG_DUMP ================= */

        try {
            const args = [
                "-h", DB_HOST,
                "-p", String(DB_PORT),
                "-U", DB_USER,
                "-d", DB_NAME,
                "-F", FORMAT,
                "-Z", "9",
                "-f", filePath,
                "-v",
            ];

            const result = spawnSync(PG_DUMP_PATH, args, {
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
        const maxAge = RETENTION_DAYS * 24 * 60 * 60 * 1000;

        const files = fs.readdirSync(BACKUP_PATH);

        for (const file of files) {
            if (!file.endsWith(".sql") && !file.endsWith(".backup")) continue;

            const fullPath = path.join(BACKUP_PATH, file);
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