# ADR 0001 — Gestion multi-pays pilotée par le portail admin

- **Statut** : Proposé
- **Date** : 2026-12-22
- **Décideur** : Fabrice Ilboudo

## Contexte

Bambu se lance d'abord en Côte d'Ivoire. On veut pouvoir ouvrir un autre pays africain **francophone** à tout moment, sans redéploiement, dès que les conditions sont réunies.

État du code au 2026-12-22 :
- Aucun contrôle de pays à l'inscription : n'importe quel numéro peut créer une entreprise.
- Valeurs par défaut codées en dur : `currency: 'XOF'` et `timezone: 'Africa/Dakar'` dans `AuthService` (3 chemins de création d'entreprise).
- `AuthService.cleanPhoneNumber()` suppose le Burkina (+226, 9 chiffres). Un numéro ivoirien local à 10 chiffres (`0707123456`) devient `+0707123456`, ce qui est invalide.
- Les montants portent leur devise sur chaque transaction. C'est un bon choix, à conserver.

## Décision

1. **Le pays est une ressource administrée en base** (table `countries`), modifiable depuis le portail admin. Elle contient : nom, statut, devise, fuseau horaire, locale.
2. **Statuts** : `waitlist`, `live` et `paused`. Un pays absent de la table est traité comme `waitlist`.
   - `live` : inscriptions ouvertes.
   - `waitlist` : pas d'inscription. Le numéro est enregistré en liste d'attente.
   - `paused` : plus de nouvelles inscriptions. Les entreprises existantes gardent **tout** leur accès.
3. **Le code garde un droit de veto** sur ce qu'il ne sait pas faire. Un pays ne peut être mis `live` que si sa locale est dans une langue que le bot comprend (`SUPPORTED_BOT_LANGUAGES = ['fr']`). La devise et le fuseau sont validés contre `Intl.supportedValuesOf`.
4. **Le pays d'une entreprise est fixé à sa création.** La devise et le fuseau sont copiés depuis la configuration du pays au moment de l'inscription. Modifier ensuite la configuration d'un pays **ne modifie pas** les entreprises existantes, car leurs montants sont déjà libellés dans leur devise.
5. **Le pays déduit du téléphone n'est qu'un indice.** Si l'indicatif ne correspond à aucun pays `live`, le bot demande si le commerce est situé dans l'un des pays ouverts. Cela couvre la diaspora et les puces étrangères. Un employé rejoint une entreprise sans contrôle de pays.
6. **Contrôle côté serveur.** `AuthService` refuse de créer une entreprise dans un pays qui n'est pas `live`, quel que soit le canal (WhatsApp, application mobile, API).
7. **Liste d'attente minimale** : numéro, pays, date. L'utilisateur est informé et peut demander sa suppression (« RETIRER »). Ce principe de minimisation vise la conformité ARTCI / CDP.
8. **Normalisation des numéros** avec `libphonenumber-js`. La région par défaut des saisies locales est donnée par `DEFAULT_PHONE_REGION` (configuration d'infrastructure, `CI`).
9. **Une configuration n'est ajoutée que si du code la consomme.** Les moyens de paiement, le libellé de l'identifiant fiscal (NCC, NINEA, IFU) et le numéro de support seront ajoutés avec la fonctionnalité qui les utilise.

## Options écartées

- **Tout dans le code (packs pays versionnés)** : plus sûr, mais impose un redéploiement pour ouvrir un pays. C'est contraire au besoin.
- **Tout dans l'admin, sans garde-fou** : on pourrait ouvrir un pays dont le bot ne parle pas la langue.

## Conséquences et risques résiduels

- **Ordre de déploiement obligatoire** : lancer `npm run migration:run` sur la base de production **avant** de déployer l'API. Sans la table `countries`, toute création d'entreprise échoue avec une erreur technique, alors que la connexion des comptes existants continue de fonctionner. La panne passerait donc inaperçue.

- **Fuseaux UTC+1** (Niger, Bénin, Cameroun, Gabon, Congo, Tchad, RDC-Kinshasa) : les crons de notifications (`NotificationScheduler`) tournent en UTC. Ils partiraient avec une heure d'avance. Il faut les corriger avant d'ouvrir un tel pays (plan séparé).
- **Devise hors franc CFA** (Guinée GNF, RDC CDF) : le formatage `Intl` fonctionne, mais les textes « FCFA » codés en dur (26 occurrences) seraient faux. Il faut les traiter avant d'ouvrir un tel pays.
- **Résidence des données** : à valider juridiquement pays par pays. Le code ne la règle pas.
- **Notification de la liste d'attente à l'ouverture** : hors périmètre. Il faudra des templates WhatsApp, car le message part hors de la fenêtre de 24 h.
- **Traçabilité** : l'acteur admin qui change un statut est transmis par le portail (`updatedBy`) et journalisé. La confiance repose sur le jeton de service partagé, pas sur une identité forte.
