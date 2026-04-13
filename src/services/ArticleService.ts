import { prisma } from "@helpers/Prisma";
import { ErrorHandler } from "@exceptions/ErrorHandler";
import { deleteFile, saveFile } from "@helpers/File";
import slugify from "slug";
import { validate as uuidValidate } from "uuid";
import type { ArticleQuery, CreateArticleDTO, UpdateArticleDTO } from "@interfaces/IArticle";

class ArticleService {
    public async findAll(query: ArticleQuery) {
        const { 
            page = 1, perPage = 10, search = "", 
            all = "false", orderby = "id", order = "desc",
            categorySlug, categoryId 
        } = query;

        const filters: any = {
            OR: [
                { title: { contains: search.toString(), mode: "insensitive" } },
                { content: { contains: search.toString(), mode: "insensitive" } },
            ]
        };

        if (categorySlug) {
            const category = await prisma.articleCategory.findUnique({ where: { slug: categorySlug} });
            if (!category) throw new ErrorHandler("Category not found", 404);
            filters.category_id = category.id;
        } else if (categoryId) {
            filters.category_id = +categoryId;
        }

        return await prisma.article.findMany({
            where: filters,
            include: { images: true, category: true },
            orderBy: { [orderby.toString()]: order.toString().toLowerCase() },
            ...(all === "true" ? {} : { skip: (+page - 1) * +perPage, take: +perPage }),
        });
    }

    public async findOne(parameter: string) {
        const article = await prisma.article.findFirst({
            where: {
                OR: [
                    { id: isNaN(+parameter) ? undefined : +parameter },
                    { slug: parameter },
                    { uuid: uuidValidate(parameter) ? parameter : undefined },
                ],
            },
            include: { images: true, category: true },
        });

        if (!article) throw new ErrorHandler("Article not found", 404);
        return article;
    }

    public async create(data: CreateArticleDTO) {
        const slugTitle = slugify(data.title, { lower: true });
        
        const existingSlug = await prisma.article.findUnique({ where: { slug: slugTitle } });
        if (existingSlug) throw new ErrorHandler("Title already exists", 400);

        const imagePaths = data.files ? await Promise.all(data.files.map((f) => saveFile(f, "articles"))) : [];

        return await prisma.article.create({
            data: {
                title: data.title,
                content: data.content,
                slug: slugTitle,
                category_id: +data.category_id,
                user_id: data.user_id,
                images: { createMany: { data: imagePaths.map((path) => ({ path })) } },
            },
            include: { images: true, category: true },
        });
    }

    public async update(parameter: string, data: UpdateArticleDTO) {
        const article = await this.findOne(parameter);

        const imagePaths = data.files ? await Promise.all(data.files.map((f) => saveFile(f, "articles"))) : [];

        return await prisma.article.update({
            where: { id: article.id },
            data: {
                ...(data.title && { title: data.title, slug: slugify(data.title, { lower: true }) }),
                ...(data.content && { content: data.content }),
                ...(data.category_id && { category_id: +data.category_id }),
                images: { createMany: { data: imagePaths.map((path) => ({ path })) } },
            },
            include: { images: true, category: true },
        });
    }

    public async delete(parameter: string) {
        const article = await this.findOne(parameter);

        article.images.forEach((img) => deleteFile(img.path));
        
        await prisma.articleImage.deleteMany({ where: { articleId: article.id } });
        return await prisma.article.delete({ where: { id: article.id } });
    }
}

export default ArticleService;