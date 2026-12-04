# Spécification API REST et Planification

## 1. Endpoints REST (`/api/v1`)

| Module | Méthode & Route | Accès | Description |
| :--- | :--- | :--- | :--- |
| **Auth** | `POST /auth/register` | Public | Inscription (`ORGANIZER` ou `PROFESSIONAL`) |
| | `POST /auth/login` | Public | Connexion et génération JWT |
| | `POST /auth/forgot-password`, `/reset-password` | Public | Réinitialisation : API présente, livraison email non implémentée |
| | `GET /auth/me` | Authentifié | Profil de l'utilisateur courant |
| **Référentiels** | `GET /referentials/cities`, `/categories`, `/event-types` | Public | Données de référence actives |
| **Recherche** | `GET /professionals/search` | Public | Filtres multicritères et tri (`score`, `price_asc`, `price_desc`, `rating`) |
| | `GET /professionals/{id}` | Public | Profil détaillé, prestations, portfolio et avis |
| **Espace Pro** | `PUT /pro/profile` | `PROFESSIONAL` | Mise à jour du profil et des zones |
| | `CRUD /pro/services`, `POST /pro/services/{id}/images` | `PROFESSIONAL` | Gestion des prestations et photos |
| | `GET / POST / DELETE /pro/availabilities` | `PROFESSIONAL` | Gestion des dates indisponibles |
| | `GET /pro/quote-requests` | `PROFESSIONAL` | Liste des demandes reçues |
| | `POST /pro/quote-requests/{id}/proposals` | `PROFESSIONAL` | Envoi d'une proposition commerciale |
| | `PATCH /pro/quote-requests/{id}/decline` | `PROFESSIONAL` | Refus d'une demande |
| | `PATCH /pro/bookings/{id}/confirm`, `/cancel`, `/complete` | `PROFESSIONAL` | Gestion du cycle de vie des réservations |
| **Espace Org** | `CRUD /events` | `ORGANIZER` | Création et gestion des événements |
| | `GET /events/{id}/planner` | `ORGANIZER` | Vue Event Planner, comparaison des devis et Budget Manager |
| | `POST /events/{id}/quote-requests` | `ORGANIZER` | Envoi de demandes de devis |
| | `POST /proposals/{id}/accept`, `/reject` | `ORGANIZER` | Acceptation ou refus d'une proposition |
| | `PATCH /bookings/{id}/cancel`, `/complete` | `ORGANIZER` | Annulation ou clôture d'une réservation |
| | `POST /bookings/{id}/reviews` | `ORGANIZER` | Publication d'un avis (prestation `COMPLETED`) |
| | `GET / POST / DELETE /favorites` | `ORGANIZER` | Gestion des favoris |
| **Notifications** | `GET /notifications`, `PATCH /notifications/{id}/read`, `PATCH /notifications/read-all` | Authentifié | Notifications internes |
| **Admin** | `PATCH /admin/professionals/{id}/verify` | `ADMIN` | Validation des profils professionnels |
| | `CRUD /admin/cities`, `/categories`, `/event-types` | `ADMIN` | Administration des référentiels |
| | `PATCH /admin/reviews/{id}/moderate` | `ADMIN` | Modération des avis |
| | `GET /admin/stats` | `ADMIN` | Statistiques globales |

---

## 2. Planification par itérations

1. **Itération 1 - Socle et Authentification** : PostgreSQL (Docker), migrations Flyway, Spring Security + JWT, référentiels, routing Angular, guards par rôle, connexion/inscription.
2. **Itération 2 - Catalogue et Recherche** : profils professionnels, prestations, upload images, disponibilités, création d'événement, recherche multicritère et favoris.
3. **Itération 3 - Devis, Réservations et Budget** : demandes de devis, propositions commerciales, transitions de réservation avec historique, Event Planner et Budget Manager.
4. **Itération 4 - Avis, Administration et Scoring** : avis vérifiés, espace administrateur, classement par score (Smart Search), tests d'intégration. Le déploiement reste hors périmètre.
