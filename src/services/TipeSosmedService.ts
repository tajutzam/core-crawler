import { prisma } from "@helpers/Prisma";
import { ErrorHandler } from "@exceptions/ErrorHandler";

class TipeSosmedService {
    public async findAll() {
        return await prisma.typeSosmed.findMany({
            orderBy: { id: "desc" }
        });
    }

    public async findOne(id: number) {
        const typeSosmed = await prisma.typeSosmed.findUnique({
            where: { id: Number(id) }
        });
        if (!typeSosmed) throw new ErrorHandler("Tipe Sosmed not found", 404);
        return typeSosmed;
    }

    public async create(data: { name: string }) {
        const existing = await prisma.typeSosmed.findFirst({
            where: { name: { equals: data.name, mode: 'insensitive' } }
        });
        if (existing) throw new ErrorHandler("Tipe Sosmed already exists", 400);

        return await prisma.typeSosmed.create({
            data: {
                name: data.name
            }
        });
    }

    public async update(id: number, data: { name: string }) {
        const typeSosmed = await this.findOne(id);

        return await prisma.typeSosmed.update({
            where: { id: typeSosmed.id },
            data: {
                name: data.name
            }
        });
    }

    public async delete(id: number) {
        const typeSosmed = await this.findOne(id);

        // Cek jika ada postingan terkait
        const linkedPosts = await prisma.socialPost.findFirst({
            where: { type_sosmed_id: typeSosmed.id }
        });

        if (linkedPosts) {
            throw new ErrorHandler("Cannot delete Tipe Sosmed because it has associated Social Posts", 400);
        }

        return await prisma.typeSosmed.delete({
            where: { id: typeSosmed.id }
        });
    }
}

export default TipeSosmedService;
