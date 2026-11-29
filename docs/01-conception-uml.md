# Analyse et Conception UML - EventNear

## 1. Choix de modélisation

- **Types d'événements et catégories de prestations** : `EventType` (Mariage, Conférence, Séminaire...) et `Category` (Salle, Traiteur, DJ, Photographe...) sont stockés dans deux tables distinctes, administrables depuis l'espace `ADMIN`.
- **Suivi par besoin (`EventService`)** : chaque demande de devis (`QuoteRequest`) est rattachée à un besoin précis de l'événement afin de mettre à jour son état d'avancement et le calcul budgétaire.
- **Historique des réservations (`BookingStatusHistory`)** : chaque transition de statut sur une réservation est enregistrée avec l'auteur et la date.
- **Tarification** : une prestation supporte les modes `FIXED`, `INDICATIVE`, `STARTING_FROM`, `PER_GUEST` et `ON_QUOTE`, avec date de mise à jour (`price_updated_at`).
- **Disponibilités** : `availabilities` enregistre les dates bloquées manuellement (`BLOCKED_MANUAL`) ainsi que les dates verrouillées lors de la confirmation d'une réservation (`BOOKED`).

---

## 2. Cas d'utilisation

```mermaid
flowchart LR
    Org(("Organisateur\n(ORGANIZER)"))
    Pro(("Professionnel\n(PROFESSIONAL)"))
    Adm(("Administrateur\n(ADMIN)"))

    subgraph Auth["Authentification"]
        UC_Auth["Inscription, connexion JWT\nRéinitialisation mot de passe"]
    end

    subgraph OrgSpace["Espace Organisateur"]
        UC_Event["Créer et gérer un événement\net ses besoins"]
        UC_Search["Rechercher, filtrer et trier\nles prestataires"]
        UC_Fav["Gérer les favoris"]
        UC_Quote["Envoyer des demandes de devis\net comparer les propositions"]
        UC_BookOrg["Accepter un devis et\nsuivre les réservations"]
        UC_Budget["Suivre le budget et\nles dépassements"]
        UC_Review["Évaluer une prestation terminée"]
    end

    subgraph ProSpace["Espace Professionnel"]
        UC_Profile["Gérer profil, zones\net portfolio"]
        UC_Services["Gérer prestations et tarifs"]
        UC_Avail["Déclarer indisponibilités"]
        UC_Prop["Répondre aux demandes\navec une proposition"]
        UC_Confirm["Confirmer, annuler ou clôturer\nune réservation"]
        UC_StatsPro["Consulter statistiques"]
    end

    subgraph AdminSpace["Espace Administrateur"]
        UC_Verify["Vérifier les profils pro"]
        UC_Ref["Gérer villes, catégories\net types d'événements"]
        UC_Mod["Modérer avis et signalements"]
        UC_StatsAdm["Consulter statistiques globales"]
    end

    Org --> UC_Auth
    Pro --> UC_Auth
    Adm --> UC_Auth

    Org --> UC_Event
    Org --> UC_Search
    Org --> UC_Fav
    Org --> UC_Quote
    Org --> UC_BookOrg
    Org --> UC_Budget
    Org --> UC_Review

    Pro --> UC_Profile
    Pro --> UC_Services
    Pro --> UC_Avail
    Pro --> UC_Prop
    Pro --> UC_Confirm
    Pro --> UC_StatsPro

    Adm --> UC_Verify
    Adm --> UC_Ref
    Adm --> UC_Mod
    Adm --> UC_StatsAdm
```

---

## 3. Diagramme de classes

```mermaid
classDiagram
    class User {
        +Long id
        +String email
        +String passwordHash
        +String firstName
        +String lastName
        +String phone
        +UserRole role
        +Boolean active
        +Instant createdAt
    }

    class ProfessionalProfile {
        +Long id
        +String businessName
        +String description
        +String address
        +VerificationStatus verificationStatus
        +BigDecimal averageRating
        +Integer reviewCount
        +Boolean isDemo
    }

    class City {
        +Long id
        +String name
        +String region
        +Boolean active
    }

    class ProfessionalArea {
        +Long id
        +BigDecimal travelFee
        +String note
    }

    class EventType {
        +Long id
        +String name
        +String slug
        +Boolean active
    }

    class Category {
        +Long id
        +String name
        +String slug
        +String icon
        +Boolean active
    }

    class Service {
        +Long id
        +String title
        +String description
        +PriceType priceType
        +BigDecimal minPrice
        +BigDecimal maxPrice
        +Instant priceUpdatedAt
        +Boolean active
        +Boolean isDemo
    }

    class ServiceImage {
        +Long id
        +String imageUrl
        +String storageKey
        +Integer displayOrder
        +Boolean isCover
    }

    class Availability {
        +Long id
        +LocalDate date
        +AvailabilityStatus status
        +String note
    }

    class Event {
        +Long id
        +String title
        +LocalDate eventDate
        +Integer guestCount
        +BigDecimal totalBudget
        +String description
        +EventStatus status
    }

    class EventService {
        +Long id
        +BigDecimal allocatedBudget
        +String notes
        +EventServiceStatus status
    }

    class QuoteRequest {
        +Long id
        +LocalDate requestedDate
        +Integer guestCount
        +BigDecimal budgetHint
        +String message
        +QuoteRequestStatus status
        +Instant createdAt
    }

    class Proposal {
        +Long id
        +BigDecimal proposedPrice
        +String includedServices
        +String conditions
        +String message
        +LocalDate validUntil
        +ProposalStatus status
        +Instant createdAt
    }

    class Booking {
        +Long id
        +BigDecimal agreedPrice
        +LocalDate eventDate
        +BookingStatus status
        +String cancellationReason
        +Instant confirmedAt
        +Instant completedAt
    }

    class BookingStatusHistory {
        +Long id
        +BookingStatus previousStatus
        +BookingStatus newStatus
        +String reason
        +Instant changedAt
    }

    class Review {
        +Long id
        +Integer rating
        +String comment
        +ModerationStatus moderationStatus
        +Instant createdAt
    }

    class Favorite {
        +Long id
        +Instant createdAt
    }

    class Notification {
        +Long id
        +NotificationType type
        +String title
        +String message
        +String referenceType
        +Long referenceId
        +Boolean isRead
        +Instant createdAt
    }

    User "1" -- "0..1" ProfessionalProfile : possède
    User "1" -- "0..*" Event : organise
    User "1" -- "0..*" Favorite : ajoute
    User "1" -- "0..*" Notification : reçoit

    ProfessionalProfile "0..*" -- "1" City : ville principale
    ProfessionalProfile "1" -- "0..*" ProfessionalArea : intervient dans
    City "1" -- "0..*" ProfessionalArea : zone
    ProfessionalProfile "1" -- "0..*" Service : propose
    ProfessionalProfile "1" -- "0..*" Availability : déclare
    ProfessionalProfile "1" -- "0..*" Favorite : ciblé par

    Service "0..*" -- "1" Category : appartient à
    Service "1" -- "0..*" ServiceImage : illustré par

    Event "0..*" -- "1" EventType : est de type
    Event "0..*" -- "1" City : a lieu à
    Event "1" -- "1..*" EventService : recherche
    EventService "0..*" -- "1" Category : pour catégorie

    EventService "1" -- "0..*" QuoteRequest : génère
    ProfessionalProfile "1" -- "0..*" QuoteRequest : reçoit
    Service "0..1" -- "0..*" QuoteRequest : concerne

    QuoteRequest "1" -- "0..1" Proposal : reçoit proposition
    Proposal "1" -- "0..1" Booking : aboutit à
    EventService "1" -- "0..*" Booking : lie
    Booking "1" -- "1..*" BookingStatusHistory : trace
    Booking "1" -- "0..1" Review : évaluée par
    Booking "0..1" -- "0..1" Availability : bloque date
```

---

## 4. Cycles de vie et transitions d'états

### 4.1 Demande de devis (`QuoteRequest`)

```mermaid
stateDiagram-v2
    [*] --> SENT : Envoi par l'organisateur
    SENT --> QUOTED : Proposition envoyée par le pro
    SENT --> DECLINED : Refus du pro
    SENT --> CANCELLED : Annulation par l'organisateur
    SENT --> EXPIRED : Date d'événement dépassée
    QUOTED --> CANCELLED : Événement annulé
```

| De | Vers | Acteur | Règle métier |
| :--- | :--- | :--- | :--- |
| Création | `SENT` | `ORGANIZER` | Vérifie la propriété de l'événement et la date future. Passe `EventService` à `QUOTE_REQUESTED`. |
| `SENT` | `QUOTED` | `PROFESSIONAL` | Automatique à la création de la `Proposal`. Passe `EventService` à `PROPOSAL_RECEIVED`. |
| `SENT` | `DECLINED` | `PROFESSIONAL` | Refus du prestataire avec notification à l'organisateur. |
| `SENT` / `QUOTED` | `CANCELLED` | `ORGANIZER` | Interdit si une réservation `CONFIRMED` est liée. |
| `SENT` | `EXPIRED` | `SYSTEM` | Expiration automatique si `requested_date < today`. |

### 4.2 Proposition commerciale (`Proposal`)

```mermaid
stateDiagram-v2
    [*] --> PENDING : Soumission par le pro
    PENDING --> ACCEPTED : Acceptation par l'organisateur
    PENDING --> REJECTED : Refus ou autre pro confirmé
    PENDING --> WITHDRAWN : Retrait par le pro
    PENDING --> EXPIRED : Date de validité dépassée
```

| De | Vers | Acteur | Règle métier |
| :--- | :--- | :--- | :--- |
| Création | `PENDING` | `PROFESSIONAL` | Une seule proposition par demande, avec `valid_until >= today`. |
| `PENDING` | `ACCEPTED` | `ORGANIZER` | Vérifie la validité et l'absence de réservation confirmée sur cet `EventService`. Crée un `Booking` en `PENDING_CONFIRMATION`. |
| `PENDING` | `REJECTED` | `ORGANIZER` / `SYSTEM` | Refus manuel ou rejet automatique des autres propositions en attente sur le même besoin dès confirmation d'une réservation. |
| `PENDING` | `WITHDRAWN` | `PROFESSIONAL` | Autorisé uniquement avant acceptation. |
| `PENDING` | `EXPIRED` | `SYSTEM` | Expiration lorsque `valid_until < today`. |

### 4.3 Réservation (`Booking`)

Correspondance des statuts :
- `PENDING_CONFIRMATION` : `EN_ATTENTE`
- `CONFIRMED` : `CONFIRMÉE`
- `CANCELLED` : `ANNULÉE`
- `COMPLETED` : `TERMINÉE`

```mermaid
stateDiagram-v2
    [*] --> PENDING_CONFIRMATION : Acceptation d'une proposition
    PENDING_CONFIRMATION --> CONFIRMED : Confirmation par le pro
    PENDING_CONFIRMATION --> CANCELLED : Refus du pro ou annulation organisateur
    CONFIRMED --> COMPLETED : Prestation réalisée (après eventDate)
    CONFIRMED --> CANCELLED : Annulation avec motif
```

| De | Vers | Acteur | Effets métier |
| :--- | :--- | :--- | :--- |
| Création | `PENDING_CONFIRMATION` | `ORGANIZER` | Création d'une entrée `BookingStatusHistory`, `EventService = PENDING_CONFIRMATION`, notification au pro. |
| `PENDING_CONFIRMATION` | `CONFIRMED` | `PROFESSIONAL` | Vérification d'absence de conflit à cette date, blocage dans `Availability (BOOKED)`, `EventService = CONFIRMED`, rejet des autres propositions `PENDING` du même besoin, historisation et notification. |
| `PENDING_CONFIRMATION` | `CANCELLED` | `PROFESSIONAL` / `ORGANIZER` | Motif requis, recalcul de `EventService.status`, historisation et notification. |
| `CONFIRMED` | `CANCELLED` | `PROFESSIONAL` / `ORGANIZER` / `ADMIN` | Motif obligatoire, libération de `Availability`, recalcul du budget et de `EventService.status`, historisation. |
| `CONFIRMED` | `COMPLETED` | `ORGANIZER` / `PROFESSIONAL` / `SYSTEM` | Autorisé lorsque `event_date <= today` (ou clôture automatique 48h après). Autorise ensuite la publication d'un avis. |

---

## 5. Séquence principale (Devis -> Réservation -> Avis)

```mermaid
sequenceDiagram
    actor Org as Organisateur
    participant API as Spring Boot API
    participant DB as PostgreSQL
    actor Pro as Professionnel

    Org->>API: POST /api/v1/events/{id}/quote-requests
    API->>DB: Insert QuoteRequest (SENT) + Update EventService
    API-->>Pro: Notification nouvelle demande

    Pro->>API: POST /api/v1/pro/quote-requests/{id}/proposals
    API->>DB: Insert Proposal (PENDING) + QuoteRequest (QUOTED)
    API-->>Org: Notification nouvelle proposition

    Org->>API: POST /api/v1/proposals/{id}/accept
    API->>DB: Proposal (ACCEPTED) + Insert Booking (PENDING_CONFIRMATION)
    API-->>Pro: Notification devis accepté

    Pro->>API: PATCH /api/v1/pro/bookings/{id}/confirm
    API->>DB: Contrôle conflit + Booking (CONFIRMED) + Lock Availability
    API-->>Org: Notification réservation confirmée

    Org->>API: PATCH /api/v1/bookings/{id}/complete
    API->>DB: Booking (COMPLETED) + BookingStatusHistory

    Org->>API: POST /api/v1/bookings/{id}/reviews
    API->>DB: Insert Review + Recalcul note moyenne
```

---

## 6. Règles de calcul métier

### 6.1 Budget Manager
Pour un événement (`totalBudget`) :
- `confirmedAmount` : somme des `Booking.agreedPrice` (`CONFIRMED`, `COMPLETED`).
- `pendingAmount` : somme des `Booking.agreedPrice` (`PENDING_CONFIRMATION`).
- `remainingBudget` : `totalBudget - confirmedAmount`.
- `usedPercentage` : `(confirmedAmount / totalBudget) * 100`.
- Alerte dépassement : `confirmedAmount > totalBudget` ; alerte risque : `(confirmedAmount + pendingAmount) > totalBudget`.

### 6.2 Score de pertinence (Smart Search)
Score déterministe sur **100 points** calculé en Java :
- **Zone géographique (25 pts)** : 25 pts si ville principale identique, 18 pts si ville dans `professional_areas`.
- **Budget (25 pts)** : 25 pts si `minPrice <= budget`, dégressif jusqu'à `+20 %`, 12 pts si `ON_QUOTE`.
- **Disponibilité déclarée (20 pts)** : 20 pts si la date n'est pas bloquée dans `availabilities`.
- **Évaluations (20 pts)** : moyenne pondérée `((v / (v + 3)) * R + (3 / (v + 3)) * 3.5) * 4`.
- **Qualité du profil (10 pts)** : +6 pts si profil `VERIFIED`, +4 pts si portfolio >= 3 photos et tarif récent (< 6 mois).
