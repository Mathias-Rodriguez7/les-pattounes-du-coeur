import { describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/prisma.ts', () => ({ default: {} }));
const { needsRenewal, SESSION_DURATION_MS } = await import('./sessions.ts');

const day = 24 * 60 * 60 * 1000;

describe('needsRenewal', () => {
	it('session toute neuve : pas besoin', () => {
		const now = Date.now();
		expect(needsRenewal(new Date(now + SESSION_DURATION_MS), now)).toBe(false);
	});

	it('prolongée il y a plus d’un jour : oui', () => {
		const now = Date.now();
		expect(needsRenewal(new Date(now + SESSION_DURATION_MS - day - 1000), now)).toBe(true);
	});
});
