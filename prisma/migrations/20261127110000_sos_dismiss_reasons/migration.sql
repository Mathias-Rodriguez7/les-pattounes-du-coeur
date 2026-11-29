-- Les motifs de « sans suite » : la liste des clientes. Les anciens motifs sans équivalent
-- (introuvable, fausse alerte, autre) deviennent « chat pas revu » ; la note libre reste.

ALTER TYPE "SosDismissReason" RENAME TO "SosDismissReason_old";

CREATE TYPE "SosDismissReason" AS ENUM ('GHOST', 'HANDLED_BY_REPORTER', 'DECEASED', 'OTHER_ASSOCIATION', 'OUT_OF_AREA', 'CARE_REQUEST', 'DUPLICATE', 'NOT_SEEN_AGAIN', 'OWNER_FOUND');

ALTER TABLE "Sos" ALTER COLUMN "dismiss_reason" TYPE "SosDismissReason" USING (
  CASE
    WHEN "dismiss_reason" IS NULL THEN NULL
    WHEN "dismiss_reason"::text = 'DECEASED' THEN 'DECEASED'
    ELSE 'NOT_SEEN_AGAIN'
  END
)::"SosDismissReason";

DROP TYPE "SosDismissReason_old";
