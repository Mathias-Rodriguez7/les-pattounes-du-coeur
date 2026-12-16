import { describe, expect, it } from 'vitest';
import { draftValues, mergeDraft } from './draft.ts';

describe('draftValues', () => {
	it('ne garde jamais l’anti-spam', () => {
		expect(draftValues({ firstName: 'Léa', website: 'x', fillMs: 1200 })).toEqual({
			firstName: 'Léa'
		});
	});
});

describe('mergeDraft', () => {
	it('remet les champs connus, ignore les autres', () => {
		const current = { firstName: '', phone: '', fillMs: 0 };
		expect(mergeDraft(current, { firstName: 'Léa', inconnu: 'x', fillMs: 1 })).toEqual({
			firstName: 'Léa',
			phone: '',
			fillMs: 0
		});
	});
});
