import { describe, expect, it, vi } from 'vitest';
import { isSpam, MIN_FILL_MS, withoutSpamFields } from './spam';

describe('isSpam', () => {
	vi.spyOn(console, 'warn').mockImplementation(() => {});

	it('laisse passer un humain, avec ou sans JavaScript', () => {
		expect(isSpam({ website: '', fillMs: 45_000 }, 'sos')).toBe(false);
		expect(isSpam({}, 'sos')).toBe(false);
	});

	it('écarte le pot de miel rempli', () => {
		expect(isSpam({ website: 'https://spam.example' }, 'sos')).toBe(true);
	});

	it('écarte un envoi trop rapide', () => {
		expect(isSpam({ fillMs: 400 }, 'sos')).toBe(true);
		expect(isSpam({ fillMs: MIN_FILL_MS }, 'sos')).toBe(false);
	});
});

describe('withoutSpamFields', () => {
	it('retire les champs anti-spam avant l’enregistrement', () => {
		expect(withoutSpamFields({ email: 'a@b.fr', website: '', fillMs: 9000 })).toEqual({
			email: 'a@b.fr'
		});
	});
});
