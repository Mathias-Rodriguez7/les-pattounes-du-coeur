-- Les statuts d'un chat (signalement n°11) : « En soins », « Bébé » et « FALD » (FA longue durée).
-- Seul « Disponible » est visible sur le site public ; les autres restent pris en charge par l'asso
ALTER TYPE "CatStatus" ADD VALUE 'MEDICAL' AFTER 'SOCIALIZE';
ALTER TYPE "CatStatus" ADD VALUE 'BABY' AFTER 'MEDICAL';
ALTER TYPE "CatStatus" ADD VALUE 'LONG_TERM' AFTER 'BABY';
