// L'adresse du site pour les liens envoyés par email (réinitialisation, invitation, candidature).
// SITE_URL si elle est définie : jamais l'adresse « Host » envoyée par le navigateur, qu'un
// attaquant pourrait falsifier pour faire pointer le lien vers son site.
import { SITE_URL } from '$app/env/private';

export function siteOrigin(fallback: string): string {
	return (SITE_URL || fallback).replace(/\/+$/, '');
}
