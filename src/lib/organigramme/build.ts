import { isAdminLevel } from '#lib/volunteers/adminRole.ts';
// src/lib/organigramme/build.ts
import { BUREAU_ROLE } from '#lib/constants/organigramme.ts';

// L'organigramme se construit tout seul à partir des fiches bénévoles : fonction au bureau,
// pôles (responsable ou membre, avec une fonction), et rôle admin (= décisionnaire).
// Fonction pure (sans base) : testée dans build.test.ts.

type BureauKey = keyof typeof BUREAU_ROLE;
type Section = 'ENTRY' | 'STEP' | 'SUPPORT';

export interface OrgVolunteerRow {
	id: string;
	role: 'ADMIN' | 'CO_ADMIN' | 'MANAGER' | 'COMMUNICATION';
	bureauRole: BureauKey | null;
	profil: { firstName: string; lastName: string; phone: string; email: string };
	poles: { poleId: string; isLead: boolean; fonction: string | null }[];
}

export interface OrgPoleRow {
	id: string;
	name: string;
	color: string;
	order: number;
	icon: string | null;
}

export interface OrgDutyRow {
	id: string;
	section: Section;
	order: number;
	title: string;
	detail: string | null;
	note: string | null;
	link: string | null;
	icon: string | null;
	actor: string | null;
	items: string[];
	targetStepId: string | null;
	poleId: string | null;
	people: { volunteerId: string }[];
}

export interface OrgPerson {
	id: string;
	name: string;
	firstName: string;
	initials: string;
	phone: string;
	email: string;
	/** Toutes ses casquettes : « Vice-présidente », « Responsable · Pôle SOS »… */
	titles: string[];
	/** La couleur de son premier pôle (pastilles) */
	color: string | null;
}

export interface OrgMember {
	volunteerId: string;
	isLead: boolean;
	fonction: string | null;
}

export interface OrgPole extends OrgPoleRow {
	lead: OrgPerson | null;
	groups: { fonction: string; people: OrgPerson[] }[];
	/** Toutes les personnes du pôle, responsable comprise */
	count: number;
	/** Telles qu'en base : pour la fenêtre de modification (admin) */
	members: OrgMember[];
}

export interface OrgDuty extends Omit<OrgDutyRow, 'people' | 'poleId'> {
	pole: OrgPoleRow | null;
	people: OrgPerson[];
	/** Une demande qui arrive : le numéro de l'étape où elle entre (1, 2…) */
	targetStepNumber: number | null;
}

/** Des étapes qui se suivent dans le même pôle forment une bande (« Pôle SOS » : 1 à 3) */
export interface OrgStepBand {
	pole: OrgPoleRow | null;
	steps: (OrgDuty & { number: number })[];
}

export interface Organigramme {
	bureau: (OrgPerson & { bureauRole: BureauKey; bureauLabel: string })[];
	deciders: OrgPerson[];
	poles: OrgPole[];
	duties: Record<Section, OrgDuty[]>;
}

/** Le nom d'un groupe sans fonction précisée */
export const DEFAULT_FONCTION = 'Membres';

const BUREAU_ORDER = Object.keys(BUREAU_ROLE) as BureauKey[];

export const initialsOf = (firstName: string, lastName: string) =>
	`${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();

export function buildOrganigramme(
	volunteers: OrgVolunteerRow[],
	poleRows: OrgPoleRow[],
	dutyRows: OrgDutyRow[]
): Organigramme {
	const poleRowsSorted = [...poleRows].sort(
		(a, b) => a.order - b.order || a.name.localeCompare(b.name)
	);
	const poleById = new Map(poleRowsSorted.map((p) => [p.id, p]));
	const poleRank = new Map(poleRowsSorted.map((p, i) => [p.id, i]));

	// Chaque personne, avec toutes ses casquettes
	const people = new Map<string, OrgPerson>();
	for (const v of volunteers) {
		const myPoles = v.poles
			.filter((m) => poleById.has(m.poleId))
			.sort((a, b) => poleRank.get(a.poleId)! - poleRank.get(b.poleId)!);
		const titles: string[] = [];
		if (v.bureauRole) titles.push(BUREAU_ROLE[v.bureauRole]);
		for (const m of myPoles) {
			const pole = poleById.get(m.poleId)!.name;
			titles.push(
				m.isLead ? `Responsable · ${pole}` : `${m.fonction ?? DEFAULT_FONCTION} · ${pole}`
			);
		}
		if (isAdminLevel(v.role)) titles.push('Décisionnaire');
		const { firstName, lastName, phone, email } = v.profil;
		people.set(v.id, {
			id: v.id,
			name: `${firstName} ${lastName}`,
			firstName,
			initials: initialsOf(firstName, lastName),
			phone,
			email,
			titles,
			color: myPoles[0] ? poleById.get(myPoles[0].poleId)!.color : null
		});
	}

	const byName = (a: OrgPerson, b: OrgPerson) => a.name.localeCompare(b.name, 'fr');

	const bureau = volunteers
		.filter((v): v is OrgVolunteerRow & { bureauRole: BureauKey } => v.bureauRole !== null)
		.sort(
			(a, b) =>
				BUREAU_ORDER.indexOf(a.bureauRole) - BUREAU_ORDER.indexOf(b.bureauRole) ||
				byName(people.get(a.id)!, people.get(b.id)!)
		)
		.map((v) => ({
			...people.get(v.id)!,
			bureauRole: v.bureauRole,
			bureauLabel: BUREAU_ROLE[v.bureauRole]
		}));

	const deciders = volunteers
		.filter((v) => isAdminLevel(v.role))
		.map((v) => people.get(v.id)!)
		.sort(byName);

	const poles: OrgPole[] = poleRowsSorted.map((pole) => {
		const members = volunteers.flatMap((v) =>
			v.poles.filter((m) => m.poleId === pole.id).map((m) => ({ ...m, person: people.get(v.id)! }))
		);
		const leads = members
			.filter((m) => m.isLead)
			.map((m) => m.person)
			.sort(byName);
		// Les groupes dans l'ordre où la fonction apparaît le plus : le plus gros d'abord
		const groups = new Map<string, OrgPerson[]>();
		for (const m of members) {
			if (m.isLead) continue;
			const key = m.fonction?.trim() || DEFAULT_FONCTION;
			groups.set(key, [...(groups.get(key) ?? []), m.person]);
		}
		// Une 2e responsable éventuelle apparaît dans un groupe « Co-responsables »
		if (leads.length > 1) groups.set('Co-responsable', leads.slice(1));
		return {
			...pole,
			lead: leads[0] ?? null,
			groups: [...groups.entries()]
				.map(([fonction, list]) => ({ fonction, people: list.sort(byName) }))
				.sort((a, b) => b.people.length - a.people.length || a.fonction.localeCompare(b.fonction)),
			count: members.length,
			members: members.map((m) => ({
				volunteerId: m.person.id,
				isLead: m.isLead,
				fonction: m.fonction
			}))
		};
	});

	const duties: Organigramme['duties'] = { ENTRY: [], STEP: [], SUPPORT: [] };
	for (const d of [...dutyRows].sort((a, b) => a.order - b.order)) {
		const { people: links, poleId, ...rest } = d;
		duties[d.section].push({
			...rest,
			pole: poleId ? (poleById.get(poleId) ?? null) : null,
			// Une bénévole partie a déjà disparu de la base (cascade) ; une en pause STOP est filtrée
			people: links.flatMap((l) => people.get(l.volunteerId) ?? []),
			targetStepNumber: null
		});
	}
	const stepNumber = new Map(duties.STEP.map((d, i) => [d.id, i + 1]));
	for (const d of [...duties.ENTRY, ...duties.SUPPORT]) {
		d.targetStepNumber = d.targetStepId ? (stepNumber.get(d.targetStepId) ?? null) : null;
	}

	return { bureau, deciders, poles, duties };
}

/** Les bandes du parcours : on regroupe les étapes voisines qui ont le même pôle */
export function stepBands(steps: OrgDuty[]): OrgStepBand[] {
	const bands: OrgStepBand[] = [];
	steps.forEach((step, i) => {
		const last = bands.at(-1);
		const numbered = { ...step, number: i + 1 };
		if (last && (last.pole?.id ?? null) === (step.pole?.id ?? null)) last.steps.push(numbered);
		else bands.push({ pole: step.pole, steps: [numbered] });
	});
	return bands;
}
