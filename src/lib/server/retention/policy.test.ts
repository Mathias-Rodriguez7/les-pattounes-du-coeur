import { describe, expect, it } from 'vitest';
import {
	anonymousProfile,
	canAnonymizeProfile,
	followUpEnd,
	isAnonymousEmail,
	isApplicationExpired,
	isExpired,
	yearsBefore,
	type ProfileForRetention
} from './policy.ts';

const now = new Date('2026-12-16T12:00:00Z');
const ago = (years: number, days = 0) => {
	const date = yearsBefore(now, years);
	date.setDate(date.getDate() - days);
	return date;
};

const profile = (over: Partial<ProfileForRetention>): ProfileForRetention => ({
	isVolunteer: false,
	host: null,
	adoptions: [],
	isBlacklisted: false,
	updatedAt: now,
	...over
});

const adoption = (
	over: Partial<{
		status: 'TRIAL' | 'FINAL' | 'CANCELLED';
		endDate: Date | null;
		cat: { status: string; diedAt: Date | null };
	}>
) => ({
	status: 'FINAL' as const,
	endDate: null,
	cat: { status: 'ADOPTED', diedAt: null },
	...over
});

describe('isExpired', () => {
	it('dépassée de N ans, pile ou plus', () => {
		expect(isExpired(ago(2), 2, now)).toBe(true);
		expect(isExpired(ago(2, -1), 2, now)).toBe(false);
	});

	it('pas de date : la durée ne court pas', () => {
		expect(isExpired(null, 2, now)).toBe(false);
	});
});

describe('followUpEnd', () => {
	it('chat toujours chez son adoptant : suivi en cours', () => {
		expect(followUpEnd(adoption({}))).toBeNull();
	});

	it('chat décédé : sa date de décès', () => {
		const diedAt = ago(1);
		expect(followUpEnd(adoption({ cat: { status: 'DEAD', diedAt } }))).toBe(diedAt);
	});

	it('chat revenu : la date du retour', () => {
		const endDate = ago(3);
		expect(followUpEnd(adoption({ status: 'CANCELLED', endDate }))).toBe(endDate);
	});
});

describe('canAnonymizeProfile', () => {
	it('adoptante dont le chat est toujours suivi : gardée, même 30 ans après', () => {
		expect(canAnonymizeProfile(profile({ adoptions: [adoption({})] }), now)).toBe(false);
	});

	it('adoptante : 15 ans après le décès du chat', () => {
		const dead = (years: number) =>
			profile({ adoptions: [adoption({ cat: { status: 'DEAD', diedAt: ago(years) } })] });
		expect(canAnonymizeProfile(dead(14), now)).toBe(false);
		expect(canAnonymizeProfile(dead(15), now)).toBe(true);
	});

	it('deux adoptions : il faut que les deux soient terminées depuis 15 ans', () => {
		const p = profile({
			adoptions: [
				adoption({ status: 'CANCELLED', endDate: ago(20) }),
				adoption({ cat: { status: 'DEAD', diedAt: ago(3) } })
			]
		});
		expect(canAnonymizeProfile(p, now)).toBe(false);
	});

	it('FA : active jamais, arrêtée 5 ans après', () => {
		expect(canAnonymizeProfile(profile({ host: { actif: 'ACTIVE', stoppedAt: null } }), now)).toBe(
			false
		);
		expect(canAnonymizeProfile(profile({ host: { actif: 'STOP', stoppedAt: ago(4) } }), now)).toBe(
			false
		);
		expect(canAnonymizeProfile(profile({ host: { actif: 'STOP', stoppedAt: ago(5) } }), now)).toBe(
			true
		);
	});

	it('FA arrêtée depuis longtemps mais adoptante d’un chat suivi : gardée', () => {
		const p = profile({ host: { actif: 'STOP', stoppedAt: ago(10) }, adoptions: [adoption({})] });
		expect(canAnonymizeProfile(p, now)).toBe(false);
	});

	it('bénévole ou blacklistée : jamais par cette règle', () => {
		expect(canAnonymizeProfile(profile({ isVolunteer: true, updatedAt: ago(30) }), now)).toBe(
			false
		);
		expect(canAnonymizeProfile(profile({ isBlacklisted: true, updatedAt: ago(30) }), now)).toBe(
			false
		);
	});

	it('plus aucun rôle : 5 ans sans modification', () => {
		expect(canAnonymizeProfile(profile({ updatedAt: ago(4) }), now)).toBe(false);
		expect(canAnonymizeProfile(profile({ updatedAt: ago(5) }), now)).toBe(true);
	});
});

describe('isApplicationExpired', () => {
	it('2 ans après la décision', () => {
		expect(isApplicationExpired({ type: 'HOST', decidedAt: ago(2), updatedAt: now }, now)).toBe(
			true
		);
		expect(isApplicationExpired({ type: 'HOST', decidedAt: ago(1), updatedAt: ago(5) }, now)).toBe(
			false
		);
	});

	it('jamais tranchée : 2 ans après la dernière modification', () => {
		expect(
			isApplicationExpired({ type: 'VOLUNTEER', decidedAt: null, updatedAt: ago(2) }, now)
		).toBe(true);
	});

	it('partenariat : 3 ans', () => {
		expect(isApplicationExpired({ type: 'COLAB', decidedAt: ago(2), updatedAt: ago(2) }, now)).toBe(
			false
		);
		expect(isApplicationExpired({ type: 'COLAB', decidedAt: ago(3), updatedAt: ago(3) }, now)).toBe(
			true
		);
	});
});

describe('anonymousProfile', () => {
	it('email et téléphone uniques, reconnaissables', () => {
		const a = anonymousProfile('11111111-2222-3333-4444-555555555555');
		expect(isAnonymousEmail(a.email)).toBe(true);
		expect(a.phone.length).toBeLessThanOrEqual(20);
		expect(a.email.length).toBeLessThanOrEqual(100);
		expect(anonymousProfile('aaaaaaaa-2222-3333-4444-555555555555').phone).not.toBe(a.phone);
	});
});
