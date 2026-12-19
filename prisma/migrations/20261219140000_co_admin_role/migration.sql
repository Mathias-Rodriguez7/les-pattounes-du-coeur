-- Un rôle entre l'admin et les autres (signalement n°6) : la co-admin a tous les pouvoirs de
-- l'admin, sauf changer le rôle des bénévoles, modifier le bureau et toucher aux comptes admin
ALTER TYPE "VolunteerRole" ADD VALUE 'CO_ADMIN' AFTER 'ADMIN';
