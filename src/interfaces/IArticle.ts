export interface ArticleQuery {
    page?: number;
    perPage?: number;
    search?: string;
    all?: string;
    orderby?: string;
    order?: "asc" | "desc";
    categorySlug?: string;
    categoryId?: string;
}

export interface CreateArticleDTO {
    title: string;
    content: string;
    category_id: number;
    user_id: number;
    files?: Express.Multer.File[];
}

export interface UpdateArticleDTO {
    title?: string;
    content?: string;
    category_id?: number;
    files?: Express.Multer.File[];
}