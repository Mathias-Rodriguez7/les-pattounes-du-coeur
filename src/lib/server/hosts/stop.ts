import { ADMIN_LEVEL_ROLES } from '#lib/volunteers/adminRole.ts';
import prisma from '#lib/server/prisma.ts';
import { IN_HOME_PLACEMENT } from '#lib/server/dashboard/myStats.ts';
import { sendHostStopRequestEmail } from '#lib/server/mailer.ts';

// L'arrêt d'une famille d'accueil :
// - une FA qui est aussi bénévole le demande depuis son profil : les admins sont prévenues (mail
//   + avis du dashboard), placent ses chats ailleurs, puis suppriment son profil FA ;
// - une admin supprime une FA : seulement si plus aucun chat n'est chez elle. Une FA qui a déjà
//   accueilli des chats est « Arrêtée » (son nom reste dans l'historique de ces chats) ; sinon
//   sa fiche FA est supprimée. Son compte bénévole, si elle en a un, ne change pas.

/** Les chats qui sont chez elle en ce moment */
export async function catsAtHome(hostId: string) {
	const placements = await prisma.placement.findMany({
		where: { hostId, ...IN_HOME_PLACEMENT },
		select: { cat: { select: { id: true, name: true, catNumber: true } } }
	});
	return placements.map(({ cat }) => ({
		id: cat.id,
		label: cat.name ?? cat.catNumber ?? 'Chat sans nom'
	}));
}

type Result = { ok: true; message: string } | { ok: false; error: string };

/** « Arrêter d'être famille d'accueil » : la demande, depuis son profil bénévole */
export async function requestHostStop(volunteerId: string): Promise<Result> {
	const volunteer = await prisma.volunteer.findUnique({
		where: { id: volunteerId },
		select: {
			profil: {
				select: {
					firstName: true,
					lastName: true,
					host: { select: { id: true, stopRequestedAt: true } }
				}
			}
		}
	});
	const host = volunteer?.profil.host;
	if (!volunteer || !host) return { ok: false, error: 'Vous n’êtes pas famille d’accueil' };
	if (host.stopRequestedAt) return { ok: true, message: 'Votre demande est déjà envoyée' };

	const name = `${volunteer.profil.firstName} ${volunteer.profil.lastName}`.trim();
	const cats = await catsAtHome(host.id);
	await prisma.$transaction([
		prisma.host.update({ where: { id: host.id }, data: { stopRequestedAt: new Date() } }),
		prisma.staffNotice.create({
			data: { kind: 'HOST_STOP_REQUESTED', personName: name, hostId: host.id }
		})
	]);

	const admins = await prisma.volunteer.findMany({
		where: { role: { in: [...ADMIN_LEVEL_ROLES] } },
		select: { profil: { select: { firstName: true, email: true } } }
	});
	await Promise.all(
		admins.map(async ({ profil }) => {
			try {
				await sendHostStopRequestEmail({
					to: profil.email,
					adminFirstName: profil.firstName,
					personName: name,
					hostId: host.id,
					cats: cats.map((cat) => cat.label)
				});
			} catch (error) {
				console.error('Erreur envoi mail arrêt FA :', error);
			}
		})
	);
	return { ok: true, message: 'Demande envoyée : une admin va s’en occuper' };
}

/** Annuler sa demande (tant que son profil FA n'est pas supprimé) */
export async function cancelHostStop(volunteerId: string): Promise<Result> {
	const host = await prisma.host.findFirst({
		where: { profil: { volunteer: { id: volunteerId } } },
		select: { id: true }
	});
	if (!host) return { ok: false, error: 'Vous n’êtes pas famille d’accueil' };
	await prisma.$transaction([
		prisma.host.update({ where: { id: host.id }, data: { stopRequestedAt: null } }),
		closeHostNotices(host.id)
	]);
	return { ok: true, message: 'Demande annulée : vous restez famille d’accueil' };
}

/** Les avis « arrêt FA » de cette FA ne s'affichent plus (réglés) */
function closeHostNotices(hostId: string) {
	return prisma.staffNotice.updateMany({
		where: { hostId, kind: 'HOST_STOP_REQUESTED', closedAt: null },
		data: { closedAt: new Date() }
	});
}

/**
 * Supprimer une FA (admin), depuis la page Familles d'accueil. Bloqué tant que des chats sont
 * chez elle. Son compte bénévole, si elle en a un, reste.
 */
export async function deleteHost(hostId: string): Promise<Result> {
	const host = await prisma.host.findUnique({
		where: { id: hostId },
		select: {
			id: true,
			profilId: true,
			profil: {
				select: {
					volunteer: { select: { id: true } },
					_count: { select: { adoptions: true } }
				}
			},
			_count: { select: { placements: true } }
		}
	});
	if (!host) return { ok: false, error: 'Famille d’accueil introuvable' };

	const cats = await catsAtHome(hostId);
	if (cats.length > 0) {
		const list = cats.map((cat) => cat.label).join(', ');
		return {
			ok: false,
			error: `${cats.length > 1 ? `${cats.length} chats sont` : '1 chat est'} encore chez elle (${list}) : placez-${cats.length > 1 ? 'les' : 'le'} d’abord dans une autre FA.`
		};
	}

	// Elle a déjà accueilli des chats : « Arrêtée », son nom reste dans leur historique
	if (host._count.placements > 0) {
		await prisma.$transaction([
			prisma.host.update({
				where: { id: hostId },
				data: { actif: 'STOP', isAvailable: false, stopRequestedAt: null, stoppedAt: new Date() }
			}),
			closeHostNotices(hostId)
		]);
		return {
			ok: true,
			message: 'FA arrêtée : elle reste dans l’historique des chats qu’elle a accueillis'
		};
	}

	await prisma.$transaction(async (tx) => {
		await tx.staffNotice.updateMany({
			where: { hostId, kind: 'HOST_STOP_REQUESTED', closedAt: null },
			data: { closedAt: new Date() }
		});
		await tx.host.delete({ where: { id: hostId } });
		// Plus aucune autre place dans l'association (ni bénévole, ni adoptante) : la personne aussi
		if (!host.profil.volunteer && host.profil._count.adoptions === 0) {
			await tx.profil.delete({ where: { id: host.profilId } });
		}
	});
	return { ok: true, message: 'Famille d’accueil supprimée' };
}
