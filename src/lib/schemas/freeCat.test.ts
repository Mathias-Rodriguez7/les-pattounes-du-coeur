import { describe, expect, it } from 'vitest';
import { convertFreeCatSchema, createFreeCatSchema } from './freeCat.ts';

// Un chat libre valide : la commune paye, le vétérinaire est dans la liste
const valid = {
	sex: 'FEMALE',
	identificationKind: '',
	identificationNumber: '',
	freeNumber: 'L2601001',
	payer: 'MONTPELLIER',
	payerOther: '',
	sterilizedAt: '2026-11-12',
	veterinarianId: '6f1c2b8e-3d4a-4c5b-9e6f-7a8b9c0d1e2f',
	veterinary: '',
	address: 'Parc de la Guirlande',
	city: 'Montpellier',
	postalCode: '',
	district: '',
	latitude: '',
	longitude: '',
	feederName: 'Mme Garcia',
	feederContact: '06 12 34 56 78',
	notes: ''
};

const issuePaths = (data: Record<string, unknown>) => {
	const result = createFreeCatSchema.safeParse(data);
	return result.success ? [] : result.error.issues.map((issue) => issue.path.join('.'));
};

describe('createFreeCatSchema', () => {
	it('accepte un chat libre complet, sans identification', () => {
		const result = createFreeCatSchema.safeParse(valid);
		expect(result.success).toBe(true);
		expect(result.data?.freeNumber).toBe('L2601001');
		expect(result.data?.identificationKind).toBeNull();
	});

	it('exige le numéro de chat libre, au format L + AA + MM + NNN', () => {
		expect(issuePaths({ ...valid, freeNumber: '' })).toContain('freeNumber');
		expect(issuePaths({ ...valid, freeNumber: 'C2601001' })).toContain('freeNumber');
		expect(issuePaths({ ...valid, freeNumber: 'L2613001' })).toContain('freeNumber');
		expect(issuePaths({ ...valid, payer: 'ASSO' })).toEqual([]);
	});

	it('exige le nom du payeur pour « Autre »', () => {
		expect(issuePaths({ ...valid, payer: 'OTHER' })).toContain('payerOther');
	});

	it('exige un vétérinaire : de la liste, ou saisi à la main', () => {
		expect(issuePaths({ ...valid, veterinarianId: '' })).toContain('veterinarianId');
		expect(issuePaths({ ...valid, veterinarianId: '', veterinary: 'Clinique X' })).toEqual([]);
	});

	it('exige le numéro quand une identification est choisie', () => {
		expect(issuePaths({ ...valid, identificationKind: 'TATTOO' })).toContain(
			'identificationNumber'
		);
	});

	it('exige le lieu et la ville du relâchage, et le nourrisseur', () => {
		const paths = issuePaths({
			...valid,
			address: '',
			city: ' ',
			feederName: '',
			feederContact: ''
		});
		expect(paths).toEqual(
			expect.arrayContaining(['address', 'city', 'feederName', 'feederContact'])
		);
	});

	it('accepte un point GPS sans adresse (signalement n°7 : un relâchage sur un parking)', () => {
		const gpsOnly = {
			...valid,
			address: '',
			city: '',
			latitude: '43.6108',
			longitude: '3.8767'
		};
		expect(issuePaths(gpsOnly)).toEqual([]);
		expect(createFreeCatSchema.parse(gpsOnly).address).toBeNull();
		expect(createFreeCatSchema.parse(gpsOnly).city).toBeNull();
	});
});

describe('convertFreeCatSchema', () => {
	it('refuse de rester « Libre »', () => {
		const catId = valid.veterinarianId;
		expect(convertFreeCatSchema.safeParse({ catId, status: 'FREE' }).success).toBe(false);
		expect(convertFreeCatSchema.safeParse({ catId, status: 'SOCIALIZE' }).success).toBe(true);
	});
});
