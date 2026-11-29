import { describe, expect, it } from 'vitest';
import { isFakeAddress, normalizeEmail, redirectNotice, routeRecipient } from './recipients.ts';

describe('isFakeAddress', () => {
	it('reconnaît les adresses du seed et des exemples', () => {
		expect(isFakeAddress('helene.martin3@test.com')).toBe(true);
		expect(isFakeAddress('nouvelle.fa@example.com')).toBe(true);
		expect(isFakeAddress('demandes.frauduleuses@exemple.fr')).toBe(true);
		expect(isFakeAddress('quelqu.un@asso.test')).toBe(true);
		expect(isFakeAddress('Admin@TEST.com')).toBe(true);
	});

	it('laisse passer les vraies adresses', () => {
		expect(isFakeAddress('lespattounesducoeur@gmail.com')).toBe(false);
		expect(isFakeAddress('marie@orange.fr')).toBe(false);
		// « test » dans le nom, pas dans le domaine
		expect(isFakeAddress('test@gmail.com')).toBe(false);
	});
});

describe('normalizeEmail', () => {
	it('enlève les espaces et les majuscules', () => {
		expect(normalizeEmail('  Jean@Exemple.FR ')).toBe('jean@exemple.fr');
	});
});

describe('routeRecipient', () => {
	it('sans redirection configurée, tout part (production)', () => {
		expect(routeRecipient({ to: 'x@test.com', redirectTo: '', allowed: false })).toEqual({
			kind: 'send',
			to: 'x@test.com'
		});
	});

	it('un destinataire autorisé avec une vraie adresse reçoit le mail', () => {
		expect(
			routeRecipient({ to: 'marie@orange.fr', redirectTo: 'boite@gmail.com', allowed: true })
		).toEqual({ kind: 'send', to: 'marie@orange.fr' });
	});

	it('un inconnu est redirigé vers la boîte de test', () => {
		expect(
			routeRecipient({ to: 'inconnu@orange.fr', redirectTo: 'boite@gmail.com', allowed: false })
		).toEqual({ kind: 'redirect', to: 'boite@gmail.com', original: 'inconnu@orange.fr' });
	});

	it('une fausse adresse est redirigée, même si c’est un compte', () => {
		expect(
			routeRecipient({ to: 'admin@test.com', redirectTo: 'boite@gmail.com', allowed: true })
		).toEqual({ kind: 'redirect', to: 'boite@gmail.com', original: 'admin@test.com' });
	});
});

describe('redirectNotice', () => {
	it('indique le vrai destinataire dans le sujet et le corps', () => {
		const notice = redirectNotice('marie@orange.fr');
		expect(notice.subject).toBe('[Test → marie@orange.fr] ');
		expect(notice.text).toContain('marie@orange.fr');
		expect(notice.html).toContain('marie@orange.fr');
	});
});
