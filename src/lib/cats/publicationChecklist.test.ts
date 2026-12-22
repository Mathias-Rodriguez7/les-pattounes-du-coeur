import { describe, expect, it } from 'vitest';
import { missingForPublication, publicationChecklist } from './publicationChecklist.ts';

const NOW = new Date('2026-12-22T12:00:00Z');
const daysAgo = (days: number) => new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);
const ready = {
	birthDate: daysAgo(150),
	isIdentify: true,
	isDeworming: true,
	description: 'Très câlin',
	media: [{ file: { type: 'IMAGE' } }],
	documents: [{ kind: 'VET_CERTIFICATE' }]
};

describe('avant de proposer un chat à l’adoption', () => {
	it('tout est là : rien ne manque', () => {
		expect(missingForPublication(ready, NOW)).toEqual([]);
		expect(publicationChecklist(ready, NOW)).toHaveLength(6);
	});

	it('moins de 2 mois, ou date inconnue : refusé', () => {
		expect(
			missingForPublication({ ...ready, birthDate: daysAgo(40) }, NOW).map((i) => i.key)
		).toEqual(['age']);
		const unknown = missingForPublication({ ...ready, birthDate: null }, NOW);
		expect(unknown[0]).toMatchObject({ key: 'age', missing: 'Date de naissance à renseigner' });
	});

	it('identification, vermifuge, description vide (espaces), photo, certificat', () => {
		const missing = missingForPublication(
			{
				...ready,
				isIdentify: false,
				isDeworming: null,
				description: '   ',
				media: [{ file: { type: 'VIDEO' } }],
				documents: [{ kind: 'OTHER' }]
			},
			NOW
		).map((item) => item.key);
		expect(missing).toEqual(['identified', 'dewormed', 'description', 'photo', 'vetCertificate']);
	});
});
