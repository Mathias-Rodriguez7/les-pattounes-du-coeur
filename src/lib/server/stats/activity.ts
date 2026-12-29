// L'activité de l'association mois par mois, pour le graphique de l'accueil (les vrais chiffres :
// avant, le graphique affichait des valeurs inventées). Mêmes règles que les statistiques du dashboard.
import prisma from '#lib/server/prisma.ts';
import { monthlyActivity, ACTIVITY_MONTHS, type ActivityMonth } from '#lib/stats/activity.ts';

export async function getPublicActivity(now: Date = new Date()): Promise<ActivityMonth[]> {
	const since = new Date(now.getFullYear(), now.getMonth() - (ACTIVITY_MONTHS - 1), 1);

	const [catsIn, converted, adoptions, adoptedBeforeSite, freeCats] = await Promise.all([
		// Entrés dans l'asso : les chats de l'asso créés dans la période…
		prisma.cat.findMany({
			where: { status: { not: 'FREE' }, freeInfo: null, createdAt: { gte: since } },
			select: { createdAt: true }
		}),
		// … et les chats libres passés en chat asso dans la période
		prisma.freeCatInfo.findMany({
			where: { convertedAt: { gte: since } },
			select: { convertedAt: true }
		}),
		// Les adoptions, à LEUR date (une adoption annulée ne compte pas)
		prisma.adoption.findMany({
			where: { adoptedAt: { gte: since }, status: { not: 'CANCELLED' } },
			select: { adoptedAt: true }
		}),
		// Les chats repris des anciens tableaux, adoptés sans adoption enregistrée
		prisma.cat.findMany({
			where: { status: 'ADOPTED', adoptedAt: { gte: since } },
			select: { adoptedAt: true }
		}),
		// Les chats libres : attrapés, stérilisés, relâchés
		prisma.freeCatInfo.findMany({
			where: { createdAt: { gte: since } },
			select: { createdAt: true }
		})
	]);

	return monthlyActivity(
		{
			cats: [
				...catsIn.map((cat) => cat.createdAt),
				...converted.flatMap((info) => (info.convertedAt ? [info.convertedAt] : []))
			],
			adoptions: [
				...adoptions.map((adoption) => adoption.adoptedAt),
				...adoptedBeforeSite.flatMap((cat) => (cat.adoptedAt ? [cat.adoptedAt] : []))
			],
			sterilizations: freeCats.map((info) => info.createdAt)
		},
		now
	);
}
