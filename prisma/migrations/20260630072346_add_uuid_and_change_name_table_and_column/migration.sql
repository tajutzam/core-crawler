/*
  Warnings:

  - You are about to drop the column `tipe_sosmed_id` on the `social_post` table. All the data in the column will be lost.
  - You are about to drop the `tipe_sosmed` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[uuid]` on the table `social_post` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `type_sosmed_id` to the `social_post` table without a default value. This is not possible if the table is not empty.
  - The required column `uuid` was added to the `social_post` table with a prisma-level default value. This is not possible if the table is not empty. Please add this column as optional, then populate it before making it required.
  - Made the column `text` on table `social_post` required. This step will fail if there are existing NULL values in that column.
  - Made the column `comment` on table `social_post` required. This step will fail if there are existing NULL values in that column.

*/
-- DropForeignKey
ALTER TABLE "social_post" DROP CONSTRAINT "social_post_tipe_sosmed_id_fkey";

-- DropIndex
DROP INDEX "social_post_tipe_sosmed_id_idx";

-- AlterTable
ALTER TABLE "social_post" DROP COLUMN "tipe_sosmed_id",
ADD COLUMN     "type_sosmed_id" INTEGER NOT NULL,
ADD COLUMN     "uuid" UUID NOT NULL,
ALTER COLUMN "text" SET NOT NULL,
ALTER COLUMN "comment" SET NOT NULL;

-- DropTable
DROP TABLE "tipe_sosmed";

-- CreateTable
CREATE TABLE "type_sosmed" (
    "id" SERIAL NOT NULL,
    "uuid" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "type_sosmed_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "type_sosmed_uuid_key" ON "type_sosmed"("uuid");

-- CreateIndex
CREATE UNIQUE INDEX "social_post_uuid_key" ON "social_post"("uuid");

-- CreateIndex
CREATE INDEX "social_post_type_sosmed_id_idx" ON "social_post"("type_sosmed_id");

-- AddForeignKey
ALTER TABLE "social_post" ADD CONSTRAINT "social_post_type_sosmed_id_fkey" FOREIGN KEY ("type_sosmed_id") REFERENCES "type_sosmed"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
