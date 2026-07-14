-- CreateTable
CREATE TABLE "tipe_sosmed" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tipe_sosmed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_post" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "tipe_sosmed_id" INTEGER NOT NULL,
    "text" TEXT,
    "likes" BOOLEAN NOT NULL DEFAULT false,
    "comment" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "social_post_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "social_post_user_id_idx" ON "social_post"("user_id");

-- CreateIndex
CREATE INDEX "social_post_tipe_sosmed_id_idx" ON "social_post"("tipe_sosmed_id");

-- AddForeignKey
ALTER TABLE "social_post" ADD CONSTRAINT "social_post_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "social_post" ADD CONSTRAINT "social_post_tipe_sosmed_id_fkey" FOREIGN KEY ("tipe_sosmed_id") REFERENCES "tipe_sosmed"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
