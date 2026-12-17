-- Les chats libres ont leur propre numéro de suivi : L + AA + MM + NNN (ex. L2601001), saisi
-- par la bénévole et rangé dans Cat.catNumber tant que le chat est libre. Quand il passe chat
-- asso, il reçoit un numéro C et son ancien numéro L est gardé ici.
ALTER TABLE "FreeCatInfo" ADD COLUMN "free_number" VARCHAR(8);

CREATE UNIQUE INDEX "FreeCatInfo_free_number_key" ON "FreeCatInfo"("free_number");
