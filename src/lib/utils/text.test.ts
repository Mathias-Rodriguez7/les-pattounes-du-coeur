import { describe, expect, it } from 'vitest';
import { foldText } from './text';

describe('foldText', () => {
	it('ignore les accents, la casse et les espaces autour', () => {
		expect(foldText('  Câline ')).toBe('caline');
		expect(foldText('ÉLÉONORE')).toBe('eleonore');
		expect(foldText(null)).toBe('');
	});
});
