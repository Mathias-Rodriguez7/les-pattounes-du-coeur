-- Compatibilités d'un chat : « Non renseigné » (null) devient possible et c'est la valeur par défaut.
-- Avant, false par défaut s'affichait « Non » (review frontend). Les valeurs existantes ne changent pas.

-- AlterTable
ALTER TABLE "Cat" ALTER COLUMN "is_ok_cat" DROP DEFAULT,
ALTER COLUMN "is_ok_dog" DROP DEFAULT,
ALTER COLUMN "is_ok_child" DROP DEFAULT,
ALTER COLUMN "is_outside" DROP DEFAULT;
