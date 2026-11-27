-- Le formulaire SOS du site : combien de chats, danger immédiat, depuis quand, approchable

-- CreateEnum
CREATE TYPE "SosCatCount" AS ENUM ('ONE', 'FEW', 'MANY');

-- CreateEnum
CREATE TYPE "SosDanger" AS ENUM ('YES', 'NO', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "SosSeenSince" AS ENUM ('TODAY', 'FEW_DAYS', 'WEEKS', 'LONGER');

-- AlterTable
ALTER TABLE "Sos" ADD COLUMN     "approachable" BOOLEAN,
ADD COLUMN     "cat_count" "SosCatCount",
ADD COLUMN     "danger" "SosDanger",
ADD COLUMN     "seen_since" "SosSeenSince";
