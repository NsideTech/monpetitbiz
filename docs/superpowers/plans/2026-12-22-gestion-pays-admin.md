# Gestion des pays depuis le portail admin — Plan d'implémentation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal :** l'administrateur ouvre, met en pause ou configure un pays (devise, fuseau, locale) depuis le portail admin. Le backend applique ces réglages aux inscriptions et met en liste d'attente les numéros des pays non ouverts.

**Architecture :** un nouveau module NestJS `country` porte la table `countries` (configuration et statut) et la table `country_waitlist`. `AuthService` est le point de contrôle serveur unique pour créer une entreprise. Le flux d'inscription WhatsApp demande le pays quand l'indicatif ne correspond à aucun pays ouvert. Le portail Next.js expose un écran « Pays » qui passe par des routes proxy authentifiées par jeton de service.

**Tech Stack :** NestJS 11, TypeORM 0.3, PostgreSQL, class-validator, `libphonenumber-js` (nouvelle dépendance, pas de CVE connue à ce jour : à confirmer par `npm audit` à l'installation), Next.js 16 / React 19, Jest.

**Spec :** [docs/adr/0001-gestion-multi-pays.md](../../adr/0001-gestion-multi-pays.md)

## Global Constraints

- Statuts de pays : `waitlist` | `live` | `paused`. Un pays absent de la table vaut `waitlist`.
- `SUPPORTED_BOT_LANGUAGES = ['fr']` : un pays ne passe `live` que si `locale` commence par l'une de ces langues.
- Codes pays au format ISO 3166-1 alpha-2 en majuscules, validés par `isSupportedCountry()` de `libphonenumber-js`.
- Devise validée par `Intl.supportedValuesOf('currency')`, fuseau par `Intl.supportedValuesOf('timeZone')`. Locale au format `^[a-z]{2}-[A-Z]{2}$`.
- La devise et le fuseau d'une entreprise sont copiés à sa création et ne sont jamais réécrits depuis la configuration du pays.
- Les entreprises d'un pays `paused` conservent tout leur accès. Seule la création d'entreprise est bloquée.
- Messages WhatsApp en français. Code, noms et logs en anglais.
- Pas de commit automatique (règle utilisateur) : chaque tâche se termine par un point de contrôle `git diff` relu par Fabrice. On travaille sur une branche `feature/country-admin` créée depuis `develop` dans chaque dépôt.
- Ne pas modifier les migrations existantes ni `.env` / `.env.production`. Toute nouvelle entité doit être ajoutée **à la fois** dans `src/config/database.config.ts` et dans `src/config/data-source.ts`.
- Variable d'environnement `DEFAULT_PHONE_REGION` (optionnelle, `CI` par défaut). Une valeur invalide fait échouer le démarrage.

## Review Focus

1. **Double appel de `handleRegistrationMessage` pour un utilisateur non authentifié.** Dans `bot.controller.ts`, les lignes 142 puis 1244 (via `handleRegistrationFlow`) semblent l'appeler deux fois pour le même message. C'est une hypothèse, vérifiée par la tâche 0. Si elle est confirmée, « RETIRER » supprimerait au premier appel et répondrait un message vide au second. → test de la tâche 0.
2. **Comptes existants dont le numéro n'est pas un numéro E.164 valide** (par exemple `+226123456789` dans les fixtures) : ces utilisateurs doivent toujours pouvoir se connecter. Une saisie qui commence par `+` ou `00` n'est **pas** revalidée. → test de la tâche 1 `keeps_existing_international_numbers_untouched`.
3. **Ivoirien avec une puce française** (`+33…`) : il doit pouvoir s'inscrire en choisissant « 1 » pour la Côte d'Ivoire. → test de la tâche 5 `foreign_sim_can_choose_live_country`.
4. **L'admin repasse un pays de `live` à `paused` pendant qu'une inscription est en cours.** L'entreprise ne doit pas être créée, et l'utilisateur doit recevoir le message de pause, pas une erreur technique. → test de la tâche 5 `country_paused_during_flow_returns_paused_message`.
5. **Réponse invalide à la question du pays** (`"2"` alors qu'un seul pays est ouvert, ou `"abc"`) : le bot répète la question sans changer d'étape. → test de la tâche 5 `invalid_country_choice_repeats_question`.

---

### Task 0 : Vérifier et corriger le double traitement des messages d'inscription

**Files :**
- Modify : `src/modules/whatsapp/bot.controller.ts` (blocs autour des lignes 120–150 et `handleRegistrationFlow`, ligne ~1241)
- Test : `src/modules/whatsapp/__tests__/bot.controller.spec.ts`

**Interfaces :**
- Produces : `private async handleRegistrationFlow(message: ProcessedMessage, registrationResult: RegistrationResponse): Promise<BotResponse>`. Elle reçoit le résultat déjà calculé et ne rappelle plus le service.

- [ ] **Step 1 : Écrire le test qui reproduit le problème**

```ts
it('calls handleRegistrationMessage once per unauthenticated message', async () => {
  // userContext.isAuthenticated = false, message.body = 'bonjour'
  await controller.processMessage(message); // point d'entrée public existant du contrôleur
  expect(registrationHandlerService.handleRegistrationMessage).toHaveBeenCalledTimes(1);
});
```
Écrire le même test pour un message non salutation (`'1'`).

- [ ] **Step 2 : Exécuter** `npx jest src/modules/whatsapp/__tests__/bot.controller.spec.ts -t "once per unauthenticated"`. Résultat attendu : FAIL (`toHaveBeenCalledTimes(1)`, reçu 2). **Si le test passe déjà, l'hypothèse est fausse : arrêter cette tâche et le signaler.**
- [ ] **Step 3 : Implémenter.** Passer `registrationResult` à `handleRegistrationFlow` aux deux sites d'appel, et supprimer l'appel interne au service.
- [ ] **Step 4 : Exécuter** `npx jest src/modules/whatsapp`. Résultat attendu : PASS. Si des tests existants dépendaient du double appel, les corriger et le noter dans le compte rendu.
- [ ] **Step 5 : Point de contrôle** : `git diff` relu, pas de commit.

---

### Task 1 : Normalisation des numéros de téléphone

**Files :**
- Create : `src/shared/phone/phone-number.ts`
- Create : `src/shared/phone/__tests__/phone-number.spec.ts`
- Modify : `src/modules/auth/auth.service.ts` (`cleanPhoneNumber`, ligne ~781 ; constructeur)
- Modify : `src/config/configuration-validator.service.ts` (validation de `DEFAULT_PHONE_REGION`)
- Modify : `.env.example` (ajouter `DEFAULT_PHONE_REGION=CI`)
- Modify : `package.json` (`npm install libphonenumber-js`)

**Interfaces :**
- Produces :
  - `export class InvalidPhoneNumberError extends Error`
  - `export function normalizePhoneNumber(raw: string, defaultRegion: string): string` : retire `whatsapp:`, les espaces, tirets, points et parenthèses. Si la saisie commence par `+` ou `00`, renvoie `'+' + chiffres` **sans** revalider. Sinon, `parsePhoneNumberFromString(digits, defaultRegion)`, exige `isPossible()` et renvoie `.number` (E.164). En cas d'échec, lève `InvalidPhoneNumberError`.
  - `export function regionOfPhoneNumber(e164: string): string | null` : `parsePhoneNumberFromString(e164)?.country ?? null`.

- [ ] **Step 1 : Écrire les tests**

```ts
describe('normalizePhoneNumber', () => {
  it('formats a 10-digit Ivorian local number', () =>
    expect(normalizePhoneNumber('07 07 12 34 56', 'CI')).toBe('+2250707123456'));
  it('strips the whatsapp: prefix', () =>
    expect(normalizePhoneNumber('whatsapp:+2250707123456', 'CI')).toBe('+2250707123456'));
  it('converts 00 prefix', () =>
    expect(normalizePhoneNumber('002250707123456', 'CI')).toBe('+2250707123456'));
  it('keeps_existing_international_numbers_untouched', () =>
    expect(normalizePhoneNumber('+226123456789', 'CI')).toBe('+226123456789'));
  it('rejects an impossible local number', () =>
    expect(() => normalizePhoneNumber('123', 'CI')).toThrow(InvalidPhoneNumberError));
});
describe('regionOfPhoneNumber', () => {
  it('detects CI', () => expect(regionOfPhoneNumber('+2250707123456')).toBe('CI'));
  it('detects SN', () => expect(regionOfPhoneNumber('+221771234567')).toBe('SN'));
  it('returns null for garbage', () => expect(regionOfPhoneNumber('+999')).toBeNull());
});
```
Ajouter dans `src/modules/auth/__tests__/auth.service.spec.ts` : `sendOTP('0707123456')` crée la session OTP avec `+2250707123456`.

- [ ] **Step 2 : Exécuter** `npx jest src/shared/phone src/modules/auth/__tests__/auth.service.spec.ts`. Résultat attendu : FAIL (module introuvable).
- [ ] **Step 3 : Implémenter** les deux fonctions. `AuthService.cleanPhoneNumber` délègue à `normalizePhoneNumber(raw, this.defaultPhoneRegion)` et convertit `InvalidPhoneNumberError` en `BadRequestException('INVALID_PHONE_NUMBER')`. `defaultPhoneRegion` vient de `configService.get('DEFAULT_PHONE_REGION') ?? 'CI'`. Le validateur de configuration rejette une valeur pour laquelle `isSupportedCountry()` est faux.
- [ ] **Step 4 : Exécuter** `npx jest src/shared/phone src/modules/auth`. Résultat attendu : PASS.
- [ ] **Step 5 : Point de contrôle** : `git diff` relu, plus `npm audit --omit=dev` sans vulnérabilité sur `libphonenumber-js`.

---

### Task 2 : Module `country`, lecture et liste d'attente

**Files :**
- Create : `src/modules/country/country.module.ts`
- Create : `src/modules/country/country.types.ts`
- Create : `src/modules/country/entities/country.entity.ts`
- Create : `src/modules/country/entities/country-waitlist-entry.entity.ts`
- Create : `src/modules/country/country.service.ts`
- Create : `src/modules/country/__tests__/country.service.spec.ts`
- Create : `src/migrations/1772070000000-CreateCountriesAndWaitlist.ts`
- Modify : `src/config/database.config.ts`, `src/config/data-source.ts` (enregistrer les 2 entités)
- Modify : `src/app.module.ts` (importer `CountryModule`)

**Interfaces :**
- Produces :
  - `country.types.ts` : `export type CountryStatus = 'waitlist' | 'live' | 'paused'` ; `export const SUPPORTED_BOT_LANGUAGES = ['fr'] as const` ; `export type SignupAvailability = { status: 'live'; country: Country } | { status: 'waitlist' | 'paused'; countryCode: string | null; countryName: string | null }`.
  - Entité `Country` (table `countries`) : `code` (PK `char(2)`), `name` (`varchar(100)`), `status` (`varchar(20)`, défaut `'waitlist'`), `currency` (`char(3)`), `timezone` (`varchar(50)`), `locale` (`varchar(10)`), `launchedAt` (`timestamptz` nullable, colonne `launched_at`), `updatedBy` (`varchar(100)` nullable, colonne `updated_by`), `createdAt`, `updatedAt`.
  - Entité `CountryWaitlistEntry` (table `country_waitlist`) : `id` (uuid), `phoneNumber` (`varchar(20)`, **unique**, colonne `phone_number`), `countryCode` (`char(2)` nullable, colonne `country_code`, indexé), `createdAt`.
  - `CountryService` (exporté par `CountryModule`) :
    - `getSignupAvailability(countryCode: string | null): Promise<SignupAvailability>`
    - `listLiveCountries(): Promise<Country[]>`, trié par `name`
    - `getLiveCountryOrThrow(code: string): Promise<Country>`, qui lève `ForbiddenException('COUNTRY_NOT_OPEN')`
    - `addToWaitlist(phoneNumber: string, countryCode: string | null): Promise<void>`, idempotent (`ON CONFLICT (phone_number) DO NOTHING`)
    - `removeFromWaitlist(phoneNumber: string): Promise<boolean>`
    - `getDisplayName(code: string | null): string | null` : le nom en base, sinon `new Intl.DisplayNames(['fr'], { type: 'region' }).of(code)`, sinon `null`.
- La migration crée les deux tables et insère `('CI', 'Côte d''Ivoire', 'live', 'XOF', 'Africa/Abidjan', 'fr-CI', now())` pour `launched_at`. Son `down` supprime les deux tables.

- [ ] **Step 1 : Écrire les tests** (repository mocké, comme dans `rules-engine.service.spec.ts`) :
  - `getSignupAvailability('CI')` avec une ligne `live` → `{ status: 'live', country }`
  - `getSignupAvailability('SN')` sans ligne → `{ status: 'waitlist', countryCode: 'SN', countryName: 'Sénégal' }`
  - `getSignupAvailability(null)` → `{ status: 'waitlist', countryCode: null, countryName: null }`
  - ligne `paused` → `status: 'paused'`
  - `getLiveCountryOrThrow('SN')` lève `ForbiddenException`
  - `addToWaitlist` appelé deux fois avec le même numéro ne lève pas d'erreur
  - `removeFromWaitlist` renvoie `false` quand rien n'est supprimé
- [ ] **Step 2 : Exécuter** `npx jest src/modules/country`. Résultat attendu : FAIL.
- [ ] **Step 3 : Implémenter** les entités, le service, le module et la migration.
- [ ] **Step 4 : Exécuter** `npx jest src/modules/country`. Résultat attendu : PASS. Puis `npm run migration:run` **sur la base locale Docker uniquement** : les tables sont créées et CI est en `live`.
- [ ] **Step 5 : Point de contrôle** : `git diff` relu.

---

### Task 3 : API admin des pays

**Files :**
- Create : `src/modules/country/dto/create-country.dto.ts`
- Create : `src/modules/country/dto/update-country.dto.ts`
- Create : `src/modules/country/country-admin.service.ts`
- Create : `src/modules/country/country-admin.controller.ts`
- Create : `src/modules/country/__tests__/country-admin.service.spec.ts`
- Modify : `src/modules/country/country.module.ts`

**Interfaces :**
- Consumes : `Country`, `CountryWaitlistEntry`, `SUPPORTED_BOT_LANGUAGES` (tâche 2) ; `ServiceTokenGuard` (`src/modules/auth/guards/service-token.guard.ts`, qui ne dépend que de `ConfigService`, global).
- Produces :
  - `CreateCountryDto` : `code`, `name` (1–100 caractères), `currency`, `timezone`, `locale`, `status?` (défaut `waitlist`), `updatedBy` (1–100 caractères, obligatoire). Validations selon les Global Constraints, avec `@IsIn(Intl.supportedValuesOf(...))` et un validateur personnalisé `isSupportedCountry`.
  - `UpdateCountryDto` : tous les champs optionnels sauf `code` (absent) et `updatedBy` (obligatoire).
  - `CountryAdminView` : `{ code; name; status; currency: string | null; timezone: string | null; locale: string | null; configured: boolean; waitlistCount: number; launchedAt: Date | null; updatedBy: string | null; updatedAt: Date | null }`
  - `CountryAdminService.list(): Promise<CountryAdminView[]>` : les pays configurés, **plus** les codes présents seulement dans la liste d'attente (`configured: false`, champs de configuration à `null`, `name` venant de `getDisplayName`). Trié par `waitlistCount` décroissant, puis par `name`.
  - `CountryAdminService.create(dto): Promise<Country>` : `ConflictException('COUNTRY_ALREADY_EXISTS')`.
  - `CountryAdminService.update(code, dto): Promise<Country>` : `NotFoundException('COUNTRY_NOT_FOUND')`. Si le statut résultant est `live` et que la langue de la locale résultante n'est pas dans `SUPPORTED_BOT_LANGUAGES`, lève `UnprocessableEntityException('UNSUPPORTED_BOT_LANGUAGE')`. Au premier passage en `live`, renseigne `launchedAt`. Chaque changement de statut produit un log structuré `{ event: 'country.status_changed', code, from, to, updatedBy }`.
  - Routes (`@Controller('admin/countries')`, `@UseGuards(ServiceTokenGuard)`) : `GET /admin/countries`, `POST /admin/countries`, `PATCH /admin/countries/:code`. Le paramètre `code` est mis en majuscules et doit respecter `^[A-Z]{2}$`. Pas de route DELETE : des entreprises référencent ces pays.

- [ ] **Step 1 : Écrire les tests**
  - `list` fusionne `[CI live]` avec la liste d'attente `{SN: 12, CI: 0}` → SN en premier, `configured: false`, `waitlistCount: 12`
  - `update('SN', { status: 'live', locale: 'en-SN', updatedBy: 'admin' })` lève `UnprocessableEntityException`
  - `update('SN', { status: 'live', updatedBy: 'admin' })` sur une ligne `fr-SN` sans `launchedAt` renseigne `launchedAt`
  - un second passage en `live` après `paused` ne modifie pas `launchedAt`
  - `create` d'un code existant lève `ConflictException`
  - validation du DTO (`validate()` de class-validator) : `currency: 'ABC'` → erreur ; `timezone: 'Africa/Atlantis'` → erreur ; `code: 'XX'` → erreur
- [ ] **Step 2 : Exécuter** `npx jest src/modules/country`. Résultat attendu : FAIL.
- [ ] **Step 3 : Implémenter.**
- [ ] **Step 4 : Exécuter** `npx jest src/modules/country`. Résultat attendu : PASS. Puis, en local : `curl -H "Authorization: Bearer $SERVICE_TOKEN" localhost:9000/admin/countries` renvoie CI.
- [ ] **Step 5 : Point de contrôle** : `git diff` relu.

---

### Task 4 : Contrôle du pays à la création d'entreprise (serveur)

**Files :**
- Modify : `src/modules/auth/auth.service.ts` (`createBusinessWithOwner` ~582, `registerBusinessOwner` ~171, `registerUser` ~346)
- Modify : `src/modules/auth/auth.module.ts` (importer `CountryModule`)
- Test : `src/modules/auth/__tests__/auth.service.business-creation.spec.ts`

**Interfaces :**
- Consumes : `CountryService.getLiveCountryOrThrow`, `regionOfPhoneNumber`.
- Produces : `private async resolveSignupCountry(phoneNumber: string, requestedCountry?: string): Promise<Country>`. Prend `requestedCountry`, sinon la région du téléphone. Sans aucun des deux : `BadRequestException('COUNTRY_REQUIRED')`. Sinon délègue à `getLiveCountryOrThrow`. Les trois méthodes l'appellent et renseignent `business.country`, `business.currency` et `business.timezone` depuis le `Country` obtenu. Les valeurs `'XOF'` et `'Africa/Dakar'` codées en dur disparaissent de ces trois méthodes.

- [ ] **Step 1 : Écrire les tests**
  - `createBusinessWithOwner({ phoneNumber: '+2250707123456', ... })` avec CI `live` (XOF, Africa/Abidjan) → l'entreprise est enregistrée avec `country: 'CI'`, `currency: 'XOF'`, `timezone: 'Africa/Abidjan'`
  - avec `country: 'CI'` explicite et un numéro `+33…` → succès, `country: 'CI'`
  - `+221…` sans pays explicite, SN non ouvert → `ForbiddenException`, et `businessRepository.save` jamais appelé
  - `registerBusinessOwner` avec un numéro SN → `ForbiddenException`
- [ ] **Step 2 : Exécuter** `npx jest src/modules/auth`. Résultat attendu : FAIL.
- [ ] **Step 3 : Implémenter.** Mettre à jour les fixtures `+226…` des specs existantes qui créent une entreprise : soit en mockant BF `live`, soit en passant à des numéros CI.
- [ ] **Step 4 : Exécuter** `npx jest src/modules/auth`. Résultat attendu : PASS.
- [ ] **Step 5 : Point de contrôle** : `git diff` relu.

---

### Task 5 : Flux d'inscription WhatsApp (question du pays, liste d'attente, RETIRER)

**Files :**
- Modify : `src/modules/whatsapp/services/conversation-state.service.ts` (`RegistrationState`)
- Modify : `src/modules/whatsapp/services/registration-handler.service.ts`
- Modify : `src/modules/whatsapp/whatsapp.module.ts` (importer `CountryModule`)
- Test : `src/modules/whatsapp/__tests__/registration-country.spec.ts` (nouveau)

**Interfaces :**
- Consumes : `CountryService` (tâche 2), `regionOfPhoneNumber` (tâche 1), `ForbiddenException('COUNTRY_NOT_OPEN')` levée par `createBusinessWithOwner` (tâche 4).
- Produces :
  - `RegistrationState.step` gagne la valeur `'country_confirmation'`. Nouveaux champs : `resumeStep?: 'business_info' | 'merchant_business_name'` et `offeredCountryCodes?: string[]`.
  - `private async ensureCountryForOwner(phoneNumber: string, resumeStep: 'business_info' | 'merchant_business_name'): Promise<{ proceed: true } | { proceed: false; response: RegistrationResponse }>` :
    - si le pays du téléphone est `live`, met `country` dans l'état et renvoie `proceed: true` ;
    - sinon, s'il existe au moins un pays `live`, passe à l'étape `country_confirmation` et pose la question ;
    - sinon, ajoute le numéro à la liste d'attente et renvoie le message de liste d'attente ou de pause.
  - Appels de `ensureCountryForOwner` : dans `handleTypeSelection` (branche propriétaire, avant de passer à `business_info`) et dans `handleMerchantOnboardingStart` (cas sans conflit, avant `merchant_business_name`).
  - `private async handleCountryConfirmation(phoneNumber, message, state): Promise<RegistrationResponse>`, branché dans le `switch` de `continueRegistrationFlow` :
    - `1..n` → `country` = code choisi, puis reprise sur `resumeStep` avec le message habituel de cette étape ;
    - `0` → liste d'attente (pays du téléphone), message de liste d'attente ou de pause, et fin de l'inscription ;
    - autre réponse → répète la question sans changer d'étape.
  - Les deux appels à `createBusinessWithOwner` (lignes ~594 et ~1525) passent `country: state.country`. Une `ForbiddenException('COUNTRY_NOT_OPEN')` y est convertie en message de pause, avec ajout en liste d'attente et nettoyage de l'état.
  - Dans `handleRegistrationMessage`, **avant** la lecture de l'état : si le message normalisé vaut `retirer` et que `removeFromWaitlist` renvoie `true`, répondre avec le message de confirmation et `nextStep: 'waitlist_removed'`.
- Textes exacts (`{name}` = `countryName`). Quand `countryName` vaut `null`, la parenthèse disparaît.

```
🌍 Bambu est disponible pour l'instant en :
1. Côte d'Ivoire

Votre commerce est-il situé dans l'un de ces pays ?
Répondez avec le numéro, ou 0 si votre commerce est ailleurs.
```
```
🌍 Bambu n'est pas encore disponible dans votre pays ({name}).

Nous avons noté votre numéro et nous vous préviendrons dès l'ouverture.

🔒 Votre numéro sert uniquement à vous prévenir. Tapez RETIRER pour que nous le supprimions.
```
```
⏸️ Les nouvelles inscriptions sont temporairement suspendues dans votre pays ({name}).

Nous avons noté votre numéro et nous vous préviendrons dès la reprise.

🔒 Votre numéro sert uniquement à vous prévenir. Tapez RETIRER pour que nous le supprimions.
```
```
✅ Votre numéro a été supprimé de notre liste d'attente.
```

- [ ] **Step 1 : Écrire les tests** (`CountryService` et `AuthService` mockés, `ConversationStateService` réel) :
  - `ivorian_number_skips_country_question` : `+225…`, choix « 1 » (propriétaire) → `nextStep: 'business_info'`, état `country: 'CI'`
  - `foreign_sim_can_choose_live_country` : `+33…`, « 1 » → `country_confirmation`, puis « 1 » → `business_info` avec `country: 'CI'`
  - `choosing_zero_adds_to_waitlist` : `+221…`, « 1 », puis « 0 » → `addToWaitlist('+221…', 'SN')`, le message contient `(Sénégal)`, `completed: true`
  - `invalid_country_choice_repeats_question` : « 2 » puis « abc » → toujours `country_confirmation`
  - `country_paused_during_flow_returns_paused_message` : `createBusinessWithOwner` lève `ForbiddenException('COUNTRY_NOT_OPEN')` à la confirmation → message de pause, `addToWaitlist` appelé, état effacé
  - `retirer_removes_from_waitlist` : `removeFromWaitlist` renvoie `true` → message de confirmation, `nextStep: 'waitlist_removed'`
  - `employee_path_has_no_country_check` : `+221…`, « 2 » → `employee_info`, `getSignupAvailability` jamais appelé
  - le flux marchand avec `+225…` atteint `merchant_business_name` sans question de pays
- [ ] **Step 2 : Exécuter** `npx jest src/modules/whatsapp/__tests__/registration-country.spec.ts`. Résultat attendu : FAIL.
- [ ] **Step 3 : Implémenter.**
- [ ] **Step 4 : Exécuter** `npx jest src/modules/whatsapp`. Résultat attendu : PASS. Puis `npm run test:cov` : couverture ≥ 80 % (règle du dépôt).
- [ ] **Step 5 : Point de contrôle** : `git diff` relu, plus un test manuel avec `launch-simulator.sh` (un numéro `+225`, un `+221`).

---

### Task 6 : Portail admin, routes proxy des pays (dépôt `bambu-admin-portal`)

**Files :**
- Create : `src/app/api/backend/countries/route.ts` (GET, POST)
- Create : `src/app/api/backend/countries/[code]/route.ts` (PATCH)
- Create : `__tests__/api/countries-route.test.ts`

**Interfaces :**
- Consumes : `GET/POST /admin/countries` et `PATCH /admin/countries/:code` (tâche 3) ; `requireAuth` (`src/lib/auth-helpers`), `getBackendServiceToken` (`src/lib/backend-auth`), `validateCsrfToken` (`src/lib/csrf`).
- Produces : `GET /api/backend/countries` → `CountryAdminView[]` ; `POST /api/backend/countries` ; `PATCH /api/backend/countries/[code]`. Reprendre le modèle de `src/app/api/backend/businesses/[id]/block-users/route.ts`, avec deux différences :
  - POST et PATCH appellent `validateCsrfToken(request)` et renvoient 403 en cas d'échec ;
  - `updatedBy` est **toujours** remplacé côté serveur par le nom de l'admin connecté (tiré de `requireAuth()`). Une valeur envoyée par le client est ignorée.
  - Les codes de statut et le `message` du backend (`UNSUPPORTED_BOT_LANGUAGE`, `COUNTRY_ALREADY_EXISTS`…) sont transmis tels quels au client.

- [ ] **Step 1 : Écrire les tests** (`fetch` et les helpers mockés) :
  - PATCH sans CSRF valide → 403, `fetch` jamais appelé
  - PATCH avec `updatedBy: 'pirate'` → le corps envoyé au backend contient `updatedBy` = l'utilisateur authentifié
  - réponse backend 422 `UNSUPPORTED_BOT_LANGUAGE` → le client reçoit 422 avec ce message
- [ ] **Step 2 : Exécuter** `npx jest __tests__/api/countries-route.test.ts`. Résultat attendu : FAIL.
- [ ] **Step 3 : Implémenter.**
- [ ] **Step 4 : Exécuter** `npx jest`. Résultat attendu : PASS.
- [ ] **Step 5 : Point de contrôle** : `git diff` relu.

---

### Task 7 : Portail admin, écran « Pays »

**Files :**
- Create : `src/app/admin/countries/page.tsx`
- Create : `src/components/admin/CountryTable.tsx`
- Create : `src/components/admin/CountryForm.tsx`
- Modify : `src/components/admin/AdminSidebar.tsx` (ajouter `{ label: 'Pays', path: '/admin/countries', icon: '🌍' }` après « Entreprises »)
- Test : `__tests__/components/CountryTable.test.tsx`

**Interfaces :**
- Consumes : les routes de la tâche 6. Le jeton CSRF est lu comme dans les écrans existants (`getCsrfToken`).
- Produces :
  - Tableau des pays, avec les colonnes : Pays, Statut (badge), Devise, Fuseau, Locale, Liste d'attente, Ouvert le, Modifié par.
  - Pour chaque ligne configurée, les actions suivantes, chacune derrière une boîte de confirmation qui nomme le pays et l'effet :
    - « Ouvrir » (`waitlist` → `live`)
    - « Mettre en pause » (`live` → `paused`)
    - « Rouvrir » (`paused` → `live`)
    - « Modifier »
  - Une ligne `configured: false` propose « Configurer », qui ouvre `CountryForm` prérempli avec `code` et `name`.
  - `CountryForm` utilise des listes déroulantes alimentées par `Intl.supportedValuesOf('currency')` et `Intl.supportedValuesOf('timeZone')`, ce qui évite les fautes de frappe. L'erreur `UNSUPPORTED_BOT_LANGUAGE` s'affiche ainsi : « Le bot ne parle pas encore cette langue : impossible d'ouvrir ce pays. »
  - Texte fixe sous le bouton « Mettre en pause » : « Les commerçants déjà inscrits gardent leur accès. Seules les nouvelles inscriptions sont bloquées. »
  - Avertissement affiché dans le formulaire quand le fuseau choisi n'est pas à UTC+0 : « Les notifications automatiques partiront avec un décalage tant que leur planification n'est pas adaptée à ce fuseau. »

- [ ] **Step 1 : Écrire les tests** (`CountryTable`) :
  - une ligne `waitlist` configurée affiche « Ouvrir »
  - une ligne `live` affiche « Mettre en pause »
  - une ligne `configured: false` affiche « Configurer » et le compteur de liste d'attente
  - un clic sur « Ouvrir » sans confirmation n'appelle pas `onStatusChange`
- [ ] **Step 2 : Exécuter** `npx jest __tests__/components/CountryTable.test.tsx`. Résultat attendu : FAIL.
- [ ] **Step 3 : Implémenter.**
- [ ] **Step 4 : Exécuter** `npx jest && npm run build`. Résultat attendu : PASS, build OK.
- [ ] **Step 5 : Point de contrôle** : `git diff` relu, plus un test manuel (portail local sur le backend local) : mettre CI en pause, vérifier dans le simulateur qu'un `+225` reçoit le message de pause, puis rouvrir.

---

## Hors périmètre (plans séparés)

- Crons de notifications par fuseau horaire : prérequis avant d'ouvrir un pays UTC+1.
- Remplacement des 26 « FCFA » codés en dur et des 7 `formatCurrency` dupliqués : prérequis avant d'ouvrir un pays hors franc CFA.
- Notification de la liste d'attente à l'ouverture d'un pays (templates WhatsApp).
- Placeholder `+226` de l'application mobile (`AuthScreen`, `JoinBusinessScreen`, `RegisterBusinessScreen`) à remplacer par `+225`.
