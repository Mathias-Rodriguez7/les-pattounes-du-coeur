import { redirect } from '@sveltejs/kit';
import { resolve } from '$app/paths';
import { requireUser } from '#lib/server/permissions/roles.ts';
import { guideFor } from '#lib/guide/content.ts';
import type { PageServerLoad } from './$types';

// Le guide s'ouvre sur son premier thème (Premiers pas)
export const load: PageServerLoad = async ({ locals }) => {
	const [first] = guideFor(requireUser(locals).role);
	redirect(307, resolve(`dashboard/guide/${first.id}`));
};
