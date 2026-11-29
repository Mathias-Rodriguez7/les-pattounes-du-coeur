import { describe, expect, it } from 'vitest';
import { buildOrganigramme, stepBands, type OrgVolunteerRow, type OrgDutyRow } from './build.ts';

const vol = (id: string, first: string, extra: Partial<OrgVolunteerRow> = {}): OrgVolunteerRow => ({
	id,
	role: 'MANAGER',
	bureauRole: null,
	profil: { firstName: first, lastName: 'Test', phone: '0600000000', email: `${id}@test.fr` },
	poles: [],
	...extra
});

const poles = [
	{ id: 'fa', name: "Familles d'accueil", color: 'coral', order: 1, icon: 'home' },
	{ id: 'sos', name: 'Pôle SOS', color: 'amber', order: 0, icon: null }
];

describe('buildOrganigramme', () => {
	const volunteers = [
		vol('leonie', 'Léonie', {
			role: 'ADMIN',
			bureauRole: 'PRESIDENT',
			poles: [{ poleId: 'fa', isLead: true, fonction: null }]
		}),
		vol('mathilde', 'Mathilde', {
			role: 'ADMIN',
			bureauRole: 'VICE_PRESIDENT',
			poles: [
				{ poleId: 'sos', isLead: true, fonction: null },
				{ poleId: 'fa', isLead: false, fonction: 'Gestionnaires FA' }
			]
		}),
		vol('aurelie', 'Aurélie', {
			poles: [{ poleId: 'sos', isLead: false, fonction: 'Gestion et trappage' }]
		}),
		vol('flora', 'Flora', { poles: [{ poleId: 'sos', isLead: false, fonction: 'Trappage' }] }),
		vol('chloe', 'Chloé', {
			poles: [{ poleId: 'sos', isLead: false, fonction: 'Gestion et trappage' }]
		}),
		vol('jade', 'Jade', { poles: [{ poleId: 'sos', isLead: false, fonction: null }] })
	];
	const duties: OrgDutyRow[] = [
		{
			id: 'd2',
			section: 'STEP',
			order: 1,
			title: 'Validé',
			detail: null,
			note: null,
			link: null,
			icon: null,
			actor: null,
			items: [],
			targetStepId: null,
			poleId: 'sos',
			people: []
		},
		{
			id: 'd1',
			section: 'STEP',
			order: 0,
			title: 'SOS reçu',
			detail: null,
			note: null,
			link: null,
			icon: null,
			actor: null,
			items: [],
			targetStepId: null,
			poleId: null,
			people: [{ volunteerId: 'mathilde' }, { volunteerId: 'partie' }]
		}
	];
	duties.push({
		id: 'e1',
		section: 'ENTRY',
		order: 0,
		title: 'Chat blessé',
		detail: null,
		note: null,
		link: null,
		icon: 'cat',
		actor: null,
		items: [],
		targetStepId: 'd2',
		poleId: 'sos',
		people: []
	});
	const org = buildOrganigramme(volunteers, poles, duties);

	it('range le bureau dans l’ordre des fonctions', () => {
		expect(org.bureau.map((p) => [p.firstName, p.bureauLabel])).toEqual([
			['Léonie', 'Présidente'],
			['Mathilde', 'Vice-présidente']
		]);
	});

	it('les décisionnaires sont les admins', () => {
		expect(org.deciders.map((p) => p.firstName)).toEqual(['Léonie', 'Mathilde']);
	});

	it('trie les pôles et regroupe les membres par fonction, le plus gros groupe d’abord', () => {
		const [sos, fa] = org.poles;
		expect(sos.name).toBe('Pôle SOS');
		expect(sos.lead?.firstName).toBe('Mathilde');
		expect(sos.count).toBe(5);
		expect(sos.groups.map((g) => [g.fonction, g.people.map((p) => p.firstName)])).toEqual([
			['Gestion et trappage', ['Aurélie', 'Chloé']],
			['Membres', ['Jade']],
			['Trappage', ['Flora']]
		]);
		expect(fa.lead?.firstName).toBe('Léonie');
	});

	it('donne toutes les casquettes d’une personne', () => {
		const mathilde = org.bureau[1];
		expect(mathilde.titles).toEqual([
			'Vice-présidente',
			'Responsable · Pôle SOS',
			"Gestionnaires FA · Familles d'accueil",
			'Décisionnaire'
		]);
		expect(mathilde.color).toBe('amber');
		expect(mathilde.initials).toBe('MT');
	});

	it('range les missions et ignore les personnes absentes', () => {
		expect(org.duties.STEP.map((d) => d.title)).toEqual(['SOS reçu', 'Validé']);
		expect(org.duties.STEP[0].people.map((p) => p.firstName)).toEqual(['Mathilde']);
		expect(org.duties.STEP[1].pole?.name).toBe('Pôle SOS');
	});

	it('relie une demande à son étape', () => {
		expect(org.duties.ENTRY[0].targetStepNumber).toBe(2);
	});

	it('regroupe les étapes voisines du même pôle en bandes', () => {
		const bands = stepBands(org.duties.STEP);
		expect(bands.map((b) => [b.pole?.id ?? null, b.steps.map((s) => s.number)])).toEqual([
			[null, [1]],
			['sos', [2]]
		]);
	});
});
