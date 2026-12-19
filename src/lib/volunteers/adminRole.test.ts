import { describe, expect, it } from 'vitest';
import { canChangeRoles, canManageAccount, isAdminLevel } from './adminRole.ts';

describe('admin et co-admin (signalement n°6)', () => {
	it('admin et co-admin ont les pouvoirs d’administration', () => {
		expect(isAdminLevel('ADMIN')).toBe(true);
		expect(isAdminLevel('CO_ADMIN')).toBe(true);
		expect(isAdminLevel('MANAGER')).toBe(false);
		expect(isAdminLevel(null)).toBe(false);
	});

	it('seule l’admin change les rôles et le bureau', () => {
		expect(canChangeRoles('ADMIN')).toBe(true);
		expect(canChangeRoles('CO_ADMIN')).toBe(false);
	});

	it('la co-admin gère les comptes, sauf ceux des admins et co-admins', () => {
		expect(canManageAccount('CO_ADMIN', 'MANAGER')).toBe(true);
		expect(canManageAccount('CO_ADMIN', 'ADMIN')).toBe(false);
		expect(canManageAccount('CO_ADMIN', 'CO_ADMIN')).toBe(false);
		expect(canManageAccount('ADMIN', 'CO_ADMIN')).toBe(true);
		expect(canManageAccount('MANAGER', 'COMMUNICATION')).toBe(false);
	});
});
