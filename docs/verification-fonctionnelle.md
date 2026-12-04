# Vérification fonctionnelle EventNear

Les tests automatisés utilisent MockMvc, H2 et Angular/Vitest. Ils ne remplacent pas un essai dans un navigateur connecté à PostgreSQL.

## Démarrage local

Depuis la racine : `docker compose up -d`. Dans un terminal ouvert dans `backend/` : `./mvnw spring-boot:run` (Windows : `.\mvnw.cmd spring-boot:run`). Dans un autre terminal ouvert dans `frontend/` : `npm ci` puis `npm start`. Ouvrir http://localhost:4200.

## Parcours manuels à valider

| Parcours | Résultat attendu | Statut manuel |
|---|---|---|
| Visiteur : accueil, catalogue, filtres | Pages accessibles, filtres dans l'URL et résultats cohérents | À vérifier |
| Organisateur : inscription et connexion | Accès à son espace | À vérifier |
| Organisateur : ajouter puis retirer un favori | Favoris mis à jour sans doublon | À vérifier |
| Organisateur : créer un événement et un besoin | Événement visible et budget initial correct | À vérifier |
| Organisateur : envoyer un devis | Demande reçue dans l'espace prestataire | À vérifier |
| Prestataire : créer une offre et bloquer une date | Offre visible, date exclue de la recherche | À vérifier |
| Prestataire : répondre à une demande | Proposition visible côté organisateur | À vérifier |
| Organisateur : accepter la proposition | Réservation en attente de confirmation | À vérifier |
| Prestataire : confirmer | Budget mis à jour, date bloquée | À vérifier |
| Organisateur : annuler | Historique conservé, date libérée | À vérifier |
| Organisateur : évaluer une prestation terminée | Avis et note moyenne mis à jour | À vérifier |
| Admin : vérifier un professionnel et modérer un avis | Catalogue public mis à jour | À vérifier |
| Tous : déconnexion et accès à une page protégée | Retour à la connexion ou accès refusé | À vérifier |

## Contrôle visuel

Sur ordinateur (1440 px), tablette (768 px) et téléphone (390 px) : accueil, catalogue, fiche, connexion, inscription et espaces des trois rôles. Vérifier le mode sombre, les champs, les menus, les débordements, le clavier et les boutons. Le tableau administratif peut défiler horizontalement.

## Limites connues

L'envoi d'email de récupération de mot de passe n'est pas implémenté ; l'interface l'indique et ne lance plus de demande sans livraison. Les tests H2 ne valident pas toutes les particularités PostgreSQL. Le rendu visuel et les parcours dans le navigateur restent à confirmer manuellement.

## Recette réelle du 4 décembre 2026

[Exécution Chromium et PostgreSQL](https://github.com/mohammedbouaouin-1/Event-Near/actions/runs/47382792159) : 67 écrans capturés, 22 à 1440 px, 22 à 768 px et 23 à 390 px. Aucun débordement horizontal global, aucune image cassée et aucune erreur signalée par le script. Les connexions des trois rôles, la recherche et le changement de thème ont été exécutés. Ce test ne valide pas toutes les opérations d'écriture dans le navigateur.

La lecture des captures a révélé un tableau de professionnels trop comprimé sur mobile ; une largeur minimale et un défilement local sont ajoutés pour le rendre lisible. La correction doit être vérifiée lors de la prochaine exécution.

Audit npm de cette exécution : aucune vulnérabilité dans les dépendances de production, 12 dans l'ensemble des dépendances (10 modérées, 1 élevée, 1 critique). Certaines corrections nécessitent une évolution majeure des outils ; ne pas appliquer automatiquement de mise à jour forcée. Ces alertes restent à traiter et le résultat ne constitue pas un audit de sécurité exhaustif.

La correction du tableau mobile (commit 7f1e8fe) a passé la recette Chromium et les tests Java/Angular. Les fonctions de calendrier et de libellés sont ensuite isolées pour faciliter leur lecture et leurs tests. Les propositions de mises à jour npm compatibles sont examinées sans modifier automatiquement le verrou des dépendances.
