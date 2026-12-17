-- Placements : le TYPE (classique / relais) et l'ÉTAPE (proposé, transfert, en place, en pause,
-- terminé, refusé) sont séparés. Avant, « Proposition » et « Transfert » étaient des types.

-- 1. La nouvelle étape, calculée depuis l'ancien type et l'ancien statut
CREATE TYPE "PlacementStatus" AS ENUM ('PROPOSED', 'TRANSFER', 'ACTIVE', 'PAUSED', 'ENDED', 'REFUSED');

ALTER TABLE "Placement" ADD COLUMN "stage" "PlacementStatus";

UPDATE "Placement" SET "stage" = (CASE
    WHEN "type" = 'PROPOSAL' AND "status" = 'STOP' THEN 'REFUSED'
    WHEN "type" = 'PROPOSAL' THEN 'PROPOSED'
    WHEN "type" = 'TRANSFER' AND "status" = 'STOP' THEN 'ENDED'
    WHEN "type" = 'TRANSFER' THEN 'TRANSFER'
    WHEN "status" = 'BREAK' THEN 'PAUSED'
    WHEN "status" = 'STOP' THEN 'ENDED'
    ELSE 'ACTIVE'
END)::"PlacementStatus";

ALTER TABLE "Placement" DROP COLUMN "status";
ALTER TABLE "Placement" RENAME COLUMN "stage" TO "status";
ALTER TABLE "Placement" ALTER COLUMN "status" SET NOT NULL;
ALTER TABLE "Placement" ALTER COLUMN "status" SET DEFAULT 'PROPOSED';

-- 2. Le type : classique ou relais. Les propositions et transferts existants n'en avaient pas :
--    7 sur 10 deviennent classiques, les autres des relais (données de démonstration)
CREATE TYPE "PlacementType_new" AS ENUM ('LONG', 'SHORT');

ALTER TABLE "Placement" ALTER COLUMN "type" DROP DEFAULT;
ALTER TABLE "Placement" ALTER COLUMN "type" TYPE "PlacementType_new" USING (CASE
    WHEN "type"::text IN ('LONG', 'SHORT') THEN "type"::text
    WHEN random() < 0.7 THEN 'LONG'
    ELSE 'SHORT'
END)::"PlacementType_new";
DROP TYPE "PlacementType";
ALTER TYPE "PlacementType_new" RENAME TO "PlacementType";
ALTER TABLE "Placement" ALTER COLUMN "type" SET DEFAULT 'LONG';

-- 3. La pause (et le relais qui la couvre)
ALTER TABLE "Placement" ADD COLUMN "pause_start" DATE;
ALTER TABLE "Placement" ADD COLUMN "pause_end" DATE;
ALTER TABLE "Placement" ADD COLUMN "replaces_id" UUID;
ALTER TABLE "Placement" ADD CONSTRAINT "Placement_replaces_id_fkey" FOREIGN KEY ("replaces_id") REFERENCES "Placement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
