import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import prisma from '#lib/server/prisma.ts';
import { District } from '@prisma/client';
import { createHost, updateHost } from '#lib/server/hosts/mutations.ts';
import { sendApplicationFormAction } from '#lib/server/forms/applicationLink.ts';
import { deleteHost } from '#lib/server/hosts/stop.ts';
import { addToBlacklistAction } from '#lib/server/blacklist/actions.ts';
import { pendingHostInvitations } from '#lib/server/invitations/queries.ts';
import { cancelInvitationAction, resendInvitationAction } from '#lib/server/invitations/actions.ts';
import { hostFullArgs } from '#lib/types/host.ts';
import { placementHasDates } from '#lib/constants/placement.ts';
import { hasAdminRole, requireAdmin } from '#lib/server/permissions/roles.ts';
import { hostOverview, pageTasks } from '#lib/server/dashboard/pageTasks.ts';
import { placeholderContactWhere } from '#lib/person/placeholderContact.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	// Accès : avant le try, pour que le catch n'attrape pas la redirection
	const user = requireAdmin(locals);

	try {
		// 🔍 Récupérer les filtres depuis les query params
		const districtParam = url.searchParams.get('district');

		// ✅ Valide les filtres (district optionnel)
		const districtFilter =
			districtParam && Object.values(District).includes(districtParam as District)
				? (districtParam as District)
				: undefined;

		// 🏗️ Construire la condition WHERE
		const whereCondition = {
			...(districtFilter && { profil: { district: districtFilter } })
		};

		// 📊 Récupérer les STATS (avec filtres)
		const [totalHosts, incompleteProfiles, activeHosts, breakHosts, recruitedThisYear] =
			await Promise.all([
				// 1. Total de familles d'accueil
				prisma.host.count({
					where: {
						...whereCondition,
						actif: {
							not: 'STOP'
						}
					}
				}),

				// 2. Profils incomplets
				prisma.host.count({
					where: {
						...whereCondition,
						profil: {
							...(districtFilter && { district: districtFilter }),
							OR: [
								{ firstName: '' },
								{ lastName: '' },
								{ phone: '' },
								{ email: '' },
								{ address: '' },
								// Coordonnées provisoires (reprise des Sheets)
								...placeholderContactWhere.OR
							]
						}
					}
				}),

				// 3. Familles en activité
				prisma.host.count({
					where: {
						...whereCondition,
						actif: 'ACTIVE'
					}
				}),

				// 4. Familles en pause
				prisma.host.count({
					where: {
						...whereCondition,
						actif: 'BREAK'
					}
				}),

				// 5. Familles recrutées cette année
				prisma.host.count({
					where: {
						...whereCondition,
						createdAt: {
							gte: new Date(new Date().getFullYear(), 0, 1)
						}
					}
				})
			]);

		// 📋 Récupérer toutes les familles avec leurs données (avec filtres)
		const hosts = await prisma.host.findMany({
			where: whereCondition,
			...hostFullArgs,
			orderBy: { createdAt: 'desc' }
		});

		// ✅ NOUVEAU : Calculer les stats de placements pour chaque host
		const hostsWithStats = hosts.map((host) => {
			// Seulement les vrais placements (le chat est venu chez elle) : pas les propositions
			const real = host.placements.filter((p) => placementHasDates(p.status));
			const long = real.filter((p) => p.type === 'LONG').length;
			const short = real.filter((p) => p.type === 'SHORT').length;

			const placementStats = {
				long,
				short,
				total: long + short
			};

			return {
				...host,
				placementStats
			};
		});

		// La vue d'ensemble : ce qui concerne les FA. Les propositions en cours (par chat), les FA
		// en pause depuis longtemps, les contrats à relancer, les FA indisponibles.
		// (Les candidatures se traitent dans Formulaires ; les chats sans FA, dans Chats)
		const [overviewTasks, overview] = await Promise.all([
			pageTasks(user, (task) => ['F2', 'F5', 'F6'].includes(task.rule)),
			hostOverview()
		]);

		return {
			overviewTasks,
			overview,
			hosts: hostsWithStats,
			// Les candidatures (invitations pas encore acceptées) : affichées dans la liste, filtre « En attente »
			invitations: await pendingHostInvitations(),
			stats: {
				totalHosts,
				incompleteProfiles,
				activeHosts,
				breakHosts,
				recruitedThisYear
			},
			isAdmin: true,
			filters: {
				district: districtFilter || null
			}
		};
	} catch (error) {
		console.error('Erreur lors du chargement des familles d’accueil:', error);
		throw error;
	}
};

export const actions: Actions = {
	createHost: async ({ request, locals }) => {
		try {
			const result = await createHost({ request, locals });
			if (!result.success) {
				return fail(400, result);
			}
			return result;
		} catch (error) {
			console.error('Erreur création famille d’accueil:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	// « Lui envoyer le formulaire bénévole » (en-tête d'une FA) : le circuit classique
	sendApplicationForm: sendApplicationFormAction,

	updateHost: async ({ request, locals }) => {
		try {
			const result = await updateHost({ request, locals });
			if (!result.success) {
				return fail(400, result);
			}
			return result;
		} catch (error) {
			console.error('Erreur mise à jour famille d’accueil:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	// Supprimer une FA (admin) : bloqué tant que des chats sont chez elle ; « Arrêtée » si elle en
	// a déjà accueilli (elle reste dans leur historique). Son compte bénévole, s'il existe, reste.
	deleteProfile: async ({ request, locals }) => {
		if (!hasAdminRole(locals.user)) {
			return fail(403, { success: false, error: 'Non autorisé' });
		}
		const profileId = (await request.formData()).get('profileId');
		if (typeof profileId !== 'string' || !profileId) {
			return fail(400, { success: false, error: 'ID manquant' });
		}
		const host = await prisma.host.findUnique({
			where: { profilId: profileId },
			select: { id: true }
		});
		if (!host) return fail(404, { success: false, error: 'Famille d’accueil introuvable' });

		const result = await deleteHost(host.id);
		if (!result.ok) return fail(409, { success: false, error: result.error });
		return { success: true, message: result.message };
	},

	// Même action que la page Blacklist (admin uniquement, compte retrouvé par l'email)
	addToBlacklist: addToBlacklistAction,
	// Encart « Inscriptions en attente »
	resendInvitation: resendInvitationAction,
	cancelInvitation: cancelInvitationAction
};
