import { describe, expect, it } from 'vitest';
import { bureauSchema, dutySchema, poleSchema } from './organigramme.ts';

const A = '0b8e7c1e-4f3a-4c2b-9d1e-2a3b4c5d6e7f';
const B = '1c9f8d2f-5a4b-4d3c-8e2f-3b4c5d6e7f80';

describe('schémas de l’organigramme', () => {
	it('le bureau refuse deux fonctions pour la même personne', () => {
		expect(bureauSchema.safeParse({ PRESIDENT: A, TREASURER: A }).success).toBe(false);
		const ok = bureauSchema.safeParse({ PRESIDENT: A, TREASURER: B, SECRETARY: '' });
		expect(ok.success && ok.data.SECRETARY).toBeNull();
	});

	it('un pôle lit ses membres en JSON', () => {
		const parsed = poleSchema.parse({
			name: ' Pôle SOS ',
			color: 'amber',
			icon: '',
			members: JSON.stringify([{ volunteerId: A, isLead: true, fonction: null }])
		});
		expect(parsed.name).toBe('Pôle SOS');
		expect(parsed.icon).toBeNull();
		expect(parsed.members).toHaveLength(1);
		expect(poleSchema.safeParse({ name: 'X', color: 'rouge', members: '[]' }).success).toBe(false);
	});

	it('une carte découpe ses lignes et vérifie le lien', () => {
		const parsed = dutySchema.parse({
			section: 'STEP',
			title: 'Validé',
			items: 'Valider\n\n  Classer sans suite  \n',
			people: JSON.stringify([A]),
			link: '/dashboard/sos'
		});
		expect(parsed.items).toEqual(['Valider', 'Classer sans suite']);
		expect(parsed.people).toEqual([A]);
		expect(
			dutySchema.safeParse({ section: 'STEP', title: 'X', link: 'sos', people: '[]' }).success
		).toBe(false);
	});
});
