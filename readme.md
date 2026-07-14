# Express JS Starter (Typescript)

## System Requirement

-   ES6+
-   PNPM

## Packages Used (PNPM)

-   Express JS
-   Body Parser
-   Compression
-   CORS
-   dotenv
-   Helmet
-   Morgan
-   Multer
-   TS-Node-Dev

ORM using Prisma & PostgreSQL

## Usage

-   Don't forget to add variable key to .env.example when update the .env file
-   Build using `pnpm run build`
-   Run on dev using `pnpm run dev`
-   Before push, use prettier `pnpm run prettier`

## Setup Instagram Crawler (Scraping)

Aplikasi ini menggunakan Playwright untuk melakukan scraping ke Instagram. Ikuti langkah-langkah berikut untuk mengatur crawler:

1. **Install Dependencies (Library Scraping)**
   Pastikan Anda sudah menginstall library utama yang dibutuhkan untuk scraping (Playwright, Axios, dll). Jalankan perintah berikut jika belum:
   ```bash
   pnpm install playwright axios fluent-ffmpeg @ffmpeg-installer/ffmpeg ffprobe-static
   ```

2. **Install Browser Playwright**
   Karena crawler berjalan di atas browser Chromium, Anda perlu menginstall *binary* browser tersebut terlebih dahulu:
   ```bash
   npx playwright install chromium
   ```

3. **Konfigurasi Environment Variables (.env)**
   Tambahkan variabel berikut ke dalam file `.env` Anda agar crawler dapat login ke Instagram secara otomatis:
   ```env
   # Akun Instagram untuk keperluan crawling
   INSTAGRAM_USERNAME=username_ig_anda
   INSTAGRAM_PASSWORD=password_ig_anda
   
   # Ubah ke false jika Anda ingin melihat browser terbuka saat proses scraping (berguna saat terjadi error/verifikasi login)
   HEADLESS=true
   ```

4. **Cara Kerja Session**
   - Saat pertama kali crawler dijalankan, ia akan mencoba login menggunakan kredensial dari `.env`.
   - Jika login berhasil, *cookies* dan *session* akan disimpan di file `instagram-session.json` pada *root directory*.
   - Untuk percobaan scraping selanjutnya, sistem akan menggunakan *session* tersebut sehingga lebih cepat dan mengurangi risiko terblokir.
   - **Penting:** Jika Instagram meminta verifikasi (seperti captcha, kode email/SMS), sebaiknya set `HEADLESS=false`, jalankan ulang, dan lakukan verifikasi manual di window browser yang terbuka.
