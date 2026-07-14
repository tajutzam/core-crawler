import { prisma } from "@helpers/Prisma";
import { ErrorHandler } from "@exceptions/ErrorHandler";

class SocialPostService {
    public async findAll(query: any) {
        const { page = 1, perPage = 10, search = "", all = "false", orderby = "id", order = "desc" } = query;

        const filters: any = {};
        if (search) {
            filters.OR = [
                { text: { contains: search.toString(), mode: "insensitive" } },
                { comment: { contains: search.toString(), mode: "insensitive" } },
            ];
        }

        return await prisma.socialPost.findMany({
            where: filters,
            include: { user: true, typeSosmed: true },
            orderBy: { [orderby.toString()]: order.toString().toLowerCase() },
            ...(all === "true" ? {} : { skip: (+page - 1) * +perPage, take: +perPage }),
        });
    }

    public async findOne(id: number) {
        const post = await prisma.socialPost.findUnique({
            where: { id: Number(id) },
            include: { user: true, typeSosmed: true },
        });

        if (!post) throw new ErrorHandler("Social Post not found", 404);
        return post;
    }

    public async create(data: { user_id: number, tipe_sosmed_id: number, text: string, likes: number, comment: string }) {
        return await prisma.socialPost.create({
            data: {
                user_id: data.user_id,
                type_sosmed_id: data.tipe_sosmed_id,
                text: data.text,
                likes: data.likes,
                comment: data.comment,
            },
            include: { user: true, typeSosmed: true },
        });

    }

    public async update(id: number, data: { tipe_sosmed_id?: number, text?: string, likes?: number, comment?: string }) {
        const post = await this.findOne(id);

        return await prisma.socialPost.update({
            where: { id: post.id },
            data: {
                ...(data.tipe_sosmed_id && { tipe_sosmed_id: data.tipe_sosmed_id }),
                ...(data.text !== undefined && { text: data.text }),
                ...(data.likes !== undefined && { likes: data.likes }),
                ...(data.comment !== undefined && { comment: data.comment }),
            },
            include: { user: true, typeSosmed: true },
        });
    }

    public async delete(id: number) {
        const post = await this.findOne(id);

        return await prisma.socialPost.delete({
            where: { id: post.id }
        });
    }
}

export default SocialPostService;
