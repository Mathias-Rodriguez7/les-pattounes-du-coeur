import { describe, expect, it } from 'vitest';
import { countsText, LAST_ADMIN_MESSAGE, planDeparture, type DepartureSource } from './plan';

const empty: DepartureSource = { isAdmin: false, adminCount: 2, cats: [], sos: [], forms: [] };

describe('Départ d’une bénévole', () => {
	it('la dernière admin ne peut pas partir', () => {
		expect(planDeparture({ ...empty, isAdmin: true, adminCount: 1 })).toEqual({
			ok: false,
			blocked: LAST_ADMIN_MESSAGE
		});
		expect(planDeparture({ ...empty, isAdmin: true, adminCount: 2 }).blocked).toBeNull();
	});

	it('les chats : sans bénévole, ou toujours suivis ; l’adoption à l’essai seule passe en tête', () => {
		const plan = planDeparture({
			...empty,
			cats: [
				{ id: 'a', label: 'Mistigri', otherVolunteers: [], inTrial: false },
				{ id: 'b', label: 'Caramel', otherVolunteers: ['Anne P.', 'Léa G.'], inTrial: false },
				{ id: 'c', label: 'Pixel', otherVolunteers: [], inTrial: true }
			]
		});
		if (!plan.ok) throw new Error('bloqué');
		expect(plan.items.map((item) => `${item.label} : ${item.note}`)).toEqual([
			"Pixel : adoption à l'essai, sans bénévole",
			'Mistigri : sans bénévole',
			'Caramel : toujours suivi par Anne P. et Léa G.'
		]);
		expect(plan.items[0].priority).toBe(true);
	});

	it('les SOS : la première renfort reprend, sinon retour dans le pool', () => {
		const plan = planDeparture({
			...empty,
			sos: [
				{ id: 's1', label: 'Rue de la Loge', helpers: [{ id: 'lea', name: 'Léa G.' }] },
				{ id: 's2', label: 'Pérols', helpers: [] }
			]
		});
		if (!plan.ok) throw new Error('bloqué');
		expect(plan.sosTakers).toEqual({ s1: 'lea' });
		expect(plan.items.map((item) => item.note)).toEqual([
			'repris par Léa G. (elle était en renfort)',
			'de retour dans le pool « À prendre »'
		]);
	});

	it('les demandes : une autre personne reprend, sinon à assigner', () => {
		const plan = planDeparture({
			...empty,
			forms: [
				{ id: 'f1', label: 'Candidature FA · Marie D.', others: [] },
				{
					id: 'f2',
					label: 'Candidature bénévole · Paul R.',
					others: [{ id: 'x', name: 'Anne P.' }]
				}
			]
		});
		if (!plan.ok) throw new Error('bloqué');
		expect(plan.formTakers).toEqual({ f2: 'x' });
		expect(plan.items.map((item) => item.note)).toEqual([
			'à assigner',
			'toujours suivie par Anne P.'
		]);
		expect(plan.counts).toEqual({ cats: 0, sos: 0, forms: 2 });
	});

	it('le résumé', () => {
		expect(countsText({ cats: 3, sos: 1, forms: 2 })).toBe('3 chats, 1 SOS et 2 demandes');
		expect(countsText({ cats: 1, sos: 0, forms: 0 })).toBe('1 chat');
		expect(countsText({ cats: 0, sos: 0, forms: 0 })).toBe('rien');
	});
});
