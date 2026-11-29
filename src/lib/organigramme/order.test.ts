import { describe, expect, it } from 'vitest';
import { groupBands, moveBand } from './order.ts';

const steps = [
	{ id: '1', poleId: 'sos' },
	{ id: '2', poleId: 'sos' },
	{ id: '3', poleId: 'fa' },
	{ id: '4', poleId: 'com' },
	{ id: '5', poleId: 'sos' }
];
const ids = (list: { id: string }[]) => list.map((s) => s.id);

describe('blocs du parcours', () => {
	it('regroupe les étapes voisines du même pôle', () => {
		expect(groupBands(steps).map(ids)).toEqual([['1', '2'], ['3'], ['4'], ['5']]);
	});

	it('déplace un bloc entier', () => {
		expect(ids(moveBand(steps, '3', 'up'))).toEqual(['3', '1', '2', '4', '5']);
		expect(ids(moveBand(steps, '2', 'down'))).toEqual(['3', '1', '2', '4', '5']);
	});

	it('ne bouge pas au bord', () => {
		expect(ids(moveBand(steps, '1', 'up'))).toEqual(['1', '2', '3', '4', '5']);
		expect(ids(moveBand(steps, '5', 'down'))).toEqual(['1', '2', '3', '4', '5']);
	});
});
