import { chromium } from 'playwright';
import type { Browser, BrowserContext } from 'playwright';
import fs from 'fs';
import path from 'path';

const SESSION_FILE = path.join(process.cwd(), 'instagram-session.json');

class InstagramCrawler {
    private browser: Browser | null = null;
    private context: BrowserContext | null = null;
    private isLoggedIn: boolean = false;

    private config = {
        headless: process.env.HEADLESS === 'true' ? true : false,
        viewport: { width: 1280, height: 720 },
        userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        timeout: 30000,
        extraHeaders: {
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Encoding': 'gzip, deflate, br',
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache',
        },
    };

    /**
     * Init browser dengan stealth mode
     */
    async init(options?: { headless?: boolean }) {
        if (this.browser) return;

        try {
            this.browser = await chromium.launch({
                headless: options?.headless ?? this.config.headless,
                args: [
                    '--no-sandbox',
                    '--disable-setuid-sandbox',
                    '--disable-blink-features=AutomationControlled',
                    '--disable-web-security',
                    '--disable-features=IsolateOrigins,site-per-process',
                ],
            });

            const contextOptions: any = {
                viewport: this.config.viewport,
                userAgent: this.config.userAgent,
                extraHTTPHeaders: this.config.extraHeaders,
                bypassCSP: true,
            };

            // Muat session cookies jika ada, supaya tidak perlu login ulang
            if (fs.existsSync(SESSION_FILE)) {
                console.log('🍪 Memuat session dari file...');
                contextOptions.storageState = SESSION_FILE;
                this.isLoggedIn = true;
            }

            this.context = await this.browser.newContext(contextOptions);

            // Stealth mode: sembunyiin webdriver
            await this.context.addInitScript(() => {
                Object.defineProperty(navigator, 'webdriver', { get: () => false });
                Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
                Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
            });

            console.log('✅ Browser siap');
        } catch (error: any) {
            console.error('❌ Gagal init browser:', error.message);
            throw error;
        }
    }

    /**
     * Auto-login dengan credentials dari env
     */
    async autoLogin(): Promise<void> {
        if (!this.context) await this.init();
        if (this.isLoggedIn) {
            console.log('✅ Sudah login (menggunakan session)');
            return;
        }

        const username = process.env.INSTAGRAM_USERNAME;
        const password = process.env.INSTAGRAM_PASSWORD;

        if (!username || !password) {
            throw new Error('INSTAGRAM_USERNAME & INSTAGRAM_PASSWORD harus di-set di .env');
        }

        await this.login(username, password);
    }

    /**
     * Login ke Instagram
     */
    async login(username: string, password: string): Promise<boolean> {
        if (!this.context) await this.init();

        const page = await this.context!.newPage();

        try {
            console.log('🔐 Logging in...');

            await page.goto('https://www.instagram.com/accounts/login/', {
                waitUntil: 'domcontentloaded',
                timeout: this.config.timeout,
            });

            // Tunggu form login, jika gagal jangan langsung error, tapi tunggu user manual
            try {
                const userSelector = 'input[name="username"], input[name="email"]';
                await page.waitForSelector(userSelector, { timeout: 10000 });

                // Isi dengan delay (human-like typing)
                await page.fill(userSelector, username);
                await this.delay(500);
                const passSelector = 'input[name="password"], input[name="pass"]';
                await page.fill(passSelector, password);
                await this.delay(500);

                // Tekan Enter dari keyboard (biasanya lebih ampuh karena formnya bervariasi)
                await page.keyboard.press('Enter');
                await this.delay(500);

                // Fallback: coba klik tombol yang mengandung teks Login/Masuk atau submit button
                try {
                    await page.click('button[type="submit"], div[role="button"]:has-text("Login"), div[role="button"]:has-text("Masuk"), div[role="button"]:has-text("Log in")', { timeout: 3000 });
                } catch (_e) {
                    // Abaikan jika klik gagal (mungkin enter sudah berhasil)
                }
            } catch (_e) {
                console.log('\n⚠️ Form login tidak otomatis ditemukan (Mungkin terhalang popup Cookie/Verifikasi).');
                console.log('👉 SILAKAN LOGIN SECARA MANUAL DI BROWSER YANG TERBUKA (Waktu Anda 2 menit)...');
            }

            console.log('⏳ Menunggu konfirmasi masuk ke Beranda Instagram (Max 120 detik)...');

            // Tunggu indikator login berhasil (ikon Home / Beranda)
            try {
                await page.waitForSelector('svg[aria-label="Home"], svg[aria-label="Beranda"]', { timeout: 120000 });
            } catch (_e) {
                throw new Error('Timeout menunggu login selesai. Pastikan Anda berhasil masuk ke beranda Instagram.');
            }

            // Handle popups (notif dll)
            try {
                const saveInfoBtn = await page.waitForSelector('text=Not Now', { timeout: 3000 });
                if (saveInfoBtn) await saveInfoBtn.click();
            } catch { /* ignore */ }

            try {
                const notifBtn = await page.waitForSelector('text=Not Now', { timeout: 3000 });
                if (notifBtn) await notifBtn.click();
            } catch { /* ignore */ }

            this.isLoggedIn = true;

            // Simpan session (cookies) setelah berhasil login
            await this.context!.storageState({ path: SESSION_FILE });
            console.log('✅ Login berhasil dan session telah disimpan!');

            return true;
        } catch (error: any) {
            console.error('❌ Login gagal:', error.message);

            // Cek kalo ada challenge/verification
            const content = await page.content();
            if (content.includes('checkpoint') || content.includes('challenge')) {
                console.error('⚠️ Instagram minta verifikasi! Coba login manual dulu.');
            } else if (content.includes('Allow essential and optional cookies')) {
                console.error('⚠️ Terhalang popup cookie Instagram.');
            }

            // Jika gagal tapi file session ada, mungkin file corrupt/expired, jadi kita hapus
            if (fs.existsSync(SESSION_FILE)) {
                fs.unlinkSync(SESSION_FILE);
            }

            return false;
        } finally {
            await page.close();
        }
    }

    /**
     * Scrape postingan (menggunakan ekstraksi JSON Internal API)
     */
    async getPost(url: string, existingPage?: any) {
        if (!this.context) throw new Error('Browser belum di-init');

        const shortcodeMatch = url.match(/\/(?:p|reel)\/([^/]+)/);
        const shortcode = shortcodeMatch ? shortcodeMatch[1] : null;
        if (!shortcode) return { success: false, error: 'URL tidak valid' };

        const page = existingPage || await this.context.newPage();

        try {
            console.log(`📥 Scraping JSON State: ${shortcode}`);

            await page.goto(`https://www.instagram.com/p/${shortcode}/`, {
                waitUntil: 'domcontentloaded',
                referer: 'https://www.google.com/'
            });
            await page.waitForTimeout(2000);

            const data = await page.evaluate(() => {
                let item: any = null;
                const scripts = document.querySelectorAll('script');

                for (const s of scripts) {
                    if (s.textContent?.includes('xdt_api__v1__media__shortcode__web_info')) {
                        try {
                            const json = JSON.parse(s.textContent);
                            const findKey = (obj: any, key: string): any => {
                                if (!obj || typeof obj !== 'object') return null;
                                if (key in obj) return obj[key];
                                for (const k in obj) {
                                    const res = findKey(obj[k], key);
                                    if (res) return res;
                                }
                                return null;
                            };

                            const found = findKey(json, 'xdt_api__v1__media__shortcode__web_info');
                            if (found && found.items && found.items[0]) {
                                item = found.items[0];
                                break;
                            }
                        } catch (_e) { /* ignore */ }
                    }
                }

                if (!item) throw new Error('Format response API Instagram tidak dikenali atau postingan private');

                const caption = item.caption?.text || item.edge_media_to_caption?.edges?.[0]?.node?.text || '';

                const mediaList = [];
                // Carousel
                if (item.carousel_media || item.edge_sidecar_to_children) {
                    const children = item.carousel_media || item.edge_sidecar_to_children?.edges?.map((e: any) => e.node) || [];
                    for (const child of children) {
                        const isVid = child.is_video || child.media_type === 2;
                        const url = isVid ? (child.video_url || child.video_versions?.[0]?.url) : (child.display_url || child.image_versions2?.candidates?.[0]?.url);
                        mediaList.push({ type: isVid ? 'video' : 'image', url });
                    }
                } else {
                    // Single media
                    const isVid = item.is_video || item.media_type === 2;
                    const url = isVid ? (item.video_url || item.video_versions?.[0]?.url) : (item.display_url || item.image_versions2?.candidates?.[0]?.url);
                    mediaList.push({ type: isVid ? 'video' : 'image', url });
                }

                // Ambil timestamp
                let timestamp = item.taken_at || item.taken_at_timestamp || 0;
                if (timestamp > 0 && timestamp < 10000000000) timestamp *= 1000;

                return {
                    username: item.user?.username || item.owner?.username || '',
                    caption: caption,
                    likes: item.like_count || item.edge_media_preview_like?.count || 0,
                    commentCount: item.comment_count || item.edge_media_to_parent_comment?.count || 0,
                    comments: [],
                    timestamp: new Date(timestamp).toISOString(),
                    media: mediaList.filter((m: any) => !!m.url),
                    hashtags: (caption.match(/#\w+/g) || []).map((t: string) => t.replace('#', '')),
                };
            });

            console.log('✅ Post API (Internal) berhasil di-scrape');
            return { success: true, data };
        } catch (error: any) {
            console.error('❌ Gagal scrape post API (Internal):', error.message);
            return { success: false, error: error.message };
        } finally {
            if (!existingPage) await page.close().catch(() => { });
        }
    }

    /**
     * Scrape profile
     */
    async getProfile(username: string) {
        if (!this.context) throw new Error('Browser belum di-init');

        const page = await this.context.newPage();

        try {
            console.log(`📥 Scraping profile: @${username}`);

            await page.goto(`https://www.instagram.com/${username}/`, {
                waitUntil: 'domcontentloaded',
                timeout: this.config.timeout,
                referer: 'https://www.google.com/',
            });

            // Cek apakah halaman tersedia
            const content = await page.content();

            if (content.includes('Sorry, this page isn\'t available')) {
                return { success: false, error: `Profile @${username} tidak ditemukan` };
            }

            if (content.includes('This Account is Private')) {
                return { success: false, error: `Profile @${username} adalah akun private` };
            }

            // Coba multiple selector
            try {
                await page.waitForSelector('header', { timeout: 10000 });
            } catch {
                try {
                    await page.waitForSelector('section main', { timeout: 5000 });
                } catch {
                    return { success: false, error: 'Gagal memuat profile' };
                }
            }

            await page.waitForTimeout(2000);

            const data = await page.evaluate(() => {
                const getText = (sel: string) =>
                    document.querySelector(sel)?.textContent?.trim() || '';

                const fullName =
                    getText('header h1') ||
                    getText('header h2') ||
                    getText('section h1') ||
                    getText('section h2') ||
                    '';

                const bio =
                    getText('header span') ||
                    getText('section span') ||
                    '';

                const profilePic =
                    document.querySelector('header img')?.getAttribute('src') ||
                    document.querySelector('section img')?.getAttribute('src') ||
                    '';

                // Stats
                let posts = 0, followers = 0, following = 0;

                const statsElements = document.querySelectorAll('header li, section li, ul li');
                statsElements.forEach(el => {
                    const text = el.textContent?.toLowerCase() || '';
                    const match = el.textContent?.match(/([\d,.]+)/);
                    const count = match ? parseInt(match[1].replace(/,/g, '')) : 0;

                    if (text.includes('post')) posts = count;
                    else if (text.includes('follower')) followers = count;
                    else if (text.includes('following')) following = count;
                });

                // Fallback: ambil dari meta tags
                if (posts === 0 && followers === 0) {
                    const metaDesc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
                    const followersMatch = metaDesc.match(/([\d,.]+)\s*Followers/);
                    const postsMatch = metaDesc.match(/([\d,.]+)\s*Posts/);

                    if (followersMatch) followers = parseInt(followersMatch[1].replace(/,/g, ''));
                    if (postsMatch) posts = parseInt(postsMatch[1].replace(/,/g, ''));
                }

                return {
                    username: fullName,
                    fullName,
                    bio,
                    profilePic,
                    posts,
                    followers,
                    following
                };
            });

            console.log('✅ Profile berhasil di-scrape');
            return { success: true, data };

        } catch (error: any) {
            console.error('❌ Gagal scrape profile:', error.message);
            return { success: false, error: error.message };
        } finally {
            await page.close();
        }
    }

    /**
     * Scrape postingan berdasarkan hashtag (API Interception)
     */
    async getPostsByHashtag(hashtag: string, limit: number = 12) {
        if (!this.context) throw new Error('Browser belum di-init');

        const tag = hashtag.replace(/^#/, '');
        const page = await this.context.newPage();

        try {
            console.log(`🔍 Scraping hashtag API: #${tag} (limit: ${limit})`);

            await page.goto(`https://www.instagram.com/explore/tags/${tag}/`, {
                waitUntil: 'commit',
                timeout: 60000,
                referer: 'https://www.instagram.com/',
            });

            // Ambil data postingan dari internal API Instagram
            const extractedPosts = await page.evaluate(async (tagName: string) => {
                const getCookie = (name: string) => {
                    const value = `; ${document.cookie}`;
                    const parts = value.split(`; ${name}=`);
                    if (parts.length === 2) return parts.pop()?.split(';').shift();
                    return '';
                };

                const res = await fetch(`/api/v1/tags/web_info/?tag_name=${tagName}`, {
                    headers: {
                        'x-ig-app-id': '936619743392459',
                        'x-csrftoken': getCookie('csrftoken') || '',
                        'x-requested-with': 'XMLHttpRequest',
                    }
                });

                if (!res.ok) throw new Error('Gagal memuat API hashtag');

                const json = await res.json();

                // Cari sections dari response
                const sections = json?.data?.top?.sections || json?.data?.recent?.sections || [];
                const postsData: any[] = [];
                for (const section of sections) {
                    const medias = section.layout_content?.medias || section.layout_content?.one_by_two_item?.clips?.items || [];
                    for (const m of medias) {
                        const item = m.media || m; // Struktur bisa berbeda tergantung tipe feed
                        if (!item || !item.code) continue;

                        const caption = item.caption?.text || item.edge_media_to_caption?.edges?.[0]?.node?.text || '';

                        const mediaList = [];
                        if (item.carousel_media || item.edge_sidecar_to_children) {
                            const children = item.carousel_media || item.edge_sidecar_to_children?.edges?.map((e: any) => e.node) || [];
                            for (const child of children) {
                                const isVid = child.is_video || child.media_type === 2;
                                const url = isVid ? (child.video_url || child.video_versions?.[0]?.url) : (child.display_url || child.image_versions2?.candidates?.[0]?.url);
                                mediaList.push({ type: isVid ? 'video' : 'image', url });
                            }
                        } else {
                            const isVid = item.is_video || item.media_type === 2;
                            const url = isVid ? (item.video_url || item.video_versions?.[0]?.url) : (item.display_url || item.image_versions2?.candidates?.[0]?.url);
                            mediaList.push({ type: isVid ? 'video' : 'image', url });
                        }

                        let timestamp = item.taken_at || item.taken_at_timestamp || 0;
                        if (timestamp > 0 && timestamp < 10000000000) timestamp *= 1000;

                        postsData.push({
                            url: `https://www.instagram.com/p/${item.code}/`,
                            username: item.user?.username || item.owner?.username || '',
                            caption: caption,
                            likes: item.like_count || item.edge_media_preview_like?.count || 0,
                            commentCount: item.comment_count || item.edge_media_to_parent_comment?.count || 0,
                            comments: [],
                            timestamp: timestamp ? new Date(timestamp).toISOString() : new Date().toISOString(),
                            media: mediaList.filter((md: any) => !!md.url),
                            hashtags: (caption.match(/#\w+/g) || []).map((t: string) => t.replace('#', '')),
                        });
                    }
                }
                return postsData;
            }, tag);

            if (!extractedPosts.length) {
                await page.close();
                return { success: false, error: `Tidak ada postingan ditemukan untuk #${tag} atau API rate limited` };
            }

            const posts = extractedPosts.slice(0, limit);
            console.log(`✅ Berhasil menarik ${posts.length} postingan langsung dari API Hashtag!`);

            return {
                success: true,
                data: posts,
                meta: {
                    hashtag: `#${tag}`,
                    requested: limit,
                    total: posts.length,
                },
            };
        } catch (error: any) {
            console.error(`❌ Gagal scrape hashtag #${tag}:`, error.message);
            return { success: false, error: error.message };
        } finally {
            await page.close().catch(() => { });
        }
    }

    /**
     * Scrape banyak post sekaligus
     */
    async getMultiplePosts(urls: string[]) {
        const results = [];
        for (let i = 0; i < urls.length; i++) {
            console.log(`\n🔄 Scraping ${i + 1}/${urls.length}`);
            const result = await this.getPost(urls[i]);
            results.push(result);
            await this.delay(2000 + Math.random() * 3000);
        }
        return results;
    }

    /**
     * Helper: Delay
     */
    private delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    /**
     * Check status
     */
    getStatus() {
        return {
            isLoggedIn: this.isLoggedIn,
            browserReady: this.browser !== null,
        };
    }

    /**
     * Close browser
     */
    async close() {
        if (this.context) {
            await this.context.close();
            this.context = null;
        }
        if (this.browser) {
            await this.browser.close();
            this.browser = null;
        }
        this.isLoggedIn = false;
        console.log('🔒 Browser ditutup');
    }
}

// Export singleton instance
export const ig = new InstagramCrawler();