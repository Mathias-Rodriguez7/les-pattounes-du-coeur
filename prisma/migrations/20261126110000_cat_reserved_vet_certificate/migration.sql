-- AlterEnum
ALTER TYPE "CatDocumentKind" ADD VALUE 'VET_CERTIFICATE';

-- AlterTable
ALTER TABLE "Cat" ADD COLUMN     "reserved_at" TIMESTAMP(3),
ADD COLUMN     "reserved_by_id" UUID;

-- AddForeignKey
ALTER TABLE "Cat" ADD CONSTRAINT "Cat_reserved_by_id_fkey" FOREIGN KEY ("reserved_by_id") REFERENCES "Volunteer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
