-- Un nouveau statut « À valider » : tout SOS attend la validation d'une admin avant le pool.
-- Seul dans sa migration : Postgres n'utilise une nouvelle valeur qu'une fois celle-ci validée.
ALTER TYPE "SosStatus" ADD VALUE 'PENDING' BEFORE 'NEW';
