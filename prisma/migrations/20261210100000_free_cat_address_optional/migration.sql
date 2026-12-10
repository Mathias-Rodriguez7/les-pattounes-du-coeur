-- Chat libre : le lieu de relâchage peut n'être qu'un point GPS (un parking, un terrain vague)
-- L'adresse devient facultative ; le schéma exige une adresse OU un point GPS (signalement n°7)

-- AlterTable
ALTER TABLE "FreeCatInfo" ALTER COLUMN "address" DROP NOT NULL;
