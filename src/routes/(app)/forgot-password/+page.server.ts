import { fail } from '@sveltejs/kit';
import type { Actions } from './$types';
import prisma from '#lib/server/prisma.ts';
import { sendResetPasswordEmail } from '#lib/server/mailer.ts';
import { randomBytes } from 'node:crypto';
import { dev } from '$app/env';
import { hashToken } from '#lib/server/hashing.ts';
import { hit, LIMITS, waitLabel } from '#lib/server/security/rateLimit.ts';
import { siteOrigin } from '#lib/server/siteUrl.ts';

export const actions: Actions = {
	default: async ({ request, url, getClientAddress }) => {
		const data = await request.formData();
		const email = data.get('email')?.toString().trim().toLowerCase();

		if (!email) {
			return fail(400, { error: 'Veuillez saisir votre adresse email.' });
		}

		// Trop de demandes depuis cette connexion : on le dit (pas de rafale de mails)
		const byIp = hit(`forgot:ip:${getClientAddress()}`, LIMITS.forgotIp);
		if (!byIp.ok) {
			return fail(429, {
				error: `Trop de demandes. Réessayez dans ${waitLabel(byIp.retryAfterSec)}.`
			});
		}

		const profil = await prisma.profil.findUnique({
			where: { email },
			include: { volunteer: true }
		});

		// Réponse identique que le compte existe ou non (pas de fuite d'information)
		const successMessage = {
			success: true,
			message: 'Si un compte existe avec cette adresse, un email de réinitialisation a été envoyé.'
		};

		// Pas de compte, ou déjà 3 mails cette heure-ci pour cette adresse : même réponse que si
		// le mail partait (ne pas révéler quels emails ont un compte)
		if (!profil?.volunteer || !hit(`forgot:email:${email}`, LIMITS.forgotEmail).ok) {
			return successMessage;
		}

		const token = randomBytes(32).toString('hex');
		const hashedToken = hashToken(token);

		await prisma.volunteer.update({
			where: { id: profil.volunteer.id },
			data: {
				resetToken: hashedToken,
				resetTokenExpiresAt: new Date(Date.now() + 60 * 60 * 1000)
			}
		});

		const resetUrl = `${siteOrigin(url.origin)}/reset-password?token=${token}`;

		// En développement uniquement : affiche le lien dans le terminal (pas encore de SMTP)
		if (dev) console.log('🔗 Lien de réinitialisation :', resetUrl);
		try {
			await sendResetPasswordEmail(profil.email, resetUrl);
		} catch (err) {
			console.error('Erreur envoi mail reset password :', err);
		}

		return successMessage;
	}
};
