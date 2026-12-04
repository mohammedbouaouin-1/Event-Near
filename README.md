# EventNear

EventNear est une plateforme de recherche de prestataires et d'organisation d'événements au Maroc, avec un catalogue initial à Fès. L'organisateur peut comparer des devis, réserver des services et suivre son budget au même endroit.

## Fonctionnalités

- **Visiteur** : consulter le catalogue et filtrer par ville, prestation, budget, date et note.
- **Organisateur** : gérer ses événements, ses favoris, ses devis, ses réservations et ses avis.
- **Prestataire** : publier des offres, gérer ses disponibilités et répondre aux demandes.
- **Administrateur** : vérifier les profils, gérer les référentiels et modérer les avis.

## Installation locale (Windows)

Prérequis : Java 17, Node.js 22 (22.12 ou plus récent), npm, Git et Docker avec Compose. Maven est fourni par le wrapper du projet.

```powershell
git clone -b refonte-etudiante https://github.com/mohammedbouaouin-1/Event-Near.git
cd Event-Near
docker compose up -d
```

Ouvrir un terminal depuis la racine du projet pour démarrer le backend :

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Ouvrir un second terminal depuis la racine pour démarrer Angular :

```powershell
cd frontend
npm ci
npm start
```

- Application : http://localhost:4200
- Documentation API Swagger : http://localhost:8081/swagger-ui.html

Sur Linux ou macOS, utiliser `./mvnw spring-boot:run` à la place de la commande Windows. Flyway crée les tables et les données de référence au démarrage du backend.

### Comptes de démonstration (base locale)

| Rôle | Email | Mot de passe |
|---|---|---|
| Organisateur | organisateur.demo@eventnear.ma | Demo1234! |
| Prestataire | dj.atlas@demo.eventnear.ma | Demo1234! |
| Administrateur | admin@eventnear.ma | Admin1234! |

Les comptes sont initialisés sur une base locale neuve. Ne pas utiliser ces identifiants en production.

## Organisation du code

```text
Event-Near/
  frontend/
    src/app/
      features/       Pages Angular (TS, HTML, CSS)
      core/           Modèles, services HTTP, authentification
      shared/         Composants communs
    src/styles.css    Styles et couleurs communs
  backend/
    src/main/java/ma/eventnear/
      controller/     Endpoints REST
      service/        Règles métier
      repository/     Accès à la base
      domain/         Entités JPA et énumérations
      dto/            Données échangées avec Angular
      security/       JWT et authentification
    src/main/resources/db/migration/
    src/test/         Tests Java
  docs/
  docker-compose.yml
```

Angular 21 et TypeScript appellent une API Spring Boot 3.4 (Java 17). Les services métier utilisent Spring Data JPA pour accéder à PostgreSQL 16. Spring Security contrôle les rôles via JWT.

Le parcours principal est : événement → besoin → demande de devis → proposition → acceptation → confirmation → prestation terminée → avis. Le budget confirmé et les disponibilités suivent les réservations.

Le filtre budgétaire est indicatif : les offres sur devis et les prix de départ jusqu'à 20 % au-dessus du montant restent visibles.

## Vérifications

Depuis deux terminaux distincts :

```powershell
# Terminal backend
cd backend
.\mvnw.cmd test

# Terminal frontend (depuis la racine)
cd frontend
npm run build
npm test -- --watch=false
```

GitHub Actions exécute les mêmes vérifications sur les modifications du projet. Les tests backend utilisent H2 ; ils ne remplacent pas les essais avec PostgreSQL et dans un navigateur.

## Documentation

- [Conception UML et règles métier](docs/01-conception-uml.md)
- [API REST](docs/04-api-endpoints-mvp.md)
- [Scénarios de vérification manuelle](docs/verification-fonctionnelle.md)
- [Guide de présentation](docs/presentation-projet.md)

## Limites et configuration

La récupération de mot de passe par email nécessite encore un service de livraison. L'interface indique cette limite. Le changement de mot de passe depuis un compte connecté reste disponible.

Les valeurs par défaut sont prévues pour le développement. Avant tout déploiement, définir un secret JWT privé, des identifiants de base et d'administration distincts, désactiver les données démo (`APP_SEED_DEMO_ENABLED=false`) et configurer les origines CORS. Les propriétés d'initialisation admin sont `app.seed.admin-email` et `app.seed.admin-password`. Un administrateur déjà créé doit changer son mot de passe séparément. Le fichier .env est utilisé par Docker Compose ; les variables Spring Boot doivent aussi être fournies au processus Java si les valeurs locales sont modifiées.

Le projet n'a pas été validé en production. Le contrôle visuel et la recette sur PostgreSQL restent à effectuer.
