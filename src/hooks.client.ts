// Exécuté une fois dans le navigateur, au démarrage de l'application, avant les pages.
import { z } from 'zod';

// Zod compile ses schémas avec `new Function` (plus rapide), ce que la CSP interdit (pas de
// 'unsafe-eval' : c'est la porte d'entrée classique d'un script injecté). En mode « jitless »,
// Zod valide sans compiler : même résultat, à peine plus lent, et aucun signalement CSP.
// Côté serveur, pas de CSP : Zod garde sa version rapide.
z.config({ jitless: true });
