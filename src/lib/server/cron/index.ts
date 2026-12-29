// src/lib/server/cron/index.ts
import cron from 'node-cron';
import { endFinishedBreaks, startScheduledBreaks } from './updateHostVolunteerStatus';
import { endFinishedRelays } from '#lib/server/placements/mutations.ts';
import { generateCatsNews } from '#lib/server/news/catsNews.ts';
import { applyRetention, describeReport } from '#lib/server/retention/run.ts';
import { RETENTION_APPLY } from '$app/env/private';
import { geocodeMapAddresses } from '#lib/server/geo/mapAddresses.ts';

const TIMEZONE = 'Europe/Paris';

/** Lance une tâche en attrapant ses erreurs : une tâche qui plante ne doit pas arrêter les autres */
async function run(name: string, task: () => Promise<unknown>) {
	try {
		await task();
		console.log(`⏰ [cron] ${name} : terminé`);
	} catch (error) {
		console.error(`⏰ [cron] ${name} : erreur`, error);
	}
}

/** D'abord terminer, puis commencer : une pause qui se termine ne doit pas être relancée */
async function updateBreaks() {
	await endFinishedBreaks();
	await startScheduledBreaks();
	// Les relais dont la date de fin est passée se terminent tout seuls ; la FA classique reste
	// en pause, et la tâche C8 rappelle de faire « Reprendre »
	const relays = await endFinishedRelays();
	if (relays > 0) console.log(`⏰ [cron] ${relays} relais terminé(s)`);
}

/** Localise les adresses de la carte jamais cherchées, et dit combien */
async function locateAddresses() {
	const { asked, found } = await geocodeMapAddresses();
	if (asked > 0) console.log(`🗺️ [carte] ${asked} adresse(s) cherchée(s), ${found} trouvée(s)`);
}

export function startCrons() {
	// En dev, Vite peut recharger hooks.server.ts plusieurs fois : sans ce verrou,
	// chaque rechargement ajouterait une planification de plus (et des news en double)
	if (globalThis.__cronsStarted) return;
	globalThis.__cronsStarted = true;

	// Tous les jours à 3 h : fin des pauses (FA et bénévoles), puis début des pauses prévues,
	// puis fin des relais
	cron.schedule('0 3 * * *', () => run('Pauses', updateBreaks), { timezone: TIMEZONE });

	// Le dimanche à 8 h : News chats de la semaine (aucune si aucun candidat)
	cron.schedule(
		'0 8 * * 0',
		() =>
			run('News chats', async () => {
				const news = await generateCatsNews();
				console.log(
					news ? `📰 ${news.title} (${news._count.cats} chats)` : '📰 Aucun chat à annoncer'
				);
			}),
		{ timezone: TIMEZONE }
	);

	// Tous les jours à 4 h : conservation des données (RGPD). Simulation tant que
	// RETENTION_APPLY n'est pas « true » : relire ses lignes « [conservation] » avant de l'activer
	cron.schedule(
		'0 4 * * *',
		() =>
			run('Conservation des données', async () => {
				const report = await applyRetention({ apply: RETENTION_APPLY });
				console.log(`🗂️ [conservation] ${describeReport(report)}`);
			}),
		{ timezone: TIMEZONE }
	);

	// Tous les jours à 2 h 30 : localiser les adresses nouvelles ou modifiées pour la page Carte
	// (la page n'en cherche que quelques-unes à chaque chargement)
	cron.schedule('30 2 * * *', () => run('Localisation des adresses', locateAddresses), {
		timezone: TIMEZONE
	});

	// Au démarrage : rattraper les pauses finies ou commencées pendant que le serveur était arrêté
	void run('Pauses (démarrage)', updateBreaks);
	// … et localiser les adresses arrivées entre-temps (un import, par exemple)
	void run('Localisation des adresses (démarrage)', locateAddresses);
}
