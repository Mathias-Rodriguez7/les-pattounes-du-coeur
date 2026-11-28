import { describe, expect, it } from 'vitest';
import { removesLastAdmin } from './lastAdmin.ts';

const admin = { role: 'ADMIN' as const, actif: 'ACTIVE' as const };

describe('la dernière admin', () => {
	it('ne peut pas perdre son rôle ni passer en STOP', () => {
		expect(removesLastAdmin(admin, { role: 'MANAGER' }, 1)).toBe(true);
		expect(removesLastAdmin(admin, { actif: 'STOP' }, 1)).toBe(true);
	});

	it('peut se mettre en pause ou changer autre chose', () => {
		expect(removesLastAdmin(admin, { actif: 'BREAK' }, 1)).toBe(false);
		expect(removesLastAdmin(admin, {}, 1)).toBe(false);
		expect(removesLastAdmin(admin, { role: 'ADMIN', actif: 'ACTIVE' }, 1)).toBe(false);
	});

	it('peut changer s’il reste une autre admin active', () => {
		expect(removesLastAdmin(admin, { role: 'MANAGER' }, 2)).toBe(false);
	});

	it('ne concerne pas une bénévole qui n’est pas admin active', () => {
		expect(removesLastAdmin({ role: 'MANAGER', actif: 'ACTIVE' }, { actif: 'STOP' }, 1)).toBe(
			false
		);
		expect(removesLastAdmin({ role: 'ADMIN', actif: 'STOP' }, { role: 'MANAGER' }, 1)).toBe(false);
	});
});
