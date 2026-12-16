import { beforeEach, describe, expect, it } from 'vitest';
import { clearAll, hit, reset, waitLabel } from './rateLimit.ts';

const limit = { max: 3, windowMs: 60_000 };

describe('hit', () => {
	beforeEach(clearAll);

	it('laisse passer jusqu’à la limite, puis bloque', () => {
		const now = 1_000_000;
		expect(hit('k', limit, now).ok).toBe(true);
		expect(hit('k', limit, now).ok).toBe(true);
		expect(hit('k', limit, now).ok).toBe(true);
		const blocked = hit('k', limit, now + 10_000);
		expect(blocked).toEqual({ ok: false, retryAfterSec: 50 });
	});

	it('repart à zéro après la fenêtre', () => {
		const now = 1_000_000;
		for (let i = 0; i < 4; i++) hit('k', limit, now);
		expect(hit('k', limit, now + 60_000).ok).toBe(true);
	});

	it('chaque clé a son compteur, et reset efface', () => {
		for (let i = 0; i < 4; i++) hit('a', limit);
		expect(hit('b', limit).ok).toBe(true);
		reset('a');
		expect(hit('a', limit).ok).toBe(true);
	});
});

describe('waitLabel', () => {
	it('minutes, puis heures', () => {
		expect(waitLabel(50)).toBe('1 min');
		expect(waitLabel(14 * 60 + 1)).toBe('15 min');
		expect(waitLabel(3600)).toBe('1 h');
	});
});
