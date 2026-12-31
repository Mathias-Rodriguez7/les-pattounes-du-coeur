-- L'extérieur : aucun, balcon ou terrasse, jardin (avant : une simple case oui / non).
-- Celui d'une FA (Host.outdoor), et ce dont un chat a besoin (Cat.outdoor_need).
CREATE TYPE "Outdoor" AS ENUM ('NONE', 'TERRACE', 'GARDEN');

-- Une FA qui avait coché « Extérieur » : on devine d'après sa description.
-- « jardin » d'abord ; sinon balcon, terrasse… ; sans indice, balcon ou terrasse (le plus petit
-- extérieur : on ne promet pas un jardin qu'on n'a pas vu). Même règle que outdoorFromText.
CREATE FUNCTION pg_temp.legacy_outdoor(outside BOOLEAN, description TEXT) RETURNS "Outdoor" AS $$
  SELECT CASE
    WHEN outside IS NOT TRUE THEN 'NONE'::"Outdoor"
    WHEN description ~* 'jardin' THEN 'GARDEN'::"Outdoor"
    ELSE 'TERRACE'::"Outdoor"
  END
$$ LANGUAGE SQL IMMUTABLE;

-- Les FA
ALTER TABLE "Host" ADD COLUMN "outdoor" "Outdoor" NOT NULL DEFAULT 'NONE';
UPDATE "Host" SET "outdoor" = pg_temp.legacy_outdoor("outside", "outside_description");
ALTER TABLE "Host" DROP COLUMN "outside";

-- Les candidatures FA déjà envoyées, et les invitations en attente : leurs données (JSON)
-- passent au nouveau format, pour pouvoir encore être acceptées
UPDATE "Form"
SET "data" = ("data" - 'outside') || jsonb_build_object(
  'outdoor',
  pg_temp.legacy_outdoor(("data" ->> 'outside') IN ('true', 'on'), "data" ->> 'outsideDescription')
)
WHERE "type" = 'HOST' AND "data" ? 'outside';

UPDATE "Invitation"
SET "data" = ("data" - 'outside') || jsonb_build_object(
  'outdoor',
  pg_temp.legacy_outdoor(("data" ->> 'outside') IN ('true', 'on'), "data" ->> 'outsideDescription')
)
WHERE "kind" = 'HOST' AND "data" ? 'outside';

-- Les chats : « Non » devient « Pas besoin d'extérieur ». « Oui » ne disait pas si une terrasse
-- suffit : il redevient « Non renseigné », à revérifier sur la fiche.
ALTER TABLE "Cat" ADD COLUMN "outdoor_need" "Outdoor";
UPDATE "Cat" SET "outdoor_need" = 'NONE' WHERE "is_outside" = false;
ALTER TABLE "Cat" DROP COLUMN "is_outside";
