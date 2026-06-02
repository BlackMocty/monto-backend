require('dotenv').config();
const db = require('./db');

const migration = `

-- Extension UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ========================
-- TABLE USERS
-- ========================
CREATE TABLE IF NOT EXISTS users (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  full_name       VARCHAR(100) NOT NULL,
  phone           VARCHAR(20) UNIQUE NOT NULL,
  email           VARCHAR(150) UNIQUE,
  password_hash   VARCHAR(255) NOT NULL,
  country         VARCHAR(50) NOT NULL DEFAULT 'Sénégal',
  city            VARCHAR(100),
  avatar_url      VARCHAR(500),
  id_card_url     VARCHAR(500),
  license_url     VARCHAR(500),
  rating          DECIMAL(2,1) DEFAULT 0,
  rating_count    INTEGER DEFAULT 0,
  is_driver       BOOLEAN DEFAULT FALSE,
  is_verified     BOOLEAN DEFAULT FALSE,
  is_suspended    BOOLEAN DEFAULT FALSE,
  created_at      TIMESTAMP DEFAULT NOW(),
  updated_at      TIMESTAMP DEFAULT NOW()
);

-- ========================
-- TABLE VEHICLES
-- ========================
CREATE TABLE IF NOT EXISTS vehicles (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  brand               VARCHAR(50) NOT NULL,
  model               VARCHAR(50) NOT NULL,
  year                SMALLINT NOT NULL,
  color               VARCHAR(30),
  vehicle_type        VARCHAR(30) NOT NULL DEFAULT 'Berline',
  seats               INTEGER NOT NULL DEFAULT 4,
  plate_number        VARCHAR(20),
  air_conditioning    BOOLEAN DEFAULT FALSE,
  is_active           BOOLEAN DEFAULT TRUE,
  created_at          TIMESTAMP DEFAULT NOW()
);

-- ========================
-- TABLE TRIPS
-- ========================
CREATE TABLE IF NOT EXISTS trips (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  driver_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vehicle_id          UUID REFERENCES vehicles(id),
  city_from           VARCHAR(100) NOT NULL,
  city_to             VARCHAR(100) NOT NULL,
  country             VARCHAR(50) NOT NULL DEFAULT 'Sénégal',
  depart_at           TIMESTAMP NOT NULL,
  seats_total         INTEGER NOT NULL DEFAULT 3,
  seats_left          INTEGER NOT NULL DEFAULT 3,
  price_per_seat      INTEGER NOT NULL,
  pickup_point        VARCHAR(200),
  notes               TEXT,
  accepts_parcel      BOOLEAN DEFAULT FALSE,
  max_parcel_size     VARCHAR(20) DEFAULT 'petit',
  parcel_price        INTEGER DEFAULT 0,
  status              VARCHAR(20) DEFAULT 'actif',
  created_at          TIMESTAMP DEFAULT NOW()
);

-- ========================
-- TABLE BOOKINGS
-- ========================
CREATE TABLE IF NOT EXISTS bookings (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  trip_id         UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  passenger_id    UUID NOT NULL REFERENCES users(id),
  seats_booked    INTEGER NOT NULL DEFAULT 1,
  pickup_point    VARCHAR(200),
  payment_method  VARCHAR(30) NOT NULL DEFAULT 'wave',
  amount_paid     INTEGER NOT NULL,
  status          VARCHAR(20) DEFAULT 'confirmé',
  created_at      TIMESTAMP DEFAULT NOW()
);

-- ========================
-- TABLE PARCELS
-- ========================
CREATE TABLE IF NOT EXISTS parcels (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  trip_id             UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  sender_id           UUID NOT NULL REFERENCES users(id),
  recipient_name      VARCHAR(100) NOT NULL,
  recipient_phone     VARCHAR(20) NOT NULL,
  size                VARCHAR(20) NOT NULL DEFAULT 'petit',
  content_type        VARCHAR(50) NOT NULL DEFAULT 'documents',
  instructions        TEXT,
  pickup_city         VARCHAR(100) NOT NULL,
  delivery_city       VARCHAR(100) NOT NULL,
  delivery_code       VARCHAR(10) NOT NULL UNIQUE,
  price               INTEGER NOT NULL,
  status              VARCHAR(20) DEFAULT 'en_attente',
  payment_method      VARCHAR(30) DEFAULT 'wave',
  created_at          TIMESTAMP DEFAULT NOW()
);

-- ========================
-- TABLE PAYMENTS
-- ========================
CREATE TABLE IF NOT EXISTS payments (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id         UUID NOT NULL REFERENCES users(id),
  ref_type        VARCHAR(20) NOT NULL,
  ref_id          UUID NOT NULL,
  amount          INTEGER NOT NULL,
  commission      INTEGER DEFAULT 0,
  currency        VARCHAR(10) DEFAULT 'FCFA',
  method          VARCHAR(30) NOT NULL,
  transaction_id  VARCHAR(100),
  status          VARCHAR(20) DEFAULT 'en_attente',
  paid_at         TIMESTAMP,
  created_at      TIMESTAMP DEFAULT NOW()
);

-- ========================
-- TABLE REVIEWS
-- ========================
CREATE TABLE IF NOT EXISTS reviews (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  reviewer_id     UUID NOT NULL REFERENCES users(id),
  reviewed_id     UUID NOT NULL REFERENCES users(id),
  trip_id         UUID NOT NULL REFERENCES trips(id),
  rating          INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment         TEXT,
  created_at      TIMESTAMP DEFAULT NOW(),
  UNIQUE(reviewer_id, trip_id)
);

-- ========================
-- TABLE MESSAGES
-- ========================
CREATE TABLE IF NOT EXISTS messages (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sender_id       UUID NOT NULL REFERENCES users(id),
  receiver_id     UUID NOT NULL REFERENCES users(id),
  trip_id         UUID REFERENCES trips(id),
  content         TEXT NOT NULL,
  is_read         BOOLEAN DEFAULT FALSE,
  created_at      TIMESTAMP DEFAULT NOW()
);

-- ========================
-- INDEX pour les performances
-- ========================
CREATE INDEX IF NOT EXISTS idx_trips_cities ON trips(city_from, city_to);
CREATE INDEX IF NOT EXISTS idx_trips_depart ON trips(depart_at);
CREATE INDEX IF NOT EXISTS idx_trips_driver ON trips(driver_id);
CREATE INDEX IF NOT EXISTS idx_bookings_trip ON bookings(trip_id);
CREATE INDEX IF NOT EXISTS idx_bookings_passenger ON bookings(passenger_id);
CREATE INDEX IF NOT EXISTS idx_parcels_trip ON parcels(trip_id);
CREATE INDEX IF NOT EXISTS idx_parcels_code ON parcels(delivery_code);
CREATE INDEX IF NOT EXISTS idx_messages_users ON messages(sender_id, receiver_id);
`;

async function migrate() {
  try {
    console.log('🔄 Migration en cours...');
    await db.query(migration);
    console.log('✅ Base de données créée avec succès !');
    console.log('📋 Tables créées : users, vehicles, trips, bookings, parcels, payments, reviews, messages');
    process.exit(0);
  } catch (err) {
    console.error('❌ Erreur migration:', err.message);
    process.exit(1);
  }
}

migrate();
