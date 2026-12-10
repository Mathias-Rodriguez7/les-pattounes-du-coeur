-- Chat libre : avec un point GPS, la ville devient facultative elle aussi (signalement n°7, suite)
-- Sans point GPS, le schéma exige toujours le lieu et la ville

-- AlterTable
ALTER TABLE "FreeCatInfo" ALTER COLUMN "city" DROP NOT NULL;
