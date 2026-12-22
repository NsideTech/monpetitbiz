# Bambu — Stratégie de lancement en Côte d’Ivoire

**Synthèse stratégique et plan d’action** | 6 décembre 2026 | Version 1.0

## 1. Décision recommandée

Poursuivre Bambu, mais arrêter de le considérer comme un simple logiciel de gestion accessible sur WhatsApp. L’objectif est de construire un écosystème d’accompagnement des micro-entrepreneurs : enregistrer leur activité, les aider à améliorer leurs pratiques de gestion et leur permettre, lorsqu’ils le souhaitent, de constituer un dossier financier exploitable par des institutions habilitées.

La concurrence, notamment WariChat, est réelle. Elle invalide l’hypothèse selon laquelle WhatsApp suffirait à différencier le produit. Elle ne démontre pas pour autant que le marché ivoirien est saturé. Avant un investissement important, nous devons valider les besoins sur le terrain, la capacité de distribution et la disposition à payer des commerçants ou des institutions partenaires.

**Décision à court terme :** investir dans un cycle de validation de 30 jours, puis poursuivre un pilote de gestion et d’éducation financière si les résultats sont probants. Ne pas développer de score de crédit décisionnel ni lancer une offre réglementée de paiement avant validation juridique et partenariat approprié.

## 2. Vision de l’écosystème

Les quatre noms ci-dessous sont des propositions de travail, non des marques définitives.

| Pilier | Objet | Résultat pour le bénéficiaire |
|---|---|---|
| Bambu Gestion | Ventes, dépenses, stocks, créances, dettes, employés | L’activité quotidienne est enregistrée simplement |
| Bambu Insights | Indicateurs financiers et de qualité des données, diagnostic explicable | Le commerçant comprend sa situation et les informations manquantes |
| Bambu Academy | Micro-formations contextualisées et accompagnement | Les compétences de gestion progressent |
| Bambu Finance | Dossier financier, transmission volontaire, partenariat bancaire | L’entrepreneur peut mieux documenter une demande de financement |

Le parcours cible est : **gestion → diagnostic → formation → mise en pratique → suivi des progrès → dossier financier volontaire → étude par un partenaire financier**. L’accès aux fonctions de gestion ne doit pas dépendre de l’acceptation d’un partage bancaire ou de la participation à une formation.

### Exemple de parcours

Une commerçante constate que des ventes à crédit restent impayées. Le produit lui explique la différence entre vente et encaissement, lui propose une courte formation de gestion des créances et lui permet de suivre les paiements. Après plusieurs mois, elle peut choisir d’exporter ses chiffres et ses justificatifs pour présenter une demande de financement. La banque réalise sa propre analyse et demeure responsable de la décision.

## 3. État du produit et concurrence

### Patrimoine technique

Le dépôt contient un backend NestJS/TypeScript, PostgreSQL/TypeORM, une intégration WhatsApp Twilio/Meta, un chatbot à règles, une application React Native/Expo, des APIs de tableau de bord, des services de transactions, stocks multi-unités, créances, dettes, rapports, facturation interne et notifications. Il comprend une suite de tests. Il ne s’agit pas d’une validation de fonctionnement en production.

Le moteur de notifications existant (`src/modules/notification/services/rules-engine.service.ts`) détecte déjà l’absence de ventes enregistrées, une baisse d’activité apparente, l’atteinte d’un objectif et la régularité de saisie. Il offre une base pour des recommandations pédagogiques non intrusives, sans devoir réécrire le cœur de gestion.

### Cartographie concurrentielle

| Solution | Offre publique | Tarif indicatif affiché | Implication |
|---|---|---|---|
| [WariChat](https://warichat.com/) | Gestion directement dans WhatsApp, audio, stock, rapports, offre pour microfinance | 5 000 / 15 000 / 40 000 FCFA par mois | Concurrent direct, même sur l’ambition financière |
| [Keiwa](https://keiwa.co/nos-offres) | Comptabilité simplifiée, créances, stock, rapports et fournisseurs | Gratuit ; Premium 3 000 FCFA/mois | Acteur ivoirien historique ; référence tarifaire |
| [MonCarnet](https://www.moncarnet.ci/) | Cahier commercial, caisse, crédits clients, mode hors connexion | Gratuit ; 5 000 / 10 000 FCFA par mois | Concurrent de proximité, hors ligne déjà annoncé |
| [Tantie par Tonty](https://tonty.app/) | Assistant vocal de gestion en français et dioula | Gratuit annoncé | Pression sur l’accessibilité et la tarification |
| [NovaSell](https://www.novasell-ai.com/) | CRM, caisse, WhatsApp Business, Mobile Money | Recharge dès 5 000 FCFA | Modèle économique à l’usage et commerce connecté |
| [GestIA](https://gestia.ci/), [EasyBusiness](https://easybusiness.ci/), [Milele](https://www.milele.ci/) | Gestion plus complète, facturation, caisse et/ou chatbot | Selon offre | Concurrence sur les entreprises plus structurées et la conformité |

Les fonctions et prix sont des déclarations publiques des éditeurs consultées lors de la discussion (5–6 décembre 2026). Aucun test comparatif pratique ni vérification de leurs agréments n’a encore été réalisé. WariChat affiche une application Android avec 100+ téléchargements dans la dernière fiche consultée et peu d’avis iOS ; ces chiffres ne mesurent pas les utilisateurs WhatsApp. Sa couverture ivoirienne est annoncée sur les stores mais pas dans la liste des marchés actifs de sa FAQ. Son adoption réelle en Côte d’Ivoire reste à établir.

### Positionnement à tester

- **Segment initial :** boutiques et dépôts de boissons à Abidjan, avec priorité aux activités achetant en gros et vendant au détail.
- **Proposition :** une gestion quotidienne simple qui débouche sur des conseils et formations utiles, et sur un dossier d’activité réutilisable par l’entrepreneur.
- **Hypothèses de différenciation :** conversions d’unités, gestion de créances, pertinence des conseils pédagogiques, adaptation locale et capacité à distribuer via des partenaires.
- **À éviter :** compétition sur la quantité de fonctionnalités, baisse des prix à perte, promesse d’obtention d’un crédit ou affirmation non vérifiée d’exclusivité.

## 4. Conformité pour le marché ivoirien

### Facturation et fiscalité

La réforme FNE/RNE issue de la loi de finances 2025 prévoit la facturation normalisée électronique, via les outils officiels, l’API autorisée ou les terminaux selon le régime applicable. La DGI a publié des procédures d’agrément des éditeurs/intégrateurs et des rappels de conformité en 2026.

Le code actuel génère des références internes et contient un calcul de taxe à zéro ; le PDF de facture côté backend reste un TODO. Une facture interne ou un reçu de Bambu ne doit pas être présenté comme un document fiscal normalisé. Pour un pilote de gestion, les entreprises doivent continuer d’utiliser les dispositifs autorisés correspondant à leurs obligations fiscales.

**Actions :** déterminer les règles pour TCE, TEE, RME, RSI et RNI ; faire confirmer le traitement applicable à chaque segment, notamment les modalités TCE/TERNE ; ajouter un profil fiscal lorsque nécessaire ; choisir un intégrateur agréé ou engager l’agrément propre ; prévoir certification, références officielles, avoirs, archivage, rapprochement et prévention des doublons. Aucun statut « certifié DGI » avant autorisation et validation effectives.

### Données personnelles et hébergement

La loi n° 2013-450 du 19 juin 2013 et l’Autorité de protection (ARTCI) imposent des formalités adaptées au traitement envisagé. Les numéros de téléphone, noms, données financières et conversations sont concernés. Les transferts hors de l’espace CEDEAO nécessitent une attention particulière ; les pays de traitement effectifs des prestataires doivent être identifiés (Vercel, stockage, base de données, Twilio, Meta et futurs fournisseurs d’IA).

**Actions avant traitement en production :** inventaire des données et finalités, distinction responsable/sous-traitant, formalités préalables appropriées, autorisations de transfert lorsque requises, politique de confidentialité, contrats, contrôle des accès, sauvegarde, rétention, droit de rectification et procédure d’exercice des droits. Pour le pilote technique, utiliser uniquement des données fictives tant que les formalités applicables ne sont pas réglées.

### Comptabilité et formation

Le SYSCOHADA et son système minimal de trésorerie s’appliquent aux entités selon les conditions prévues. Co-construire les journaux, exports et contenus pédagogiques avec un comptable ivoirien. Ne pas présenter un simple solde ventes moins dépenses comme un bénéfice comptable certifié. Séparer ventes, encaissements, décaissements, coût des marchandises, marge et trésorerie.

### Crédit et paiements

L’UMOA encadre les services de paiement (instruction BCEAO n° 001-01-2024) et les Bureaux d’information sur le crédit (BIC). Le partage réglementé des informations de crédit fait intervenir des règles spécifiques de consentement et de confidentialité. L’article 25 de la loi ivoirienne sur les données personnelles encadre aussi les décisions fondées exclusivement sur certains traitements automatisés de profilage.

- Enregistrer un règlement réalisé par Mobile Money est distinct de fournir un service de paiement. Pour ce dernier, retenir un partenaire habilité et valider le périmètre juridique.
- Commencer par un dossier financier consultable et exportable par son titulaire, en distinguant données déclarées et vérifiées. Aucun accès bancaire par défaut.
- Ne pas produire de note de solvabilité à partir du simple comportement numérique, de la fréquence d’utilisation de l’application, de la langue, de la localisation fine, du suivi des formations ou de données sans rapport avec la capacité de remboursement. Les informations manquantes ne prouvent pas une mauvaise solvabilité.
- Toute future évaluation du risque nécessite un partenaire habilité, une qualification réglementaire (y compris au regard du régime BIC), des données pertinentes et vérifiées, une validation de la méthode, des contrôles d’équité et de qualité, une information intelligible, un mécanisme de correction et une supervision humaine. Le partenaire financier décide du crédit.

### Implantation et contrats

Étudier la structure locale (SARL/SAS ou autre forme adaptée) avec le CEPICI, l’immatriculation RCCM, le régime fiscal, les obligations sociales, les CGU/CGV, la protection de la marque et les obligations du commerce électronique (loi n° 2013-546). Les partenaires et le conseil juridique local valideront le périmètre exact avant le lancement.

## 5. Backlog priorisé

| Priorité | Lot | Critère de sortie |
|---|---|---|
| P0 | Localisation ivoirienne | Création d’entreprise CIV, XOF, Africa/Abidjan, téléphone +225 à 10 chiffres ; test OTP et parcours mobile/WhatsApp |
| P0 | Fiabilisation du cœur | Ventes, stock multi-unités, crédits et remboursements cohérents ; absence de doublons et contrôle multi-entreprises ; scénario de restauration vérifié |
| P0 | Gouvernance des données | Cartographie, finalités et permissions approuvées ; formalités et protections applicables avant pilote réel |
| P0 | Délimitation fiscale | Reçus internes clairement distingués de FNE/RNE ; procédure conforme validée par DGI/partenaire |
| P1 | Academy MVP | Catalogue de cinq contenus, recommandations explicables, progression et désactivation volontaire |
| P1 | Qualité et export | Dossier financier descriptif, sources et limites des données, exports validés avec un comptable |
| P1 | Continuité de service | Gestion des erreurs réseau, synchronisation sûre, rappels compatibles avec les règles WhatsApp |
| P2 | FNE intégrée | Agrément/autorisation ou partenaire, tests de certification et rapprochement ; prérequis avant commercialisation fiscale intégrée |
| P2 | Voix et langues locales | Prototype français/dioula évalué avec commerçants ; confirmations avant saisie financière |
| P2 | Abonnements et paiements | Offre validée sur le terrain, coûts de messagerie/support mesurés, paiement via prestataire habilité |
| P3 | Financement | Partenariat formalisé, partage volontaire et piste d’audit ; étude de risque séparée et validée |

## 6. Premier cycle de validation — 30 jours

Le calendrier débute à J0, date de démarrage convenue. Les cibles sont des hypothèses de validation, non des résultats acquis.

| Période | Responsable proposé | Action et livrable |
|---|---|---|
| J1–J7 | Fondateur + commercial terrain | Tester les principales solutions avec des entreprises fictives ; relever prix, fluidité, conversions d’unités, crédits, hors ligne, formation et conformité annoncée ; livrer un benchmark reproductible |
| J1–J14 | Fondateur + interlocuteur local | Interroger 20 commerçants de deux segments ; 5 observations du processus de vente et de caisse ; identifier les problèmes fréquents et leurs coûts réels |
| J1–J14 | Fondateur + conseil/comptable | Contacter DGI, ARTCI et CEPICI ; documenter les exigences, délais et choix de structure ; identifier un éditeur FNE agréé |
| J8–J21 | Développeur 2 | Livrer un MVP Academy isolé, avec données fictives et critères d’acceptation décrits à la section 8 |
| J15–J23 | Fondateur + développeur 2 | Démontrer le produit à 10 commerçants sans collecter de données réelles non autorisées ; tester les contenus et parcours |
| J24–J30 | Fondateur | Synthétiser les retours, sélectionner un segment, confirmer les ressources et décider de poursuivre, adapter ou arrêter |

### Grille de décision J30

Poursuivre si au moins 10 personnes sur 20 décrivent spontanément un problème commun suffisamment important, 6 sur 10 acceptent d’essayer le pilote, et au moins 3 expriment une disposition à payer un prix concret ou un partenaire annonce un intérêt crédible pour le financement du pilote. Il faut aussi identifier un chemin réglementaire et un moyen de recrutement terrain réalisables.

Si le problème est confirmé mais que le produit généraliste manque d’intérêt, spécialiser l’offre (dépôts de boissons, boutiques à crédit ou autre secteur identifié). Si aucune demande ni distribution crédibles ne se dégagent, mettre le projet en pause ou pivoter. Les seuils doivent guider une décision, pas être traités comme une preuve statistique sur le marché.

## 7. Plan de mise en marché après validation

| Phase | Période indicative | Livrable et condition de passage |
|---|---|---|
| Préparation | J31–J60 | Adaptation CIV, sécurité/fiabilité, Academy, formalités applicables ; pas de données réelles tant que les prérequis sont en suspens |
| Pilote | J61–J90 ou plus tard selon autorisations | 20 à 30 commerces d’un segment principal, accompagnement local, mesure de l’usage et du coût de service |
| Itération commerciale | Mois 4–6 | Corriger les frictions, valider les abonnements, partenariat fiscal si pertinent, lancer une offre ciblée |
| Partenariat institutionnel | Mois 4–9, selon capacité | Co-construire une formation et un dossier financier avec une institution de microfinance ou banque ; consentement et protocole d’évaluation |
| Finance avancée | Après données et validation | Étude de faisabilité réglementaire et méthodologique, sans engagement de lancement avant feu vert |

Indicateurs du pilote : activation (première vente), rétention à 30 jours (cible exploratoire 60 %), usage hebdomadaire (70 %), durée de saisie, taux d’erreur et doublons (objectif zéro transaction perdue/dupliquée), taux de formation volontaire achevée, utilité perçue, changement mesurable dans les pratiques, coût de support/messagerie et volonté de payer. Ne pas utiliser les indicateurs d’engagement pédagogique comme critères de solvabilité.

### Modèle économique à tester

- B2C : offre gratuite ou découverte, Essentiel autour de 2 000–3 000 FCFA/mois, Pro autour de 5 000 FCFA/mois. Prix indicatifs, à ajuster selon coût de messagerie, hébergement et support.
- B2B2C : programmes de formation financés par des associations, ONG, entreprises ou institutions ; licences institutionnelles, accompagnement et marque blanche selon contrat.
- Ne pas vendre de données personnelles ni subordonner l’accès à un service essentiel au consentement à un partage bancaire. Aucun revenu de crédit à présumer avant qualification réglementaire.

Partenaires potentiels à approcher : DGI, ARTCI, CEPICI, Côte d’Ivoire PME, comptables, organisations de commerçants, acteurs locaux de formation, banques et institutions de microfinance habilitées. La stratégie régionale d’inclusion financière BCEAO 2025–2030 constitue un point d’alignement institutionnel (éducation, financement responsable, innovation et données).

## 8. Mission à confier au deuxième développeur

**Recommandation : confier le module Bambu Academy MVP**, plutôt que le cœur WhatsApp, la facturation réglementaire ou le scoring. Il s’agit d’un lot autonome, démontrable, directement lié à la différenciation stratégique. Le fondateur conserve le contrôle du cœur gestion, de l’architecture commune, des décisions réglementaires et du terrain. Le moteur de notifications existant permet de préparer une future intégration sans modifier immédiatement la boucle de vente.

### Fiche de mission à transmettre

**Objectif :** créer une première expérience pédagogique dans l’application mobile, avec un petit catalogue et des suggestions adaptées aux données enregistrées. Livrer en deux semaines à partir d’une base stable, sans données de vrais clients, sans transmission à un tiers et sans score de crédit.

**Périmètre inclus :**

1. Prise en main : démarrage local, base de test, inventaire des APIs et conventions, exécution de la suite existante ; rapport des obstacles sans corriger le cœur hors périmètre.
2. Backend NestJS : proposer un module `academy` (catalogue, recommandations, progression), entités/migrations nécessaires ; endpoints protégés et filtrés par entreprise/utilisateur. Partager le contrat DTO/API avec le fondateur avant intégration.
3. Règles pédagogiques simples et déterministes, avec explication et garde-fous. L’absence de données doit déclencher éventuellement une question ou un conseil, jamais une conclusion péremptoire. Exemples : expliquer la différence entre ventes et recettes ; proposer une leçon sur le crédit client lorsque les créances ouvertes sont visibles ; guider la saisie des coûts pour calculer une marge. Ne pas envoyer ces éléments à une banque.
4. Écran Academy React Native : liste des contenus, recommandation avec motif, lecture d’une mini-leçon, progression (non commencée/en cours/terminée), possibilité de consulter à son rythme et de désactiver les suggestions.
5. Contenus provisoires : tenir un journal de recettes/dépenses, distinguer caisse et bénéfice, fixer son prix, suivre les impayés, gérer son stock. Le fondateur organise leur validation par un comptable ou formateur local.
6. Documentation : README du module, contrat API, migration et instructions de démo/test ; démo avec deux entreprises et comptes différents.

**Hors périmètre :** refonte de l’authentification, modification des règles de vente, refonte de l’application, envoi proactif WhatsApp en production, données de crédit, IA générative, FNE, paiement, scoring, déploiement de production. Prévoir une interface d’intégration future avec les notifications ; ne pas envoyer de messages hors de cette mission.

### Livrables sur dix jours ouvrés

| Jour | Livrable | Validation |
|---|---|---|
| J1–J2 | Setup, état des tests, contrat API et maquette fonctionnelle | Revue fondateur, accord sur le périmètre |
| J3–J5 | Module catalogue, progression, fixtures et règles | Tests unitaires et migration testée sur base locale |
| J6–J8 | Écran mobile et intégration API | Démonstration sur simulateur, parcours complet |
| J9–J10 | Tests d’isolation et de permission, documentation, PR | Revue de code et critères d’acceptation |

### Critères d’acceptation

- Un utilisateur authentifié peut consulter les cinq leçons et marquer sa progression ; un nouvel utilisateur sans historique peut parcourir le catalogue.
- Une recommandation peut être expliquée par les données enregistrées ; les données insuffisantes ne provoquent pas de jugement sur le commerçant.
- La progression et les recommandations d’une entreprise ne sont jamais visibles par une autre. Les tests couvrent les accès autorisés et refusés.
- La désactivation des suggestions est respectée et la consultation volontaire reste accessible.
- Les tests Academy passent ; les régressions existantes sont identifiées et la PR ne modifie pas la logique de transaction, stock ou authentification hors contrat convenu.
- Démo locale, guide de lancement, migrations et tests fournis ; aucune donnée de production, aucun secret ou jeton dans Git, aucun envoi externe automatique.

### Organisation du travail

Le dépôt `develop` contient déjà des modifications locales non commitées sur l’onboarding, l’environnement et les migrations (constaté le 6 décembre 2026). Avant de partager le travail, le fondateur doit stabiliser ou isoler ces changements, sans les écraser. Le développeur 2 part ensuite d’un commit de référence partagé, sur une branche dédiée telle que `feature/academy-mvp` dans son propre environnement. Les migrations et contrats d’API communs sont coordonnés en revue.

| Fondateur | Développeur 2 |
|---|---|
| Localisation CI, core métier, intégrations WhatsApp et fiscalité | Academy MVP, tests et documentation du module |
| Entretiens terrain, réglementation, choix des partenaires | Remontée des obstacles et démonstration hebdomadaire |
| Validation des contenus et choix produit | Mise en œuvre des règles pédagogiques validées |
| Revue des PR et intégration en branche commune | PR petites et révisables, aucun déploiement autonome |

Si le nouveau développeur est plutôt spécialiste mobile, réduire le premier lot à l’écran Academy avec contrat API simulé et priorité à l’expérience utilisateur. Si son expérience est surtout backend, lui confier le module et les tests d’isolation, et intégrer l’écran côté fondateur. Le mode hors connexion est un autre lot autonome possible, mais la cohérence des transactions et la synchronisation le rendent plus risqué comme première mission.

## 9. Sujets à trancher avant le pilote

- Quel segment présente la douleur la plus forte et une distribution locale crédible ?
- Qui financera les formations : commerçants, partenaires ou modèle mixte ?
- Quel est le parcours fiscal applicable au segment retenu et quel prestataire FNE/RNE choisir ?
- Où les données sont-elles effectivement traitées et quelles autorisations/garanties sont nécessaires ?
- Quel partenaire financier accepterait d’expérimenter le dossier financier descriptif sans décision automatisée ?
- Quel budget maximum et quel engagement de temps sont acceptables jusqu’à J30 ?

## 10. Sources de référence

Sources officielles à confirmer au moment des démarches (consultation lors de la discussion des 5–6 décembre 2026) :

- DGI : [textes FNE](https://www.fne.dgi.gouv.ci/textes.php), [FAQ](https://www.fne.dgi.gouv.ci/faq.php), [communiqués](https://www.fne.dgi.gouv.ci/communiques.php), [procédure d’interfaçage](https://www.dgi.gouv.ci/assets/documents/FNE-procedureapi.pdf), [agrément des éditeurs](https://www.fne.dgi.gouv.ci/editeurs.php).
- ARTCI : [loi 2013-450](https://www.autoritedeprotection.ci/docs/Loi-2013-450.pdf), [formulaires](https://www.autoritedeprotection.ci/documents/), [plan de numérotation à dix chiffres](https://artci.ci/faq/).
- BCEAO : [instruction relative aux services de paiement](https://www.bceao.int/index.php/fr/reglementations/instruction-ndeg001-01-2024-du-23-janvier-2024-relative-aux-services-de-paiement), [cadre légal BIC](https://www.bceao.int/fr/documents/7-quelle-est-le-cadre-legal-de-lactivite-du-bic-dans-lumoa), [stratégie d’inclusion financière 2025–2030](https://www.bceao.int/fr/documents/document-cadre-de-politique-et-de-strategie-regionale-dinclusion-financiere-dans-luemoa).
- OHADA : [AUDCIF et SYSCOHADA](https://www.ohada.org/acte-uniforme-relatif-au-droit-comptable-et-a-linformation-financiere-audcif/).
- CEPICI : [formalités SARL](https://www.cepici.gouv.ci/public/frontend/assets/document/doc3/liste-des-pieces-a-fournir-sarl-capital-inf-a-10-000-000-f-cfa.pdf).
- ANSSI : [loi 2013-546 sur les transactions électroniques](https://anssi.gouv.ci/documents/62/Loi-2013-546_Transaction-electronique_MZAt6Qd.pdf).
- Meta : [politique WhatsApp Business](https://business.whatsapp.com/policy), notamment autorisation de contact et modèles de messages hors fenêtre de conversation.
- WariChat : [site](https://warichat.com/), [Android](https://play.google.com/store/apps/details?id=com.kawen.warichat), [iOS](https://apps.apple.com/ci/app/warichat/id6761093639).
- Dépôt : `README.md`, `docs/ROADMAP.md`, `src/modules/invoice/invoice.service.ts`, `src/modules/notification/services/rules-engine.service.ts`, `src/modules/auth/entities/business.entity.ts`, `apps/mobile/src/navigation/AppNavigator.tsx` et `apps/mobile/src/screens/MoreScreen.tsx`.

Ce document constitue une proposition de stratégie et d’organisation, non un avis juridique ou une promesse de conformité, de financement ou de performance. Les jalons, seuils et prix doivent être réévalués après le terrain et les validations compétentes.
