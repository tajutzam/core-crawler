import { prisma } from "@helpers/Prisma";
import { ErrorHandler } from "@exceptions/ErrorHandler";
import type { CategoryQuery, CreateCategoryDTO, UpdateCategoryDTO } from "@interfaces/IArticleCategory";

class ArticleCategoryService {
    public async findAll(query: CategoryQuery) {
        const { page = 1, perPage = 10, search = "", all = "false", orderby = "id", order = "desc" } = query;

        const filters = {
            name: { contains: search.toString(), mode: "insensitive" as const },
        };

        return await prisma.articleCategory.findMany({
            where: filters,
            orderBy: { [orderby.toString()]: order.toString().toLowerCase() },
            ...(all === "true" ? {} : { skip: (+page - 1) * +perPage, take: +perPage }),
        });
    }

    public async findOne(parameter: string) {
        const category = await prisma.articleCategory.findFirst({
            where: {
                OR: [{ id: isNaN(+parameter) ? undefined : +parameter }, { slug: parameter }],
            },
        });

        if (!category) throw new ErrorHandler("Category not found", 404);
        return category;
    }

    public async create(data: CreateCategoryDTO) {
        const slug = data.name.toLowerCase().replace(/\s+/g, "-");
        
        return await prisma.articleCategory.create({
            data: {
                name: data.name,
                slug: slug,
            },
        });
    }

    public async update(id: number, data: UpdateCategoryDTO) {
        const category = await this.findOne(id.toString());

        const updateData: any = {};
        if (data.name) {
            updateData.name = data.name;
            updateData.slug = data.name.toLowerCase().replace(/\s+/g, "-");
        }

        return await prisma.articleCategory.update({
            where: { id: category.id },
            data: updateData,
        });
    }

    public async delete(parameter: string) {
        const category = await this.findOne(parameter);
        return await prisma.articleCategory.delete({ where: { id: category.id } });
    }
}

export default ArticleCategoryService;