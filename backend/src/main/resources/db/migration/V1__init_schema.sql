-- EventNear - Schéma initial PostgreSQL

CREATE TABLE users (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email           VARCHAR(180) NOT NULL UNIQUE,
    password_hash   VARCHAR(255) NOT NULL,
    first_name      VARCHAR(100) NOT NULL,
    last_name       VARCHAR(100) NOT NULL,
    phone           VARCHAR(30),
    role            VARCHAR(20)  NOT NULL CHECK (role IN ('ORGANIZER', 'PROFESSIONAL', 'ADMIN')),
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE password_reset_tokens (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id         BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash      VARCHAR(255) NOT NULL UNIQUE,
    expires_at      TIMESTAMPTZ  NOT NULL,
    used_at         TIMESTAMPTZ,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE cities (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name            VARCHAR(100) NOT NULL UNIQUE,
    region          VARCHAR(120),
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE event_types (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name            VARCHAR(100) NOT NULL UNIQUE,
    slug            VARCHAR(100) NOT NULL UNIQUE,
    description     TEXT,
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE categories (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name            VARCHAR(100) NOT NULL UNIQUE,
    slug            VARCHAR(100) NOT NULL UNIQUE,
    icon            VARCHAR(60),
    description     TEXT,
    active          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE professional_profiles (
    id                   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id              BIGINT       NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    business_name        VARCHAR(160) NOT NULL,
    description          TEXT,
    primary_city_id      BIGINT       NOT NULL REFERENCES cities(id),
    address              VARCHAR(255),
    website_url          VARCHAR(255),
    instagram_handle     VARCHAR(100),
    verification_status  VARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                         CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
    verified_at          TIMESTAMPTZ,
    verified_by_admin_id BIGINT       REFERENCES users(id),
    average_rating       NUMERIC(3,2) NOT NULL DEFAULT 0.00 CHECK (average_rating >= 0 AND average_rating <= 5),
    review_count         INTEGER      NOT NULL DEFAULT 0 CHECK (review_count >= 0),
    is_demo              BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE professional_areas (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    professional_id BIGINT       NOT NULL REFERENCES professional_profiles(id) ON DELETE CASCADE,
    city_id         BIGINT       NOT NULL REFERENCES cities(id),
    travel_fee      NUMERIC(10,2) CHECK (travel_fee IS NULL OR travel_fee >= 0),
    note            VARCHAR(255),
    UNIQUE (professional_id, city_id)
);

CREATE TABLE services (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    professional_id  BIGINT       NOT NULL REFERENCES professional_profiles(id) ON DELETE CASCADE,
    category_id      BIGINT       NOT NULL REFERENCES categories(id),
    title            VARCHAR(160) NOT NULL,
    description      TEXT,
    price_type       VARCHAR(20)  NOT NULL
                     CHECK (price_type IN ('FIXED', 'INDICATIVE', 'STARTING_FROM', 'PER_GUEST', 'ON_QUOTE')),
    min_price        NUMERIC(12,2) CHECK (min_price IS NULL OR min_price >= 0),
    max_price        NUMERIC(12,2) CHECK (max_price IS NULL OR max_price >= 0),
    price_updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    active           BOOLEAN      NOT NULL DEFAULT TRUE,
    is_demo          BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    CHECK (max_price IS NULL OR min_price IS NULL OR max_price >= min_price),
    CHECK (price_type = 'ON_QUOTE' OR min_price IS NOT NULL)
);

CREATE TABLE service_images (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    service_id      BIGINT       NOT NULL REFERENCES services(id) ON DELETE CASCADE,
    image_url       VARCHAR(500) NOT NULL,
    storage_key     VARCHAR(255),
    display_order   INTEGER      NOT NULL DEFAULT 0,
    is_cover        BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE events (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organizer_id    BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_type_id   BIGINT       NOT NULL REFERENCES event_types(id),
    city_id         BIGINT       NOT NULL REFERENCES cities(id),
    title           VARCHAR(160) NOT NULL,
    event_date      DATE         NOT NULL,
    guest_count     INTEGER      NOT NULL CHECK (guest_count > 0),
    total_budget    NUMERIC(12,2) NOT NULL CHECK (total_budget >= 0),
    description     TEXT,
    status          VARCHAR(20)  NOT NULL DEFAULT 'PLANNING'
                    CHECK (status IN ('PLANNING', 'CONFIRMED', 'COMPLETED', 'CANCELLED')),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE event_services (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id         BIGINT       NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    category_id      BIGINT       NOT NULL REFERENCES categories(id),
    allocated_budget NUMERIC(12,2) CHECK (allocated_budget IS NULL OR allocated_budget >= 0),
    notes            TEXT,
    status           VARCHAR(25)  NOT NULL DEFAULT 'TO_SEARCH'
                     CHECK (status IN (
                         'TO_SEARCH',
                         'QUOTE_REQUESTED',
                         'PROPOSAL_RECEIVED',
                         'PENDING_CONFIRMATION',
                         'CONFIRMED'
                     )),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    UNIQUE (event_id, category_id)
);

CREATE TABLE quote_requests (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    event_id         BIGINT       NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    event_service_id BIGINT       NOT NULL REFERENCES event_services(id) ON DELETE CASCADE,
    organizer_id     BIGINT       NOT NULL REFERENCES users(id),
    professional_id  BIGINT       NOT NULL REFERENCES professional_profiles(id),
    service_id       BIGINT       REFERENCES services(id) ON DELETE SET NULL,
    requested_date   DATE         NOT NULL,
    guest_count      INTEGER      NOT NULL CHECK (guest_count > 0),
    budget_hint      NUMERIC(12,2) CHECK (budget_hint IS NULL OR budget_hint >= 0),
    message          TEXT,
    status           VARCHAR(20)  NOT NULL DEFAULT 'SENT'
                     CHECK (status IN ('SENT', 'QUOTED', 'DECLINED', 'CANCELLED', 'EXPIRED')),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE proposals (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    quote_request_id  BIGINT       NOT NULL UNIQUE REFERENCES quote_requests(id) ON DELETE CASCADE,
    professional_id   BIGINT       NOT NULL REFERENCES professional_profiles(id),
    proposed_price    NUMERIC(12,2) NOT NULL CHECK (proposed_price >= 0),
    included_services TEXT         NOT NULL,
    conditions        TEXT,
    message           TEXT,
    valid_until       DATE         NOT NULL,
    status            VARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                      CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'WITHDRAWN', 'EXPIRED')),
    created_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE bookings (
    id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    proposal_id         BIGINT       NOT NULL UNIQUE REFERENCES proposals(id),
    event_id            BIGINT       NOT NULL REFERENCES events(id),
    event_service_id    BIGINT       NOT NULL REFERENCES event_services(id),
    organizer_id        BIGINT       NOT NULL REFERENCES users(id),
    professional_id     BIGINT       NOT NULL REFERENCES professional_profiles(id),
    service_id          BIGINT       REFERENCES services(id) ON DELETE SET NULL,
    agreed_price        NUMERIC(12,2) NOT NULL CHECK (agreed_price >= 0),
    event_date          DATE         NOT NULL,
    status              VARCHAR(25)  NOT NULL DEFAULT 'PENDING_CONFIRMATION'
                        CHECK (status IN ('PENDING_CONFIRMATION', 'CONFIRMED', 'CANCELLED', 'COMPLETED')),
    cancellation_reason TEXT,
    confirmed_at        TIMESTAMPTZ,
    completed_at        TIMESTAMPTZ,
    cancelled_at        TIMESTAMPTZ,
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE booking_status_history (
    id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking_id         BIGINT      NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    previous_status    VARCHAR(25),
    new_status         VARCHAR(25) NOT NULL
                       CHECK (new_status IN ('PENDING_CONFIRMATION', 'CONFIRMED', 'CANCELLED', 'COMPLETED')),
    changed_by_user_id BIGINT      REFERENCES users(id),
    reason             TEXT,
    changed_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE availabilities (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    professional_id  BIGINT      NOT NULL REFERENCES professional_profiles(id) ON DELETE CASCADE,
    unavailable_date DATE        NOT NULL,
    status           VARCHAR(20) NOT NULL CHECK (status IN ('BLOCKED_MANUAL', 'BOOKED')),
    booking_id       BIGINT      UNIQUE REFERENCES bookings(id) ON DELETE SET NULL,
    note             VARCHAR(255),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (professional_id, unavailable_date)
);

CREATE TABLE reviews (
    id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    booking_id        BIGINT      NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
    organizer_id      BIGINT      NOT NULL REFERENCES users(id),
    professional_id   BIGINT      NOT NULL REFERENCES professional_profiles(id),
    rating            SMALLINT    NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment           TEXT,
    moderation_status VARCHAR(20) NOT NULL DEFAULT 'PUBLISHED'
                      CHECK (moderation_status IN ('PUBLISHED', 'FLAGGED', 'HIDDEN')),
    moderation_reason TEXT,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE favorites (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    organizer_id    BIGINT      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    professional_id BIGINT      NOT NULL REFERENCES professional_profiles(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (organizer_id, professional_id)
);

CREATE TABLE notifications (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id        BIGINT       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type           VARCHAR(40)  NOT NULL,
    title          VARCHAR(160) NOT NULL,
    message        TEXT         NOT NULL,
    reference_type VARCHAR(40),
    reference_id   BIGINT,
    is_read        BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_pro_primary_city       ON professional_profiles(primary_city_id);
CREATE INDEX idx_pro_verification       ON professional_profiles(verification_status);
CREATE INDEX idx_pro_rating             ON professional_profiles(average_rating DESC);
CREATE INDEX idx_pro_areas_city         ON professional_areas(city_id, professional_id);
CREATE INDEX idx_services_cat_active    ON services(category_id, active);
CREATE INDEX idx_services_pro_active    ON services(professional_id, active);
CREATE INDEX idx_services_price         ON services(min_price) WHERE active = TRUE;
CREATE INDEX idx_avail_date_pro         ON availabilities(unavailable_date, professional_id);
CREATE INDEX idx_events_organizer_date  ON events(organizer_id, event_date);
CREATE INDEX idx_events_city_date       ON events(city_id, event_date);
CREATE INDEX idx_event_services_event   ON event_services(event_id, status);
CREATE INDEX idx_qr_pro_status          ON quote_requests(professional_id, status);
CREATE INDEX idx_qr_event_service       ON quote_requests(event_service_id, status);
CREATE INDEX idx_proposals_pro_status   ON proposals(professional_id, status);
CREATE INDEX idx_bookings_event_status  ON bookings(event_id, status);
CREATE INDEX idx_bookings_pro_date      ON bookings(professional_id, event_date, status);
CREATE INDEX idx_booking_history_bid    ON booking_status_history(booking_id, changed_at DESC);
CREATE UNIQUE INDEX uq_one_confirmed_booking_per_event_service
    ON bookings(event_service_id)
    WHERE status IN ('CONFIRMED', 'COMPLETED');
CREATE INDEX idx_reviews_pro_published  ON reviews(professional_id, created_at DESC)
    WHERE moderation_status = 'PUBLISHED';
CREATE INDEX idx_notif_user_unread      ON notifications(user_id, is_read, created_at DESC);
