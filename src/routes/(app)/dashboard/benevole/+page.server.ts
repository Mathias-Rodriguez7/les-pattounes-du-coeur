import { fail } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import prisma from '#lib/server/prisma.ts';
import { District, VolunteerRole } from '@prisma/client';
import { createVolunteer, updateVolunteer } from '#lib/server/volunteers/mutations.ts';
import { createHost } from '#lib/server/hosts/mutations.ts';
import { deleteProfile } from '#lib/server/mutations.ts';
import { addToBlacklistAction } from '#lib/server/blacklist/actions.ts';
import { pendingVolunteerInvitations } from '#lib/server/invitations/queries.ts';
import { cancelInvitationAction, resendInvitationAction } from '#lib/server/invitations/actions.ts';
import { activeBlacklistArgs } from '#lib/types/blacklist.ts';
import { hasAdminRole, requireAdmin } from '#lib/server/permissions/roles.ts';
import { longVolunteerPauses, pageTasks } from '#lib/server/dashboard/pageTasks.ts';
import { allTasks, snoozesByVolunteer } from '#lib/server/tasks.ts';
import { tasksByVolunteer } from '#lib/tasks/board.ts';

export const load: PageServerLoad = async ({ locals, url }) => {
	// Page réservée à l'admin (avant le try : redirect() lance une exception)
	const user = requireAdmin(locals);

	try {
		// 🔍 Récupérer les filtres depuis les query params
		const districtParam = url.searchParams.get('district');
		const roleParam = url.searchParams.get('role');

		// ✅ Valide les filtres (district optionnel)
		const districtFilter =
			districtParam && Object.values(District).includes(districtParam as District)
				? (districtParam as District)
				: undefined;

		const roleFilter =
			roleParam && Object.values(VolunteerRole).includes(roleParam as VolunteerRole)
				? (roleParam as VolunteerRole)
				: undefined;

		// 🏗️ Construire la condition WHERE
		const whereCondition = {
			...(districtFilter && { profil: { district: districtFilter } }),
			...(roleFilter && { role: roleFilter })
		};

		// 📊 Récupérer les STATS (avec filtres)
		const [
			totalVolunteers,
			incompleteProfiles,
			activeVolunteers,
			pausedVolunteers,
			recruitedThisYear
		] = await Promise.all([
			// 1. Total de bénévoles
			prisma.volunteer.count({
				where: {
					...whereCondition,
					actif: {
						not: 'STOP'
					}
				}
			}),

			// 2. Profils incomplets (FIXE: pas de duplication)
			prisma.volunteer.count({
				where: {
					...whereCondition,
					profil: {
						OR: [{ firstName: '' }, { lastName: '' }, { phone: '' }, { email: '' }, { address: '' }]
					}
				}
			}),

			// 3. Bénévoles en activité
			prisma.volunteer.count({
				where: {
					...whereCondition,
					actif: 'ACTIVE'
				}
			}),

			// 4. Bénévoles en pause
			prisma.volunteer.count({
				where: {
					...whereCondition,
					actif: 'BREAK'
				}
			}),

			// 5. Bénévoles recrutés cette année
			prisma.volunteer.count({
				where: {
					...whereCondition,
					createdAt: {
						gte: new Date(new Date().getFullYear(), 0, 1)
					}
				}
			})
		]);

		// 📋 Récupérer tous les bénévoles avec leurs données (avec filtres)
		const volunteers = await prisma.volunteer.findMany({
			where: whereCondition,
			include: {
				profil: {
					include: {
						host: true,
						// Sa blacklist active : badge dans la fiche + filtre « Blacklist »
						blacklists: activeBlacklistArgs
					}
				},
				cats: {
					include: {
						cat: {
							select: {
								id: true,
								name: true,
								status: true,
								placements: {
									include: {
										host: {
											include: {
												profil: {
													select: {
														firstName: true,
														lastName: true
													}
												}
											}
										}
									}
								}
							}
						}
					}
				},
				assignedForms: true,
				// Les chats qu'elle ne suit plus (historique), du plus récent au plus ancien
				catHistory: {
					include: { cat: { select: { id: true, name: true, status: true } } },
					orderBy: { endedAt: 'desc' }
				}
			},
			orderBy: {
				createdAt: 'desc'
			}
		});

		return {
			// La vue d'ensemble : les bénévoles surchargées, les invitations
			// (les candidatures se traitent dans Formulaires)
			overviewTasks: await pageTasks(user, (task) => ['B3', 'B2'].includes(task.rule)),
			// … et les bénévoles en pause depuis plus de 3 mois, sans date de fin
			longPauses: await longVolunteerPauses(),
			volunteers,
			// Ce que chaque bénévole a à faire : colonne « À faire », filtre « Tâches », son panneau
			tasksByVolunteer: tasksByVolunteer(await allTasks()),
			// Ce que chacune a mis de côté : hors de ses compteurs, visible dans son panneau
			snoozesByVolunteer: await snoozesByVolunteer(),
			// Les candidatures (invitations pas encore acceptées) : affichées dans la liste, filtre « En attente »
			invitations: await pendingVolunteerInvitations(),
			stats: {
				totalVolunteers,
				incompleteProfiles,
				activeVolunteers,
				pausedVolunteers,
				recruitedThisYear
			},
			isAdmin: true,
			filters: {
				district: districtFilter || null,
				role: roleFilter || null
			}
		};
	} catch (error) {
		console.error('Erreur lors du chargement des bénévoles:', error);
		throw error;
	}
};

export const actions: Actions = {
	createVolunteer: async ({ request, locals }) => {
		try {
			const result = await createVolunteer({ request, locals });
			if (!result.success) {
				return fail(400, result);
			}
			return result;
		} catch (error) {
			console.error('Erreur création bénévole:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	// « Créer son profil FA » (en-tête d'une bénévole) : la même création que la page FA
	createHost: async ({ request, locals }) => {
		try {
			const result = await createHost({ request, locals });
			if (!result.success) {
				return fail(400, result);
			}
			return result;
		} catch (error) {
			console.error("Erreur création famille d'accueil:", error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	updateVolunteer: async ({ request, locals }) => {
		try {
			const result = await updateVolunteer({ formData: await request.formData(), locals });
			if (!result.success) {
				return fail(400, result);
			}
			return result;
		} catch (error) {
			console.error('Erreur mise à jour bénévole:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	deleteProfile: async ({ request, locals }) => {
		try {
			if (!hasAdminRole(locals.user)) {
				return fail(403, { success: false, error: 'Non autorisé' });
			}

			const data = await request.formData();
			const profileId = data.get('profileId') as string;

			if (!profileId) {
				return fail(400, {
					success: false,
					error: 'ID manquant'
				});
			}

			return await deleteProfile(profileId);
		} catch (error) {
			console.error('Erreur suppression profil:', error);
			return fail(500, { success: false, error: 'Une erreur est survenue. Réessayez.' });
		}
	},

	// Même action que la page Blacklist (admin uniquement, compte retrouvé par l'email)
	addToBlacklist: addToBlacklistAction,
	// Encart « Inscriptions en attente »
	resendInvitation: resendInvitationAction,
	cancelInvitation: cancelInvitationAction
};
