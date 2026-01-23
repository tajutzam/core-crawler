import fs from "fs";
import path from "path";
import ffmpeg from "fluent-ffmpeg";
import ffmpegInstaller from "@ffmpeg-installer/ffmpeg";

// eslint-disable-next-line @typescript-eslint/no-require-imports
const ffprobeStatic = require("ffprobe-static");

// Configure FFmpeg paths
if (ffmpegInstaller?.path) ffmpeg.setFfmpegPath(ffmpegInstaller.path);
if (ffprobeStatic?.path) ffmpeg.setFfprobePath(ffprobeStatic.path);

const saveFile = async (
    file: Express.Multer.File,
    directory: string,
    filename?: string,
    maxFileSize: number = 5 * 1024 * 1024 // 5 MB
): Promise<string> => {
    if (file.size > maxFileSize) {
        throw new Error(`File ${file.originalname} exceeds the maximum allowed size of ${maxFileSize / (1024 * 1024)}MB.`);
    }
    let uploadDir = "public/storage/media";
    if (directory)
        uploadDir = process.env.STORAGE_PATH ? path.join(process.env.STORAGE_PATH, directory) : path.join(__dirname, "../", uploadDir, directory);
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    const now = new Date();
    const datetimeStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}`;
    const actualFilename = filename || datetimeStr + "_" + file.originalname;
    const uploadPath = path.join(uploadDir, actualFilename);
    fs.writeFileSync(uploadPath, file.buffer);
    if (!fs.existsSync(uploadPath)) throw new Error("Failed to save file");
    return directory + "/" + actualFilename;
};

const deleteFile = (directory: string) => {
    const dir = process.env.STORAGE_PATH
        ? path.join(process.env.STORAGE_PATH, directory)
        : path.join(__dirname, "../public/storage/media", directory);
    if (fs.existsSync(dir)) fs.unlinkSync(dir);
};

const getRelativePath = (directory: string) => {
    const dir = process.env.STORAGE_PATH
        ? path.join(process.env.STORAGE_PATH, directory)
        : path.join(__dirname, "../public/storage/media", directory);
    return dir;
};

// ============== Video Compression ==============

type VideoPreset = "ultrafast" | "superfast" | "veryfast" | "faster" | "fast" | "medium" | "slow" | "slower" | "veryslow";

interface CompressVideoOptions {
    targetSizeMB?: number;
    maxWidth?: number;
    crf?: number;
    preset?: VideoPreset;
    audioBitrate?: string;
}

interface CompressVideoResult {
    path: string;
    originalSize: number;
    compressedSize: number;
    compressionRatio: number;
    processingTime: number;
}

const formatBytes = (bytes: number): string => `${(bytes / (1024 * 1024)).toFixed(2)}MB`;

const generateTimestamp = (): string => {
    const now = new Date();
    return [
        now.getFullYear(),
        String(now.getMonth() + 1).padStart(2, "0"),
        String(now.getDate()).padStart(2, "0"),
        String(now.getHours()).padStart(2, "0"),
        String(now.getMinutes()).padStart(2, "0"),
        String(now.getSeconds()).padStart(2, "0"),
    ].join("");
};

const getUploadDir = (directory: string): string => {
    const baseDir = process.env.STORAGE_PATH || path.join(__dirname, "../public/storage/media");
    return path.join(baseDir, directory);
};

const ensureDir = (dir: string): void => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
};

const cleanupFile = (filePath: string): void => {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
};

const compressVideo = async (
    file: Express.Multer.File,
    directory: string,
    options: CompressVideoOptions = {}
): Promise<CompressVideoResult> => {
    const { targetSizeMB = 10, maxWidth = 720, crf = 28, preset = "superfast", audioBitrate = "64k" } = options;

    const uploadDir = getUploadDir(directory);
    ensureDir(uploadDir);

    const timestamp = generateTimestamp();
    const baseName = file.originalname.replace(/\.[^/.]+$/, "");
    const tempPath = path.join(uploadDir, `${timestamp}_temp_${file.originalname}`);
    const outputPath = path.join(uploadDir, `${timestamp}_${baseName}.mp4`);
    const originalSize = file.size;

    fs.writeFileSync(tempPath, file.buffer);

    try {
        const result = await processVideo(tempPath, outputPath, { targetSizeMB, maxWidth, crf, preset, audioBitrate, originalSize });
        return { ...result, path: `${directory}/${path.basename(outputPath)}` };
    } finally {
        cleanupFile(tempPath);
    }
};

const processVideo = (
    inputPath: string,
    outputPath: string,
    config: CompressVideoOptions & { originalSize: number }
): Promise<Omit<CompressVideoResult, "path">> => {
    const { targetSizeMB = 10, maxWidth = 720, crf = 28, preset = "superfast", audioBitrate = "64k", originalSize } = config;

    return new Promise((resolve, reject) => {
        ffmpeg.ffprobe(inputPath, (err, metadata) => {
            if (err) return reject(new Error(`Failed to probe video: ${err.message}`));

            const duration = metadata.format.duration || 1;
            const videoStream = metadata.streams.find((s) => s.codec_type === "video");
            const originalWidth = videoStream?.width || 1920;

            const videoBitrate = Math.max(Math.floor((targetSizeMB * 8192) / duration) - 64, 100);
            const scaleFilter = originalWidth > maxWidth ? `scale=${maxWidth}:-2` : `scale=trunc(iw/2)*2:trunc(ih/2)*2`;

            const startTime = Date.now();

            ffmpeg(inputPath)
                .outputOptions([
                    "-c:v libx264",
                    `-preset ${preset}`,
                    `-crf ${crf}`,
                    `-b:v ${videoBitrate}k`,
                    `-maxrate ${Math.floor(videoBitrate * 1.5)}k`,
                    `-bufsize ${videoBitrate * 2}k`,
                    `-vf ${scaleFilter}`,
                    "-c:a aac",
                    `-b:a ${audioBitrate}`,
                    "-ac 2",
                    "-ar 44100",
                    "-movflags +faststart",
                    "-y",
                ])
                .output(outputPath)
                .on("end", () => {
                    const compressedSize = fs.statSync(outputPath).size;
                    const processingTime = (Date.now() - startTime) / 1000;

                    console.log(`Compressed: ${formatBytes(originalSize)} → ${formatBytes(compressedSize)} (${(originalSize / compressedSize).toFixed(1)}x) in ${processingTime.toFixed(1)}s`);

                    resolve({ originalSize, compressedSize, compressionRatio: originalSize / compressedSize, processingTime });
                })
                .on("error", (error) => {
                    cleanupFile(outputPath);
                    reject(new Error(`Video compression failed: ${error.message}`));
                })
                .run();
        });
    });
};

export { saveFile, deleteFile, getRelativePath, compressVideo, type CompressVideoOptions, type CompressVideoResult };
