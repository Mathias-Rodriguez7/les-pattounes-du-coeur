-- Les notes internes d'un chat (signalement n°9) : un fil de commentaires, visible des admins,
-- des bénévoles du chat et de la communication. Supprimées avec le chat ; si le compte de
-- l'autrice est supprimé, la note reste avec son nom.
CREATE TABLE "CatNote" (
    "id" UUID NOT NULL,
    "cat_id" UUID NOT NULL,
    "author_id" UUID,
    "author_name" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CatNote_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CatNote_cat_id_createdAt_idx" ON "CatNote"("cat_id", "createdAt");

ALTER TABLE "CatNote" ADD CONSTRAINT "CatNote_cat_id_fkey" FOREIGN KEY ("cat_id") REFERENCES "Cat"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "CatNote" ADD CONSTRAINT "CatNote_author_id_fkey" FOREIGN KEY ("author_id") REFERENCES "Volunteer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
