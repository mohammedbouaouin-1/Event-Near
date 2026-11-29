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
