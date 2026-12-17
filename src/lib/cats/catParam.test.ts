import { describe, expect, it } from 'vitest';
import { catParam, catPath, catRequestPath, isCatParam, isUuid } from './catParam.ts';

const cat = { id: '7e3f636c-f2e5-4729-ae70-8e5895b805e1', catNumber: 'C2511004' };

describe('catParam', () => {
	it('le numéro du chat, sinon son identifiant', () => {
		expect(catParam(cat)).toBe('C2511004');
		expect(catParam({ ...cat, catNumber: null })).toBe(cat.id);
	});
});

describe('isCatParam', () => {
	it('reconnaît le numéro, même en minuscules', () => {
		expect(isCatParam(cat, 'C2511004')).toBe(true);
		expect(isCatParam(cat, 'c2511004')).toBe(true);
	});

	it('reconnaît un ancien lien avec l’identifiant', () => {
		expect(isCatParam(cat, cat.id)).toBe(true);
	});

	it('un autre chat, ou rien', () => {
		expect(isCatParam(cat, 'C2511005')).toBe(false);
		expect(isCatParam(cat, null)).toBe(false);
	});
});

describe('catPath / catRequestPath', () => {
	it('la page et le formulaire du chat, avec son numéro', () => {
		expect(catPath(cat)).toBe('/adoptions/chat/C2511004');
		expect(catRequestPath(cat)).toBe('/adoptions/chat/C2511004/demande');
	});

	it('l’identifiant pour un chat sans numéro', () => {
		expect(catPath({ ...cat, catNumber: null })).toBe(`/adoptions/chat/${cat.id}`);
	});
});

describe('isUuid', () => {
	it('distingue un identifiant d’un numéro de chat', () => {
		expect(isUuid(cat.id)).toBe(true);
		expect(isUuid('C2511004')).toBe(false);
		expect(isUuid('n-importe-quoi')).toBe(false);
	});
});
