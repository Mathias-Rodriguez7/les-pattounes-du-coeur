import { describe, expect, it } from 'vitest';
import { phoneField } from './fields';

describe('phoneField', () => {
	const phone = phoneField();

	it('accepte les séparateurs qu’on tape naturellement, et les retire', () => {
		expect(phone.parse('06 12 34 56 78')).toBe('0612345678');
		expect(phone.parse('06.12.34.56.78')).toBe('0612345678');
		expect(phone.parse(' 06-12-34-56-78 ')).toBe('0612345678');
		expect(phone.parse('+33 6 12 34 56 78')).toBe('+33612345678');
		expect(phone.parse('0612345678')).toBe('0612345678');
	});

	it('refuse un numéro incomplet ou étranger', () => {
		expect(phone.safeParse('06 12 34 56').success).toBe(false);
		expect(phone.safeParse('00 12 34 56 78').success).toBe(false);
		expect(phone.safeParse('+44 20 7946 0958').success).toBe(false);
		expect(phone.safeParse('').success).toBe(false);
	});

	it('facultatif : vide ou absent reste possible', () => {
		const optional = phoneField().optional().nullable();
		expect(optional.parse(undefined)).toBeUndefined();
		expect(optional.parse(null)).toBeNull();
	});
});
