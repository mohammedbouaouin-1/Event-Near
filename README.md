# EventNear

Plateforme web de mise en relation et de gestion des prestations événementielles (lancement à Fès, extensible à plusieurs villes du Maroc).

## Stack technique
- **Backend** : Spring Boot 3.4, Java 17, Spring Security (JWT), Spring Data JPA, Flyway, OpenAPI/Swagger
- **Frontend** : Angular 21, TypeScript, Reactive Forms
- **Base de données** : PostgreSQL 16 (Docker)

## Documentation
- [Conception UML et règles métier](docs/01-conception-uml.md)
- [Spécification API REST](docs/04-api-endpoints-mvp.md)
- [Schéma SQL (Flyway V1)](backend/src/main/resources/db/migration/V1__init_schema.sql)
- [Données initiales (Flyway V2)](backend/src/main/resources/db/migration/V2__seed_fes.sql)

## Installation et lancement en local

### 1. Base de données PostgreSQL
```powershell
docker compose up -d
```

### 2. Backend (port 8081)
```powershell
cd backend
.\mvnw.cmd spring-boot:run
```
- Documentation Swagger : http://localhost:8081/swagger-ui.html
- Compte administrateur par défaut (dev) : `admin@eventnear.ma` / `Admin1234!`
- Compte organisateur démo : `organisateur.demo@eventnear.ma` / `Demo1234!`
- Comptes pros démo Fès : `dj.atlas@demo.eventnear.ma`, `palais.zellige@demo.eventnear.ma`, `dar.elkaram@demo.eventnear.ma` (`Demo1234!`)

### 3. Frontend (port 4200)
```powershell
cd frontend
npm install
npm start
```
- Interface web : http://localhost:4200

## Tests et build
```powershell
# Backend
cd backend
.\mvnw.cmd test

# Frontend
cd frontend
npm run build
```

## Organisation du code

- `frontend/src/app/features/` : pages de l'application. Chaque page sépare le TypeScript (logique), le HTML (structure) et le CSS (présentation).
- `frontend/src/app/core/` : modèles, appels à l'API, authentification et outils communs.
- `frontend/src/app/shared/` : composants réutilisables, notamment la carte d'un prestataire.
- `frontend/src/styles.css` : couleurs, typographie, boutons et formulaires communs. Les anciens noms de variables de couleur sont conservés pour rester compatibles avec les autres pages.
- `backend/src/main/java/ma/eventnear/` : contrôleurs REST, services métier, entités JPA et repositories.

### Parcours à vérifier après une modification

1. Accueil : catégories et prestataires visibles, navigation vers le catalogue.
2. Catalogue : recherche, ville, catégorie, budget, date, note, tri et réinitialisation. Les filtres s'appliquent avec le bouton Rechercher et sont conservés dans l'URL.
3. Compte organisateur : connexion, favoris, création d'un événement, devis et réservation.
4. Compte professionnel : gestion des prestations et réponse aux demandes.
5. Compte administrateur : validation des profils et modération des avis.
6. Affichage sur ordinateur et téléphone, en mode clair et sombre.

Les comptes de démonstration sont destinés au développement local, pas à la production.

### Identité visuelle

La palette prune, rose framboise et champagne s'inspire des réceptions et des événements. Les couleurs de validation et d'erreur restent distinctes. Le budget du catalogue est indicatif : la recherche accepte les tarifs de départ jusqu'à 20 % au-dessus du montant et les prestations sur devis. L'estimation finale dépend du nombre d'invités et des options.

### Vérification automatique

Le workflow GitHub Actions `Vérification EventNear` lance le build et les tests Angular ainsi que les tests Maven à chaque modification sur la branche de refonte ou sur `main`. Les résultats sont consultables dans l'onglet Actions. Le rendu visuel reste à contrôler dans un navigateur local.

### Organisation des règles métier

- `EventManagementService` : création, modification et suppression d'événements, contrôle du propriétaire et des besoins.
- `ProfessionalSpaceService` : gestion des prestations, prix, photos et disponibilités du professionnel.
- `QuoteAndBookingService` : demande de devis, proposition, réservation et notifications. L'état d'un besoin est recalculé dans l'ordre réservation confirmée, réservation en attente, proposition, demande, recherche.
- `AuthService` et `SecurityConfig` : authentification, rôles et mots de passe. En production, fournir une valeur privée pour `JWT_SECRET`, ne pas utiliser les identifiants de démonstration. Le mécanisme de récupération génère un jeton haché mais ne dispose pas encore d'un service d'envoi d'email : ne pas le présenter comme une récupération opérationnelle en production.
