import type { Request, Response, Router } from "express";
import Controller from "./Controller";
import { autobind } from "@utils/Autobind";
import { ig } from "@helpers/InstagramCrawler";
import { PostResource, ProfileResource } from "@resources/InstagramResource";

class ScrapingInstagramController extends Controller {
    private postResource: PostResource;
    private profileResource: ProfileResource;

    constructor() {
        super();
        this.postResource = new PostResource();
        this.profileResource = new ProfileResource();
        autobind(this);
        this.routes();
    }

    public routes(): void {
        this.router.get("/health", this.healthCheck);
        this.router.get("/hashtag/:hashtag", this.scrapeByHashtag);
        this.router.post("/post", this.scrapePost);
        this.router.get("/profile/:username", this.scrapeProfile);
    }

    /**
     * Pastikan browser sudah init & login sebelum scraping.
     * Lazy auto-login: hanya login sekali, reuse session berikutnya.
     */
    private async ensureReady(): Promise<void> {
        await ig.autoLogin();
    }

    // GET /health
    private healthCheck(_req: Request, res: Response) {
        return super.success(res, {
            service: "Instagram Scraper API",
            version: "2.0.0",
            status: "running",
            ...ig.getStatus(),
        }, "Service is healthy");
    }

    // GET /hashtag/:hashtag?limit=12
    private async scrapeByHashtag(req: Request, res: Response) {
        try {
            const { hashtag } = req.params;
            const limit = Math.min(Number(req.query.limit) || 12, 50);

            await this.ensureReady();
            const result = await ig.getPostsByHashtag(hashtag, limit);

            if (result.success && result.data) {
                return super.success(res, {
                    posts: result.data, // this.postResource.collection(result.data),
                    meta: result.meta,
                }, `Berhasil scrape #${hashtag}`);
            }

            return super.badRequest(res, result.error || `Gagal scrape hashtag #${hashtag}`);
        } catch (error: any) {
            return super.error(res, error.message);
        }
    }

    // POST /post
    private async scrapePost(req: Request, res: Response) {
        try {
            const { url } = req.body;

            if (!url) {
                return super.badRequest(res, "URL postingan wajib diisi");
            }

            await this.ensureReady();
            const result = await ig.getPost(url);

            if (result.success && result.data) {

                return super.success(res, result.data /* this.postResource.get(result.data) */, "Postingan berhasil di-scrape");
            }

            return super.badRequest(res, result.error || "Gagal scrape postingan");
        } catch (error: any) {
            return super.error(res, error.message);
        }
    }

    // GET /profile/:username
    private async scrapeProfile(req: Request, res: Response) {
        try {
            const { username } = req.params;

            await this.ensureReady();
            const result = await ig.getProfile(username);

            if (result.success && result.data) {
                return super.success(res, this.profileResource.get(result.data), "Profile berhasil di-scrape");
            }

            return super.badRequest(res, result.error || "Gagal scrape profile");
        } catch (error: any) {
            return super.error(res, error.message);
        }
    }

    public getRouter(): Router { return this.router; }
}

export default new ScrapingInstagramController().getRouter();