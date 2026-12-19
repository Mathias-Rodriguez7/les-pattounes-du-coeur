-- Une adoption se valide avec le contrat d'adoption ET le certificat d'engagement signés
-- (retour des clientes, signalement n°10). Un nouveau type de document du chat.
ALTER TYPE "CatDocumentKind" ADD VALUE 'ADOPTION_COMMITMENT' AFTER 'ADOPTION_CONTRACT';
