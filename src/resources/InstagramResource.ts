// Gak perlu import types, langsung aja

export class PostResource {
    /**
     * Transform array of posts
     */
    public collection(data: any[]) {
        return data.map((item) => this.get(item));
    }

    /**
     * Transform single post
     */
    public get(data: any) {
        if (!data) return null;

        return {
            username: data.username,
            caption: data.caption,
            likes: data.likes,
            comments_count: data.commentCount,
            top_comments: (data.comments || []).slice(0, 3),
            posted_at: data.timestamp,
            media: (data.media || []).map((m: any) => ({
                type: m.type,
                url: m.url, // Memperbaiki m.src menjadi m.url
            })),
            hashtags: data.hashtags,
            info: {
                caption_length: (data.caption || '').length,
                has_hashtags: (data.hashtags || []).length > 0,
                is_video: (data.media || []).some((m: any) => m.type === 'video'),
            },
        };
    }
}

export class ProfileResource {
    /**
     * Transform array of profiles
     */
    public collection(data: any[]) {
        return data.map((item) => this.get(item));
    }

    /**
     * Transform single profile
     */
    public get(data: any) {
        if (!data) return null;

        return {
            username: data.username,
            full_name: data.fullName,
            bio: data.bio,
            avatar: data.profilePic,
            stats: {
                posts: data.posts,
                followers: data.followers,
                following: data.following,
            },
            followers_ratio: data.following > 0
                ? (data.followers / data.following).toFixed(2)
                : 'N/A',
            is_verified: false,
            bio_length: (data.bio || '').length,
        };
    }
}

export class ScrapeResultResource {
    /**
     * Transform array of scrape results
     */
    public collection(data: any[]) {
        return data.map((item) => this.get(item));
    }

    /**
     * Transform single scrape result
     */
    public get(data: any) {
        if (!data) return null;

        return {
            success: data.success,
            data: data.data,
            error: data.error,
            url: data.url,
        };
    }
}

// Response resource (buat response wrapper)
export class ResponseResource {
    /**
     * Success response
     */
    public success(data: any = null, message: string = 'Success') {
        return {
            success: true,
            message,
            data,
            timestamp: new Date().toISOString(),
        };
    }

    /**
     * Error response
     */
    public error(message: string = 'Error', code: number = 500) {
        return {
            success: false,
            error: {
                message,
                code,
                timestamp: new Date().toISOString(),
            },
        };
    }

    /**
     * Collection response with meta
     */
    public collection(data: any[], total?: number) {
        return {
            success: true,
            data,
            meta: {
                total: total || data.length,
                count: data.length,
                timestamp: new Date().toISOString(),
            },
        };
    }
}