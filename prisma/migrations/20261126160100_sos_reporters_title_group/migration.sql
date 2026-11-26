-- SOS : plusieurs personnes qui signalent, un titre modifiable, des SOS liés

-- CreateTable
CREATE TABLE "SosReporter" (
    "id" UUID NOT NULL,
    "sos_id" UUID NOT NULL,
    "first_name" VARCHAR(100) NOT NULL,
    "last_name" VARCHAR(100) NOT NULL,
    "phone" VARCHAR(30),
    "email" VARCHAR(255),
    "source" "SosSource" NOT NULL DEFAULT 'WEBSITE',
    "reported_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SosReporter_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SosReporter_sos_id_idx" ON "SosReporter"("sos_id");

-- AddForeignKey
ALTER TABLE "SosReporter" ADD CONSTRAINT "SosReporter_sos_id_fkey" FOREIGN KEY ("sos_id") REFERENCES "Sos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- La personne de chaque SOS existant devient sa première personne qui signale
INSERT INTO "SosReporter" ("id", "sos_id", "first_name", "last_name", "phone", "email", "source", "reported_at", "createdAt")
SELECT gen_random_uuid(), "id", "reporter_first_name", "reporter_last_name", "reporter_phone", "reporter_email", "source", "reported_at", "createdAt"
FROM "Sos";

-- AlterTable
ALTER TABLE "Sos" DROP COLUMN "reporter_first_name",
DROP COLUMN "reporter_last_name",
DROP COLUMN "reporter_phone",
DROP COLUMN "reporter_email",
ADD COLUMN "title" VARCHAR(200),
ADD COLUMN "group_id" UUID,
ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- CreateIndex
CREATE INDEX "Sos_group_id_idx" ON "Sos"("group_id");
