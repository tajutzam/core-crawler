import morgan from "morgan";
import moment from "moment";
import fs from "fs";
import path from "path";

// Penamaan variabel menggunakan camelCase
const logsDir = path.join(__dirname, "../public/storage/logs");
if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
}

// Menentukan nama file log
const logFilename = process.env.NODE_ENV === "production" ? "production.log" : "development.log";
const accessLogStream = fs.createWriteStream(path.join(logsDir, logFilename), { flags: "a" });

// Menyimpan console asli dalam camelCase
const originalConsole = {
    log: console.log,
    error: console.error,
    warn: console.warn,
    info: console.info,
};

/**
 * Memformat pesan log dengan timestamp Jakarta/Local
 */
const formatLogMessage = (type: string, args: any[]) => {
    const timestamp = moment().format("D/M/Y HH:mm:ss");
    const message = args
        .map((arg) => (typeof arg === "object" ? JSON.stringify(arg) : arg))
        .join(" ");
    return `[${timestamp}] [${type}]: ${message}\n`;
};

// Override console methods dengan penanganan yang lebih rapi
console.log = (...args: any[]) => {
    accessLogStream.write(formatLogMessage("LOG", args));
    originalConsole.log.apply(console, args);
};

console.error = (...args: any[]) => {
    accessLogStream.write(formatLogMessage("ERROR", args));
    originalConsole.error.apply(console, args);
};

console.warn = (...args: any[]) => {
    accessLogStream.write(formatLogMessage("WARN", args));
    originalConsole.warn.apply(console, args);
};

console.info = (...args: any[]) => {
    accessLogStream.write(formatLogMessage("INFO", args));
    originalConsole.info.apply(console, args);
};

// Custom morgan token
morgan.token("date", () => {
    return moment().format("D/M/Y HH:mm:ss");
});

let morganMiddleware: any;

if (process.env.NODE_ENV === "test") {
    // Fungsi dummy untuk testing
    morganMiddleware = (_req: any, _res: any, next: any) => next();
} else {
    morganMiddleware = morgan(
        process.env.NODE_ENV === "production" ? "combined" : "dev",
        {
            skip: (_req, res) =>
                process.env.NODE_ENV === "production" ? res.statusCode < 300 : false,
            stream: {
                write: (message: string) => {
                    accessLogStream.write(message);
                    process.stdout.write(message);
                },
            },
        }
    );
}

export default morganMiddleware;