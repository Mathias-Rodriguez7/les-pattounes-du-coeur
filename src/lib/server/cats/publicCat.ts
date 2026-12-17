import type { Prisma } from '@prisma/client';
import prisma from '#lib/server/prisma.ts';
import { isUuid } from '#lib/cats/catParam.ts';

/**
 * Le chat d'une adresse publique (/adoptions/chat/<ref>) : son numéro, sans tenir compte de la
 * casse, ou son identifiant (anciens liens). Aucun filtre de visibilité : c'est à l'appelant de
 * décider ce qu'il montre.
 */
export async function findCatByRef<S extends Prisma.CatSelect>(
	ref: string,
	select: S
): Promise<Prisma.CatGetPayload<{ select: S }> | null> {
	const where: Prisma.CatWhereInput = isUuid(ref)
		? { id: ref }
		: { catNumber: { equals: ref.trim(), mode: 'insensitive' } };
	return (await prisma.cat.findFirst({ where, select })) as Prisma.CatGetPayload<{
		select: S;
	}> | null;
}
