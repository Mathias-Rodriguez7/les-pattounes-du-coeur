import { describe, expect, it } from 'vitest';
import {
	isInHome,
	isOpenPlacement,
	matchesPlacementFilter,
	placementHasDates,
	placementHasEndDate
} from './placement.ts';

describe('étapes des placements', () => {
	it('le chat est chez la FA : en place ou en pause', () => {
		expect(isInHome('ACTIVE')).toBe(true);
		expect(isInHome('PAUSED')).toBe(true);
		expect(isInHome('TRANSFER')).toBe(false);
		expect(isInHome('PROPOSED')).toBe(false);
	});

	it('un placement ouvert : pas terminé ni refusé', () => {
		expect(isOpenPlacement('PROPOSED')).toBe(true);
		expect(isOpenPlacement('TRANSFER')).toBe(true);
		expect(isOpenPlacement('ENDED')).toBe(false);
		expect(isOpenPlacement('REFUSED')).toBe(false);
	});

	it('des dates seulement une fois le chat arrivé', () => {
		expect(placementHasDates('ACTIVE')).toBe(true);
		expect(placementHasDates('PROPOSED')).toBe(false);
	});

	it('seul un relais a une date de fin prévue (signalement n°16)', () => {
		expect(placementHasEndDate('SHORT')).toBe(true);
		expect(placementHasEndDate('LONG')).toBe(false);
	});
});

describe('filtre « Placement » de la page Chats', () => {
	const cat = (status: string, ...placements: string[]) => ({
		status,
		placements: placements.map((s) => ({ status: s }))
	});

	it('placés en FA : en place ou en pause', () => {
		expect(matchesPlacementFilter(cat('AVAILABLE', 'ACTIVE'), 'IN_HOME')).toBe(true);
		expect(matchesPlacementFilter(cat('AVAILABLE', 'PAUSED'), 'IN_HOME')).toBe(true);
		expect(matchesPlacementFilter(cat('AVAILABLE', 'TRANSFER'), 'IN_HOME')).toBe(false);
		// Un chat adopté dont un placement est resté ouvert n'est pas « placé »
		expect(matchesPlacementFilter(cat('ADOPTED', 'ACTIVE'), 'IN_HOME')).toBe(false);
	});

	it('en attente de transfert et propositions en attente', () => {
		expect(matchesPlacementFilter(cat('AVAILABLE', 'TRANSFER'), 'TRANSFER')).toBe(true);
		expect(matchesPlacementFilter(cat('AVAILABLE', 'PROPOSED', 'REFUSED'), 'PROPOSED')).toBe(true);
		expect(matchesPlacementFilter(cat('AVAILABLE', 'REFUSED'), 'PROPOSED')).toBe(false);
	});

	it('sans FA : pris en charge, ni placé ni en transfert (une proposition ne compte pas)', () => {
		expect(matchesPlacementFilter(cat('AVAILABLE'), 'NO_HOME')).toBe(true);
		expect(matchesPlacementFilter(cat('SOCIALIZE', 'PROPOSED'), 'NO_HOME')).toBe(true);
		expect(matchesPlacementFilter(cat('AVAILABLE', 'TRANSFER'), 'NO_HOME')).toBe(false);
		expect(matchesPlacementFilter(cat('ADOPTED', 'ENDED'), 'NO_HOME')).toBe(false);
	});

	it('pris en charge : disponible ou en sociabilisation, placé ou non', () => {
		expect(matchesPlacementFilter(cat('AVAILABLE'), 'IN_CARE')).toBe(true);
		expect(matchesPlacementFilter(cat('SOCIALIZE', 'ACTIVE'), 'IN_CARE')).toBe(true);
		expect(matchesPlacementFilter(cat('ADOPTED'), 'IN_CARE')).toBe(false);
	});
});
