-- Organigramme : fonction au bureau, pôles et leurs membres, missions de la vue Fonctionnement

-- CreateEnum
CREATE TYPE "BureauRole" AS ENUM ('PRESIDENT', 'VICE_PRESIDENT', 'TREASURER', 'SECRETARY');

-- CreateEnum
CREATE TYPE "OrgDutySection" AS ENUM ('ENTRY', 'STEP', 'SUPPORT');

-- AlterTable
ALTER TABLE "Volunteer" ADD COLUMN     "bureau_role" "BureauRole";

-- CreateTable
CREATE TABLE "pole" (
    "id" UUID NOT NULL,
    "name" VARCHAR(60) NOT NULL,
    "color" VARCHAR(20) NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pole_member" (
    "volunteer_id" UUID NOT NULL,
    "pole_id" UUID NOT NULL,
    "is_lead" BOOLEAN NOT NULL DEFAULT false,
    "fonction" VARCHAR(60),

    CONSTRAINT "pole_member_pkey" PRIMARY KEY ("volunteer_id","pole_id")
);

-- CreateTable
CREATE TABLE "org_duty" (
    "id" UUID NOT NULL,
    "section" "OrgDutySection" NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "title" VARCHAR(60) NOT NULL,
    "detail" VARCHAR(500),
    "note" VARCHAR(120),
    "link" VARCHAR(300),
    "pole_id" UUID,

    CONSTRAINT "org_duty_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "org_duty_person" (
    "duty_id" UUID NOT NULL,
    "volunteer_id" UUID NOT NULL,

    CONSTRAINT "org_duty_person_pkey" PRIMARY KEY ("duty_id","volunteer_id")
);

-- CreateIndex
CREATE INDEX "org_duty_section_order_idx" ON "org_duty"("section", "order");

-- AddForeignKey
ALTER TABLE "pole_member" ADD CONSTRAINT "pole_member_volunteer_id_fkey" FOREIGN KEY ("volunteer_id") REFERENCES "Volunteer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pole_member" ADD CONSTRAINT "pole_member_pole_id_fkey" FOREIGN KEY ("pole_id") REFERENCES "pole"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_duty" ADD CONSTRAINT "org_duty_pole_id_fkey" FOREIGN KEY ("pole_id") REFERENCES "pole"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_duty_person" ADD CONSTRAINT "org_duty_person_duty_id_fkey" FOREIGN KEY ("duty_id") REFERENCES "org_duty"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "org_duty_person" ADD CONSTRAINT "org_duty_person_volunteer_id_fkey" FOREIGN KEY ("volunteer_id") REFERENCES "Volunteer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
