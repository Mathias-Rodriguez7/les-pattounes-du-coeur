-- AlterTable
ALTER TABLE "Form" ADD COLUMN     "decided_at" TIMESTAMP(3);

-- Les candidatures déjà traitées : leur dernière modification, faute de mieux
UPDATE "Form" SET "decided_at" = "updatedAt" WHERE "status" IN ('APPROVED', 'REJECTED');
