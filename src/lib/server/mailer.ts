// src/lib/server/mailer.ts
// Le SEUL endroit qui envoie des mails : un transport, et la fonction send() qui applique
// le filtre du site de test (voir #lib/mail/recipients.ts).
import nodemailer, { type SendMailOptions } from 'nodemailer';

import {
	SMTP_HOST,
	SMTP_PORT,
	SMTP_USER,
	SMTP_PASS,
	SMTP_FROM,
	ASSOCIATION_EMAIL,
	SITE_URL,
	MAIL_REDIRECT_TO
} from '$app/env/private';

import prisma from '#lib/server/prisma.ts';
import { normalizeEmail, redirectNotice, routeRecipient } from '#lib/mail/recipients.ts';
import {
	SOS_ALERT_TYPES,
	SOS_CAT_COUNT,
	SOS_DANGER,
	SOS_SEEN_SINCE,
	type SosAlertType
} from '#lib/constants/sos.ts';
import { CONFIRMATIONS, type ConfirmationKind } from '#lib/constants/formConfirmations.ts';
import type { SosCatCount, SosDanger, SosSeenSince } from '@prisma/client';
import type { NoticeItem } from '#lib/departure/plan.ts';
import { ENTITY_PAGES, ENTITY_PARAM } from '#lib/navigation/entityPages.ts';
import { isPlaceholderEmail } from '#lib/person/placeholderContact.ts';
import type { InvitationKind } from '@prisma/client';

const transporter = nodemailer.createTransport({
	host: SMTP_HOST,
	port: Number(SMTP_PORT), // 587 par défaut (src/env.ts)
	// 465 : chiffré dès la connexion. 587 (Brevo) : la connexion passe en chiffré juste après (STARTTLS)
	secure: SMTP_PORT === '465',
	auth: { user: SMTP_USER, pass: SMTP_PASS }
});

// =====================================================================
// L'ENVOI (avec le filtre du site de test)
// =====================================================================

type Mail = Omit<SendMailOptions, 'from' | 'to'> & {
	to: string;
	subject: string;
	text: string;
	html: string;
};

/**
 * Un destinataire « réel » du site de test : l'association, une personne qui a un compte,
 * ou une personne invitée (invitation pas encore expirée)
 */
async function isAllowedRecipient(email: string) {
	const address = normalizeEmail(email);
	if (ASSOCIATION_EMAIL && normalizeEmail(ASSOCIATION_EMAIL) === address) return true;

	const [account, invitation] = await Promise.all([
		prisma.profil.findFirst({
			where: { email: { equals: address, mode: 'insensitive' }, volunteer: { isNot: null } },
			select: { id: true }
		}),
		prisma.invitation.findFirst({
			where: { email: { equals: address, mode: 'insensitive' }, expiresAt: { gt: new Date() } },
			select: { id: true }
		})
	]);
	return !!account || !!invitation;
}

/**
 * Envoie un mail. L'expéditeur est toujours SMTP_FROM (une adresse « ne-pas-repondre ») :
 * sans « Répondre à » précis, la réponse va à l'association.
 * Site de test (MAIL_REDIRECT_TO rempli) : un destinataire non autorisé ne reçoit rien,
 * le mail part à MAIL_REDIRECT_TO avec un bandeau qui dit à qui il était destiné.
 */
async function send(mail: Mail) {
	// Adresse provisoire (FA reprise des Sheets sans email) : personne ne peut la recevoir
	if (isPlaceholderEmail(mail.to)) {
		console.info('✉️ [mail] Adresse provisoire « à compléter » : mail non envoyé');
		return;
	}
	const replyTo = mail.replyTo ?? (ASSOCIATION_EMAIL || undefined);
	// La base n'est interrogée que sur le site de test
	const allowed = MAIL_REDIRECT_TO ? await isAllowedRecipient(mail.to) : true;
	const route = routeRecipient({ to: mail.to, redirectTo: MAIL_REDIRECT_TO, allowed });

	if (route.kind === 'send') {
		await transporter.sendMail({ ...mail, from: SMTP_FROM, replyTo });
		return;
	}

	const notice = redirectNotice(route.original);
	console.info('✉️ [mail] Site de test : mail redirigé vers la boîte de test');
	await transporter.sendMail({
		...mail,
		from: SMTP_FROM,
		replyTo,
		to: route.to,
		subject: `${notice.subject}${mail.subject}`,
		text: `${notice.text}${mail.text}`,
		html: `${notice.html}${mail.html}`
	});
}

/** Mot de passe oublié : le lien de réinitialisation (valable 1 heure) */
export async function sendResetPasswordEmail(to: string, resetUrl: string) {
	await send({
		to,
		subject: 'Réinitialisation de votre mot de passe',
		text: `Bonjour,\n\nPour réinitialiser votre mot de passe, cliquez sur le lien suivant (valable 1 heure) :\n${resetUrl}\n\nSi vous n’êtes pas à l’origine de cette demande, ignorez ce message.`,
		html: `<p>Bonjour,</p>
<p>Pour réinitialiser votre mot de passe, cliquez sur le lien suivant (valable 1 heure) :</p>
<p><a href="${escapeHtml(resetUrl)}">Réinitialiser mon mot de passe</a></p>
<p>Si vous n’êtes pas à l’origine de cette demande, ignorez ce message.</p>`
	});
}

/**
 * Le bandeau en tête des mails qui viennent du formulaire du site public : l'association voit
 * tout de suite d'où vient le message (et pas d'un mail écrit à la main)
 */
function websiteBanner(form: string) {
	const text = `📨 Envoyé depuis le formulaire « ${form} » du site des Pattounes du Cœur`;
	return {
		text: `${text}\n${'─'.repeat(40)}\n\n`,
		html: `<p style="margin:0 0 16px;padding:10px 14px;border-radius:8px;background:#fbeaf0;color:#72243e;font-size:14px"><strong>${escapeHtml(text)}</strong></p>`
	};
}

/** Le lien vers une page de l'outil (rien si l'adresse du site n'est pas configurée) */
function toolUrl(path: string) {
	return SITE_URL ? `${SITE_URL.replace(/\/+$/, '')}${path}` : null;
}

/** Neutralise le HTML : le texte d'un visiteur ne doit JAMAIS être interprété comme du code */
function escapeHtml(text: string) {
	return text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

type SosAlert = {
	alertType: SosAlertType;
	catCount: SosCatCount;
	danger: SosDanger;
	seenSince?: SosSeenSince;
	approachable?: 'yes' | 'no';
	latitude?: number;
	longitude?: number;
	firstName: string;
	lastName: string;
	phone: string;
	email: string;
	address: string;
	city: string;
	postalCode?: string;
	description: string;
};

/** Envoie un signalement SOS à l'association. « Répondre » écrit directement au visiteur. */
export async function sendSosAlertEmail(alert: SosAlert) {
	const to = ASSOCIATION_EMAIL;
	if (!to) throw new Error('ASSOCIATION_EMAIL manquant dans la configuration');

	const type = SOS_ALERT_TYPES[alert.alertType];
	const name = `${alert.firstName} ${alert.lastName}`;
	const place = [alert.address, [alert.postalCode, alert.city].filter(Boolean).join(' ')].join(
		', '
	);
	const inDanger = alert.danger === 'YES';
	// Les réponses qui aident à trier, sur une ligne chacune
	const answers = [
		`Danger immédiat : ${SOS_DANGER[alert.danger]}`,
		`Nombre : ${SOS_CAT_COUNT[alert.catCount]}`,
		alert.seenSince ? `Vu depuis : ${SOS_SEEN_SINCE[alert.seenSince]}` : null,
		alert.approachable ? `Approchable : ${alert.approachable === 'yes' ? 'oui' : 'non'}` : null
	].filter((line): line is string => !!line);
	const banner = websiteBanner('Signaler un chat');
	const pendingUrl = toolUrl('/dashboard/sos?vue=PENDING');
	const gps =
		alert.latitude !== undefined && alert.longitude !== undefined
			? `https://www.google.com/maps?q=${alert.latitude},${alert.longitude}`
			: null;

	await send({
		to,
		replyTo: alert.email,
		subject: `${inDanger ? '🚨 DANGER · ' : '🚨 '}[Site] SOS : ${type} (${place})`,
		text: `${banner.text}Nouveau signalement SOS (à valider dans l’outil)

Type : ${type}
${answers.join('\n')}
Lieu : ${place}${gps ? `\nPosition : ${gps}` : ''}

De : ${name}
Téléphone : ${alert.phone}
E-mail : ${alert.email}

Description :
${alert.description}${pendingUrl ? `\n\nLe valider dans l’outil : ${pendingUrl}` : ''}`,
		html: `
			${banner.html}
			<h2>🚨 Nouveau signalement SOS</h2>
			<p style="color:#666">À valider dans l’outil${
				pendingUrl
					? ` : <a href="${escapeHtml(pendingUrl)}" style="color:#b8203f">ouvrir les SOS à valider</a>`
					: ''
			}.</p>
			<p><strong>Type :</strong> ${escapeHtml(type)}<br>
			${answers.map((line) => escapeHtml(line)).join('<br>')}<br>
			<strong>Lieu :</strong> ${escapeHtml(place)}${
				gps ? `<br><a href="${escapeHtml(gps)}">Voir la position sur la carte</a>` : ''
			}</p>
			<p><strong>De :</strong> ${escapeHtml(name)}<br>
			<strong>Téléphone :</strong> ${escapeHtml(alert.phone)}<br>
			<strong>E-mail :</strong> ${escapeHtml(alert.email)}</p>
			<p><strong>Description :</strong></p>
			<p style="white-space: pre-line">${escapeHtml(alert.description)}</p>
		`
	});
}

export type LostCatMessage = {
	firstName: string;
	lastName: string;
	phone: string;
	email: string;
	city: string;
	postalCode: string;
	/** 'AAAA-MM-JJ' */
	lostAt: string;
	catName?: string;
	description: string;
	identification?: string;
};

/** « J'ai perdu mon chat » : le message va aux Pattounes (rien n'est enregistré dans l'outil) */
export async function sendLostCatEmail(message: LostCatMessage) {
	const to = ASSOCIATION_EMAIL;
	if (!to) throw new Error('ASSOCIATION_EMAIL manquant dans la configuration');

	const banner = websiteBanner('J’ai perdu mon chat');
	const name = `${message.firstName} ${message.lastName}`;
	const place = `${message.postalCode} ${message.city}`;
	const lostAt = new Date(message.lostAt).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
	const cat = message.catName ? `« ${message.catName} »` : 'sans nom indiqué';
	const lines = [
		`Chat : ${cat}`,
		`Perdu le : ${lostAt}`,
		`Lieu : ${place}`,
		message.identification ? `Puce ou tatouage : ${message.identification}` : null
	].filter((line): line is string => !!line);

	await send({
		to,
		replyTo: message.email,
		subject: `🔎 [Site] Chat perdu : ${message.catName ?? 'chat'} (${place})`,
		text: `${banner.text}Un chat perdu nous est signalé (le message n’est pas dans l’outil)

${lines.join('\n')}

Description :
${message.description}

De : ${name}
Téléphone : ${message.phone}
E-mail : ${message.email}`,
		html: `
			${banner.html}
			<h2>🔎 Un chat perdu nous est signalé</h2>
			<p style="color:#666">Ce message n’est pas enregistré dans l’outil.</p>
			<p>${lines.map((line) => escapeHtml(line)).join('<br>')}</p>
			<p><strong>Description :</strong></p>
			<p style="white-space: pre-line">${escapeHtml(message.description)}</p>
			<p><strong>De :</strong> ${escapeHtml(name)}<br>
			<strong>Téléphone :</strong> ${escapeHtml(message.phone)}<br>
			<strong>E-mail :</strong> ${escapeHtml(message.email)}</p>
		`
	});
}

export type MaterialDonationMessage = {
	firstName: string;
	lastName: string;
	email: string;
	phone?: string;
	city: string;
	items: string;
	handover: 'depot' | 'collecte';
};

/** « Donner du matériel » : le message va aux Pattounes (rien n'est enregistré dans l'outil) */
export async function sendMaterialDonationEmail(message: MaterialDonationMessage) {
	const to = ASSOCIATION_EMAIL;
	if (!to) throw new Error('ASSOCIATION_EMAIL manquant dans la configuration');

	const banner = websiteBanner('Donner du matériel');
	const name = `${message.firstName} ${message.lastName}`;
	const handover =
		message.handover === 'depot' ? 'La personne peut le déposer' : 'Il faut venir le chercher';

	await send({
		to,
		replyTo: message.email,
		subject: `📦 [Site] Don de matériel (${message.city})`,
		text: `${banner.text}Une personne propose du matériel (le message n’est pas dans l’outil)

Ce qu’elle donne :
${message.items}

Remise : ${handover}
Ville : ${message.city}

De : ${name}
Téléphone : ${message.phone ?? 'non indiqué'}
E-mail : ${message.email}`,
		html: `
			${banner.html}
			<h2>📦 Une personne propose du matériel</h2>
			<p style="color:#666">Ce message n’est pas enregistré dans l’outil.</p>
			<p><strong>Ce qu’elle donne :</strong></p>
			<p style="white-space: pre-line">${escapeHtml(message.items)}</p>
			<p><strong>Remise :</strong> ${escapeHtml(handover)}<br>
			<strong>Ville :</strong> ${escapeHtml(message.city)}</p>
			<p><strong>De :</strong> ${escapeHtml(name)}<br>
			<strong>Téléphone :</strong> ${escapeHtml(message.phone ?? 'non indiqué')}<br>
			<strong>E-mail :</strong> ${escapeHtml(message.email)}</p>
		`
	});
}

/**
 * Le mail de confirmation après un formulaire du site public : les mêmes textes que l'écran
 * « Et maintenant ? » (formConfirmations.ts). « Répondre » écrit à l'association.
 */
export async function sendFormConfirmationEmail({
	to,
	firstName,
	kind
}: {
	to: string;
	firstName: string;
	kind: ConfirmationKind;
}) {
	const texts: (typeof CONFIRMATIONS)[ConfirmationKind] = CONFIRMATIONS[kind];
	const tip = 'tip' in texts ? texts.tip : undefined;
	const links = 'links' in texts ? texts.links : [];
	const steps = texts.steps.map((step, index) => `${index + 1}. ${step}`);

	await send({
		to,
		...(ASSOCIATION_EMAIL && { replyTo: ASSOCIATION_EMAIL }),
		subject: `Les Pattounes du Cœur · ${texts.subject}`,
		text: `Bonjour ${firstName},

${texts.title}.

Et maintenant ?
${steps.join('\n')}
${tip ? `\n${tip}\n` : ''}${links.map((link) => `\n${link.label} : ${link.url}`).join('')}

L’équipe des Pattounes du Cœur`,
		html: `<p>Bonjour ${escapeHtml(firstName)},</p>
			<p><strong>${escapeHtml(texts.title)}.</strong></p>
			<p style="margin-bottom:4px"><strong>Et maintenant ?</strong></p>
			<ol style="margin-top:0">${texts.steps.map((step) => `<li>${escapeHtml(step)}</li>`).join('')}</ol>
			${tip ? `<p>${escapeHtml(tip)}</p>` : ''}
			${links
				.map(
					(link) =>
						`<p><a href="${escapeHtml(link.url)}" style="color:#b8203f">${escapeHtml(link.label)}</a></p>`
				)
				.join('')}
			<p>L’équipe des Pattounes du Cœur</p>`
	});
}

type VolunteerContact = { name: string; email: string };

/** La signature des emails écrits au nom d'une bénévole */
function volunteerSignature(volunteer: VolunteerContact) {
	return {
		text: `${volunteer.name}\nBénévole – Les Pattounes du Cœur\n${volunteer.email}`,
		html: `<p>${escapeHtml(volunteer.name)}<br>Bénévole – Les Pattounes du Cœur<br>
			<a href="mailto:${escapeHtml(volunteer.email)}">${escapeHtml(volunteer.email)}</a></p>`
	};
}

/** La signature de l'association (candidatures : c'est l'asso qui répond, pas une bénévole) */
function associationSignature() {
	const email = ASSOCIATION_EMAIL ? `\n${ASSOCIATION_EMAIL}` : '';
	const emailHtml = ASSOCIATION_EMAIL
		? `<br><a href="mailto:${escapeHtml(ASSOCIATION_EMAIL)}">${escapeHtml(ASSOCIATION_EMAIL)}</a>`
		: '';
	return {
		text: `L’équipe des Pattounes du Cœur${email}`,
		html: `<p>L’équipe des Pattounes du Cœur${emailHtml}</p>`
	};
}

/**
 * Refus d'une demande : le message écrit par la bénévole.
 * - une demande d'adoption (volunteer) : signée de la gestionnaire, « Répondre » lui écrit ;
 * - une candidature bénévole ou FA (volunteer: null) : signée de l'association, « Répondre »
 *   écrit à l'association (signalement n°31 : ces candidatures sont l'affaire de l'asso).
 */
export async function sendAdoptionRejectedEmail({
	to,
	message,
	volunteer,
	subject = 'Votre demande d’adoption'
}: {
	to: string;
	message: string;
	/** null : au nom de l'association */
	volunteer: VolunteerContact | null;
	/** Une candidature bénévole ou FA : « Votre candidature » */
	subject?: string;
}) {
	const signature = volunteer ? volunteerSignature(volunteer) : associationSignature();
	await send({
		to,
		// Sans bénévole : l'adresse de l'association (valeur par défaut de send)
		replyTo: volunteer?.email,
		subject: `${subject} – Les Pattounes du Cœur`,
		text: `${message}\n\n${signature.text}`,
		html: `<p style="white-space: pre-line">${escapeHtml(message)}</p>\n${signature.html}`
	});
}

/**
 * Le chat demandé vient d'être adopté par une autre famille : email type.
 * Il propose les autres chats, et la bénévole à contacter (« Répondre » lui écrit).
 */
export async function sendAdoptedElsewhereEmail({
	to,
	firstName,
	catName,
	volunteer,
	catsUrl
}: {
	to: string;
	firstName: string | null;
	catName: string | null;
	volunteer: VolunteerContact;
	catsUrl: string;
}) {
	const greeting = firstName ? `Bonjour ${firstName},` : 'Bonjour,';
	const cat = catName ?? 'Le chat que vous avez demandé';
	const signature = volunteerSignature(volunteer);

	await send({
		to,
		replyTo: volunteer.email,
		subject: `${cat} a trouvé une famille – Les Pattounes du Cœur`,
		text: `${greeting}

Merci pour votre demande d’adoption. ${cat} vient de trouver une famille : nous ne pouvons donc pas donner suite à votre demande.

D’autres chats attendent encore la leur ! Vous pouvez :
- consulter les chats disponibles : ${catsUrl}
- écrire à ${volunteer.name}, qui suivait votre demande : ${volunteer.email} (ou simplement répondre à cet email)

Merci pour l’intérêt que vous portez à nos protégés.

${signature.text}`,
		html: `<p>${escapeHtml(greeting)}</p>
			<p>Merci pour votre demande d’adoption. ${escapeHtml(cat)} vient de trouver une famille : nous ne pouvons donc pas donner suite à votre demande.</p>
			<p>D’autres chats attendent encore la leur ! Vous pouvez :</p>
			<ul>
				<li><a href="${escapeHtml(catsUrl)}">consulter les chats disponibles</a> ;</li>
				<li>écrire à ${escapeHtml(volunteer.name)}, qui suivait votre demande : <a href="mailto:${escapeHtml(volunteer.email)}">${escapeHtml(volunteer.email)}</a> (ou simplement répondre à cet email).</li>
			</ul>
			<p>Merci pour l’intérêt que vous portez à nos protégés.</p>
			${signature.html}`
	});
}

const INVITATION_TEXTS = {
	HOST: {
		subject: 'Bienvenue chez les Pattounes : une dernière étape',
		intro:
			'Merci de rejoindre nos familles d’accueil ! Avant de finaliser votre inscription, merci de lire notre Convention famille d’accueil et de l’accepter.',
		button: 'Lire et valider'
	},
	VOLUNTEER: {
		subject: 'Bienvenue chez les Pattounes : créez votre compte bénévole',
		intro:
			'Merci de rejoindre notre équipe de bénévoles ! Avant de créer votre compte, merci de lire le Manuel de la gestionnaire et de l’accepter. Vous choisirez ensuite votre mot de passe.',
		button: 'Lire et créer mon compte'
	}
} as const satisfies Record<InvitationKind, { subject: string; intro: string; button: string }>;

/** L'invitation à lire et accepter le document (lien valable jusqu'à `expiresAt`) */
export async function sendInvitationEmail({
	to,
	firstName,
	kind,
	url,
	expiresAt
}: {
	to: string;
	firstName: string;
	kind: InvitationKind;
	url: string;
	expiresAt: Date;
}) {
	const texts = INVITATION_TEXTS[kind];
	const until = expiresAt.toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });

	await send({
		to,
		subject: texts.subject,
		text: `Bonjour ${firstName},

${texts.intro}

${texts.button} : ${url}

Ce lien est valable jusqu’au ${until}.

L’équipe des Pattounes du Cœur`,
		html: `<p>Bonjour ${escapeHtml(firstName)},</p>
			<p>${escapeHtml(texts.intro)}</p>
			<p><a href="${escapeHtml(url)}" style="display:inline-block;padding:10px 18px;background:#dd6476;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:bold">${escapeHtml(texts.button)}</a></p>
			<p style="color:#666;font-size:13px">Ce lien est valable jusqu’au ${until}.</p>
			<p>L’équipe des Pattounes du Cœur</p>`
	});
}

const APPLICATION_TEXTS = {
	HOST: {
		subject: 'Devenir famille d’accueil des Pattounes du Cœur',
		intro:
			'L’association vous propose de devenir famille d’accueil. Pour cela, remplissez le formulaire de candidature : l’équipe l’étudiera, puis vous recontactera.',
		button: 'Remplir le formulaire FA'
	},
	VOLUNTEER: {
		subject: 'Devenir bénévole des Pattounes du Cœur',
		intro:
			'L’association vous propose de devenir bénévole. Pour cela, remplissez le formulaire de candidature : l’équipe l’étudiera, puis vous recontactera.',
		button: 'Remplir le formulaire bénévole'
	}
} as const;

/** Le lien vers le formulaire de candidature (FA ou bénévole) : le circuit classique */
/** Le lien est personnel : les coordonnées sont déjà remplies */
const APPLICATION_LINK_NOTE =
	'Vos coordonnées sont déjà remplies : vous n’avez qu’à compléter le reste. Ce lien est personnel et valable 14 jours.';

export async function sendApplicationFormEmail({
	to,
	firstName,
	kind,
	url
}: {
	to: string;
	firstName: string;
	kind: keyof typeof APPLICATION_TEXTS;
	url: string;
}) {
	const texts = APPLICATION_TEXTS[kind];
	await send({
		to,
		subject: texts.subject,
		text: `Bonjour ${firstName},

${texts.intro}

${texts.button} : ${url}

${APPLICATION_LINK_NOTE}

L’équipe des Pattounes du Cœur`,
		html: `<p>Bonjour ${escapeHtml(firstName)},</p>
			<p>${escapeHtml(texts.intro)}</p>
			<p><a href="${escapeHtml(url)}" style="display:inline-block;padding:10px 18px;background:#d53953;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:bold">${escapeHtml(texts.button)}</a></p>
			<p style="color:#666;font-size:13px">${escapeHtml(APPLICATION_LINK_NOTE)}</p>
			<p>L’équipe des Pattounes du Cœur</p>`
	});
}

const DIGEST_URGENCY = {
	URGENT: { label: 'Urgent', color: '#b91c1c' },
	WEEK: { label: 'Cette semaine', color: '#b45309' },
	WATCH: { label: 'À surveiller', color: '#475569' }
} as const;

/** Le récapitulatif du lundi : ses tâches, rangées par urgence, chacune avec son lien */
export async function sendWeeklyDigestEmail({
	to,
	firstName,
	sections,
	dashboardUrl,
	profileUrl
}: {
	to: string;
	firstName: string;
	sections: {
		title: string;
		tasks: { title: string; detail: string; urgency: keyof typeof DIGEST_URGENCY; url: string }[];
	}[];
	dashboardUrl: string;
	profileUrl: string;
}) {
	const total = sections.reduce((sum, section) => sum + section.tasks.length, 0);
	const urgent = sections.reduce(
		(sum, section) => sum + section.tasks.filter((task) => task.urgency === 'URGENT').length,
		0
	);
	const subject =
		urgent > 0
			? `Vos tâches de la semaine : ${urgent} urgente${urgent > 1 ? 's' : ''} sur ${total}`
			: `Vos tâches de la semaine (${total})`;

	const text = `Bonjour ${firstName},

Voici ce qui vous attend cette semaine aux Pattounes du Cœur.

${sections
	.map(
		(section) =>
			`${section.title.toUpperCase()}\n${section.tasks
				.map(
					(task) =>
						`- [${DIGEST_URGENCY[task.urgency].label}] ${task.title} (${task.detail})\n  ${task.url}`
				)
				.join('\n')}`
	)
	.join('\n\n')}

Tout votre tableau de bord : ${dashboardUrl}

Pour ne plus recevoir ce récapitulatif : ${profileUrl}`;

	const html = `<p>Bonjour ${escapeHtml(firstName)},</p>
		<p>Voici ce qui vous attend cette semaine aux Pattounes du Cœur.</p>
		${sections
			.map(
				(section) => `<h3 style="margin:20px 0 8px;font-size:16px">${escapeHtml(section.title)}</h3>
				<table role="presentation" style="border-collapse:collapse;width:100%">
				${section.tasks
					.map(
						(task) => `<tr><td style="padding:8px 0;border-top:1px solid #eee">
							<span style="font-size:12px;font-weight:bold;color:${DIGEST_URGENCY[task.urgency].color}">${DIGEST_URGENCY[task.urgency].label}</span><br>
							<a href="${escapeHtml(task.url)}" style="color:#111;font-weight:bold;text-decoration:none">${escapeHtml(task.title)}</a><br>
							<span style="color:#666;font-size:13px">${escapeHtml(task.detail)}</span>
						</td></tr>`
					)
					.join('')}
				</table>`
			)
			.join('')}
		<p style="margin-top:24px"><a href="${escapeHtml(dashboardUrl)}" style="display:inline-block;padding:10px 18px;background:#dd6476;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:bold">Ouvrir mon tableau de bord</a></p>
		<p style="color:#666;font-size:12px">Pour ne plus recevoir ce récapitulatif, décochez-le dans <a href="${escapeHtml(profileUrl)}">votre profil</a>.</p>`;

	await send({ to, subject, text, html });
}

// =====================================================================
// Les départs : une bénévole quitte l'association, une FA demande à arrêter
// =====================================================================

/** Le lien d'un élément rendu, dans l'outil (rien si l'adresse du site n'est pas configurée) */
function itemUrl(item: NoticeItem) {
	const id = encodeURIComponent(item.id);
	return item.kind === 'form'
		? toolUrl(`/dashboard/forms?${ENTITY_PARAM}=${id}&scope=all`)
		: toolUrl(`/${ENTITY_PAGES[item.kind]}?${ENTITY_PARAM}=${id}`);
}

const ITEM_GROUPS = [
	{ kind: 'cat', title: 'Chats' },
	{ kind: 'sos', title: 'SOS' },
	{ kind: 'form', title: 'Demandes' }
] as const;

/**
 * Une bénévole a quitté l'association : ce qui a été rendu, à chaque admin (son prénom à elle,
 * et le nom complet de la bénévole). `byName` : l'admin qui a supprimé le compte.
 */
export async function sendVolunteerLeftEmail({
	to,
	adminFirstName,
	personName,
	items,
	isHost,
	byName
}: {
	to: string;
	adminFirstName: string;
	personName: string;
	items: NoticeItem[];
	isHost: boolean;
	byName?: string;
}) {
	const today = new Date().toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
	const intro = byName
		? `${byName} a supprimé le compte bénévole de ${personName} le ${today}.`
		: `${personName} a supprimé son compte bénévole le ${today}.`;
	const priority = items.filter((item) => item.priority);
	const line = (item: NoticeItem) => `${item.label} : ${item.note}`;
	const htmlLine = (item: NoticeItem) => {
		const url = itemUrl(item);
		const label = escapeHtml(item.label);
		return `<li>${url ? `<a href="${escapeHtml(url)}" style="color:#b8203f">${label}</a>` : label} : ${escapeHtml(item.note)}</li>`;
	};
	const groups = ITEM_GROUPS.map((group) => ({
		...group,
		list: items.filter((item) => item.kind === group.kind && !item.priority)
	})).filter((group) => group.list.length > 0);
	const dashboard = toolUrl('/dashboard');
	const hostLine = isHost ? 'Elle était aussi famille d’accueil : sa fiche FA reste active.' : null;

	await send({
		to,
		subject: `👋 ${personName} a quitté l’association`,
		text: `Bonjour ${adminFirstName},

${intro} ${items.length ? 'Ce qu’elle suivait a été rendu à l’association :' : 'Elle ne suivait rien en ce moment.'}
${priority.length ? `\n⚠️ En priorité\n${priority.map((item) => `• ${line(item)}`).join('\n')}\n` : ''}${groups
			.map(
				(group) => `\n${group.title}\n${group.list.map((item) => `• ${line(item)}`).join('\n')}\n`
			)
			.join(
				''
			)}${hostLine ? `\n${hostLine}\n` : ''}${dashboard ? `\nOuvrir le dashboard : ${dashboard}\n` : ''}
L’équipe des Pattounes du Cœur`,
		html: `<p>Bonjour ${escapeHtml(adminFirstName)},</p>
			<p>${escapeHtml(intro)} ${items.length ? 'Ce qu’elle suivait a été rendu à l’association :' : 'Elle ne suivait rien en ce moment.'}</p>
			${priority.length ? `<p style="margin-bottom:4px"><strong>⚠️ En priorité</strong></p><ul style="margin-top:0">${priority.map(htmlLine).join('')}</ul>` : ''}
			${groups.map((group) => `<p style="margin-bottom:4px"><strong>${group.title}</strong></p><ul style="margin-top:0">${group.list.map(htmlLine).join('')}</ul>`).join('')}
			${dashboard ? `<p><a href="${escapeHtml(dashboard)}" style="display:inline-block;padding:10px 18px;background:#dd6476;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:bold">Ouvrir le dashboard</a></p>` : ''}
			${hostLine ? `<p style="color:#666;font-size:13px">${escapeHtml(hostLine)}</p>` : ''}
			<p>L’équipe des Pattounes du Cœur</p>`
	});
}

/** Une FA (aussi bénévole) demande à ne plus être FA : à chaque admin, avec les chats chez elle */
export async function sendHostStopRequestEmail({
	to,
	adminFirstName,
	personName,
	hostId,
	cats
}: {
	to: string;
	adminFirstName: string;
	personName: string;
	hostId: string;
	cats: string[];
}) {
	const hostUrl = toolUrl(`/${ENTITY_PAGES.host}?${ENTITY_PARAM}=${encodeURIComponent(hostId)}`);
	const catsText = cats.length
		? `${cats.length} chat${cats.length > 1 ? 's sont' : ' est'} chez elle : ${cats.join(', ')}. Placez-${cats.length > 1 ? 'les' : 'le'} dans une autre famille d’accueil, puis supprimez son profil FA.`
		: 'Aucun chat n’est chez elle : vous pouvez supprimer son profil FA.';

	await send({
		to,
		subject: `🏠 ${personName} demande à ne plus être famille d’accueil`,
		text: `Bonjour ${adminFirstName},

${personName} demande à ne plus être famille d’accueil. Son compte bénévole, lui, reste.

${catsText}
${hostUrl ? `\nOuvrir sa fiche FA : ${hostUrl}\n` : ''}
L’équipe des Pattounes du Cœur`,
		html: `<p>Bonjour ${escapeHtml(adminFirstName)},</p>
			<p><strong>${escapeHtml(personName)}</strong> demande à ne plus être famille d’accueil. Son compte bénévole, lui, reste.</p>
			<p>${escapeHtml(catsText)}</p>
			${hostUrl ? `<p><a href="${escapeHtml(hostUrl)}" style="display:inline-block;padding:10px 18px;background:#dd6476;color:#ffffff;border-radius:999px;text-decoration:none;font-weight:bold">Ouvrir sa fiche FA</a></p>` : ''}
			<p>L’équipe des Pattounes du Cœur</p>`
	});
}
