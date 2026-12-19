import { describe, expect, it } from 'vitest';
import { mayManageAdmins, touchesAdminRole } from './adminRole.ts';

describe('qui gère les admins (signalement n°6)', () => {
	it('un membre du bureau, admin, peut', () => {
		expect(mayManageAdmins({ id: 'pres', isAdmin: true }, ['pres', 'trez'])).toBe(true);
	});

	it('une admin hors du bureau ne peut pas', () => {
		expect(mayManageAdmins({ id: 'lea', isAdmin: true }, ['pres'])).toBe(false);
	});

	it('bureau vide : toutes les admins peuvent (l’outil ne se bloque jamais)', () => {
		expect(mayManageAdmins({ id: 'lea', isAdmin: true }, [])).toBe(true);
	});

	it('jamais une non-admin, même au bureau', () => {
		expect(mayManageAdmins({ id: 'pres', isAdmin: false }, ['pres'])).toBe(false);
	});

	it('seuls les changements vers ou depuis admin comptent', () => {
		expect(touchesAdminRole('MANAGER', 'ADMIN')).toBe(true);
		expect(touchesAdminRole('ADMIN', 'MANAGER')).toBe(true);
		expect(touchesAdminRole('MANAGER', 'COMMUNICATION')).toBe(false);
		expect(touchesAdminRole('ADMIN', 'ADMIN')).toBe(false);
		expect(touchesAdminRole('ADMIN', undefined)).toBe(false);
	});
});
