# Présenter EventNear

## Problème

Organiser une réception nécessite de chercher plusieurs prestataires, comparer leurs tarifs, vérifier leurs dates et suivre les dépenses. Ces informations sont souvent dispersées.

## Solution

EventNear centralise la recherche, les devis et les réservations. L'organisateur prépare son événement ; les professionnels proposent leurs services ; l'administrateur supervise les profils et les avis.

## Architecture

```mermaid
flowchart TD
  A[Angular] --> B[Contrôleur REST]
  B --> C[Service métier]
  C --> D[Repository JPA]
  D --> E[(PostgreSQL)]
```

Exemple : l'acceptation d'un devis passe par QuoteAndBookingController, puis QuoteAndBookingService. Le service contrôle le propriétaire et l'état du devis, crée une réservation en attente et enregistre les données. La confirmation par le professionnel bloque la date et met à jour le besoin.

## Démonstration conseillée

1. Explorer le catalogue et ouvrir une fiche.
2. Se connecter en organisateur et préparer un événement.
3. Envoyer une demande de devis.
4. Se connecter en prestataire et proposer un tarif.
5. Accepter le devis côté organisateur, puis confirmer côté prestataire.
6. Revenir à l'événement pour montrer le budget et le statut.
7. Ouvrir l'administration pour montrer la validation des profils.

## Choix techniques

Angular sépare l'interface, les composants et les services HTTP. Spring Boot sépare les endpoints, les règles métier et l'accès aux données. PostgreSQL conserve les relations entre utilisateurs, événements, devis et réservations. JWT et les contrôles de propriété limitent l'accès aux ressources.

## Bilan

Les tests automatisés vérifient les règles métier, les accès et plusieurs parcours API. La vérification sur navigateur avec PostgreSQL reste nécessaire. La récupération de mot de passe par email et le déploiement sécurisé font partie des évolutions possibles.
