-- Durées de conservation (RGPD) : deux dates qui manquaient pour savoir quand elles commencent.
-- Chat décédé : la fin du suivi (adoptants gardés 15 ans après). FA arrêtée : 5 ans après.
-- Les données existantes prennent leur date de dernière modification (au plus tard, donc
-- prudent : on garde plutôt plus longtemps que moins).

-- AlterTable
ALTER TABLE "Cat" ADD COLUMN "died_at" DATE;
ALTER TABLE "Host" ADD COLUMN "stopped_at" TIMESTAMP(3);

-- Backfill
UPDATE "Cat" SET "died_at" = "updatedAt"::date WHERE "status" = 'DEAD';
UPDATE "Host" SET "stopped_at" = "updatedAt" WHERE "actif" = 'STOP';
