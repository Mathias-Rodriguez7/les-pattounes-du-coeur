-- La date de l'adoption : le jour où le chat part chez l'adoptant, choisi dans le formulaire.
-- Le graphique et les statistiques la comptent (et non plus le jour de la saisie).
-- Les adoptions déjà enregistrées prennent leur jour de saisie.
ALTER TABLE "Adoption" ADD COLUMN "adopted_at" DATE;
UPDATE "Adoption" SET "adopted_at" = "createdAt"::date;
ALTER TABLE "Adoption" ALTER COLUMN "adopted_at" SET NOT NULL;

-- Les chats repris des anciens tableaux, adoptés avant le site : la date notée dans le Sheet
ALTER TABLE "Cat" ADD COLUMN "adopted_at" DATE;
