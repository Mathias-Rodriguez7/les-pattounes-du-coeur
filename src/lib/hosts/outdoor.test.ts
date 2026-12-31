import { describe, expect, it } from 'vitest';
import { isOutdoor, outdoorFits, outdoorFromDescription } from './outdoor';

describe('outdoorFits', () => {
	it('un besoin non renseigné ne dit jamais non', () => {
		expect(outdoorFits('NONE', null)).toBe(true);
		expect(outdoorFits('NONE', undefined)).toBe(true);
	});

	it('un extérieur plus grand convient, pas un plus petit', () => {
		expect(outdoorFits('GARDEN', 'TERRACE')).toBe(true);
		expect(outdoorFits('TERRACE', 'TERRACE')).toBe(true);
		expect(outdoorFits('TERRACE', 'GARDEN')).toBe(false);
		expect(outdoorFits('NONE', 'TERRACE')).toBe(false);
		expect(outdoorFits('NONE', 'NONE')).toBe(true);
	});
});

describe('outdoorFromDescription', () => {
	it('pas d’extérieur : aucun, même avec une description', () => {
		expect(outdoorFromDescription(false, 'Grand jardin')).toBe('NONE');
	});

	it('« jardin » dans la description : un jardin', () => {
		expect(outdoorFromDescription(true, 'Petit JARDIN clos')).toBe('GARDEN');
	});

	it('sinon : balcon ou terrasse, le plus petit extérieur', () => {
		expect(outdoorFromDescription(true, 'Balcon sécurisé')).toBe('TERRACE');
		expect(outdoorFromDescription(true, null)).toBe('TERRACE');
	});
});

describe('isOutdoor', () => {
	it('reconnaît les trois valeurs, et rien d’autre', () => {
		expect(isOutdoor('GARDEN')).toBe(true);
		expect(isOutdoor('garden')).toBe(false);
		expect(isOutdoor(true)).toBe(false);
	});
});
