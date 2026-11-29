-- Suppression de compte : les avis aux admins (départ d'une bénévole, arrêt d'une FA), la
-- demande d'arrêt FA, et le nom de la bénévole gardé dans les SOS qu'elle a traités

-- CreateEnum
CREATE TYPE "StaffNoticeKind" AS ENUM ('VOLUNTEER_LEFT', 'HOST_STOP_REQUESTED');

-- AlterTable
ALTER TABLE "Host" ADD COLUMN     "stop_requested_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Sos" ADD COLUMN     "handled_by_name" VARCHAR(130);

-- CreateTable
CREATE TABLE "staff_notice" (
    "id" UUID NOT NULL,
    "kind" "StaffNoticeKind" NOT NULL,
    "person_name" VARCHAR(130) NOT NULL,
    "host_id" UUID,
    "items" JSONB NOT NULL DEFAULT '[]',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closed_at" TIMESTAMP(3),

    CONSTRAINT "staff_notice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "staff_notice_dismissal" (
    "notice_id" UUID NOT NULL,
    "volunteer_id" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "staff_notice_dismissal_pkey" PRIMARY KEY ("notice_id","volunteer_id")
);

-- CreateIndex
CREATE INDEX "staff_notice_createdAt_idx" ON "staff_notice"("createdAt");

-- AddForeignKey
ALTER TABLE "staff_notice" ADD CONSTRAINT "staff_notice_host_id_fkey" FOREIGN KEY ("host_id") REFERENCES "Host"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_notice_dismissal" ADD CONSTRAINT "staff_notice_dismissal_notice_id_fkey" FOREIGN KEY ("notice_id") REFERENCES "staff_notice"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "staff_notice_dismissal" ADD CONSTRAINT "staff_notice_dismissal_volunteer_id_fkey" FOREIGN KEY ("volunteer_id") REFERENCES "Volunteer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
