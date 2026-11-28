-- Organigramme : une icône par pôle et par carte, et l'étape où entre une demande

-- AlterTable
ALTER TABLE "pole" ADD COLUMN     "icon" VARCHAR(30);

-- AlterTable
ALTER TABLE "org_duty" ADD COLUMN     "icon" VARCHAR(30),
ADD COLUMN     "target_step_id" UUID;

-- AddForeignKey
ALTER TABLE "org_duty" ADD CONSTRAINT "org_duty_target_step_id_fkey" FOREIGN KEY ("target_step_id") REFERENCES "org_duty"("id") ON DELETE SET NULL ON UPDATE CASCADE;
