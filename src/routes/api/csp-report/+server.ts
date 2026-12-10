// Reçoit les rapports de la CSP : ce que le navigateur AURAIT bloqué (mode report-only).
// Rien n'est enregistré en base : une ligne « [csp] » dans les logs du serveur (Coolify), à relire
// pour compléter la liste des sources avant de passer la CSP en mode bloquant.
import type { RequestHandler } from './$types';

const MAX_BYTES = 10_000;

type Report = Record<string, unknown>;

/** Les deux formats : l'ancien (report-uri, { "csp-report": {…} }) et le nouveau (Reporting API, [{ body }]) */
function readReports(payload: unknown): Report[] {
	if (Array.isArray(payload)) {
		return payload.map((entry) => (entry as { body?: Report }).body ?? {}).filter(Boolean);
	}
	const legacy = (payload as { 'csp-report'?: Report } | null)?.['csp-report'];
	return legacy ? [legacy] : [];
}

export const POST: RequestHandler = async ({ request }) => {
	const text = await request.text();
	if (text.length > MAX_BYTES) return new Response(null, { status: 413 });

	let payload: unknown;
	try {
		payload = JSON.parse(text);
	} catch {
		return new Response(null, { status: 400 });
	}

	for (const report of readReports(payload)) {
		const directive =
			report['effective-directive'] ?? report.effectiveDirective ?? report['violated-directive'];
		const blocked = report['blocked-uri'] ?? report.blockedURL;
		const page = report['document-uri'] ?? report.documentURL;
		console.warn(`[csp] ${String(directive)} aurait bloqué ${String(blocked)} sur ${String(page)}`);
	}
	return new Response(null, { status: 204 });
};
