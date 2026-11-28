-- Organigramme : qui agit à chaque étape, et la liste des actions (ou des noms, en soutien)

-- AlterTable
ALTER TABLE "org_duty" ADD COLUMN     "actor" VARCHAR(80),
ADD COLUMN     "items" TEXT[] DEFAULT ARRAY[]::TEXT[];
