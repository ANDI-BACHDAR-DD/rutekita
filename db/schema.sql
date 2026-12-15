-- Skema Rutekita. Aman dijalankan berulang kali.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS users (
  id            bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          text NOT NULL,
  email         text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS trips (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id      bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title        text NOT NULL,
  summary      text NOT NULL DEFAULT '',
  region       text NOT NULL,
  days         smallint NOT NULL CHECK (days BETWEEN 1 AND 30),
  is_public    boolean NOT NULL DEFAULT false,
  copied_from  bigint REFERENCES trips(id) ON DELETE SET NULL,
  likes_count  integer NOT NULL DEFAULT 0,
  copies_count integer NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS stops (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  trip_id  bigint NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  position smallint NOT NULL,
  day      smallint NOT NULL,
  name     text NOT NULL,
  note     text NOT NULL DEFAULT '',
  lat      double precision NOT NULL CHECK (lat BETWEEN -90 AND 90),
  lng      double precision NOT NULL CHECK (lng BETWEEN -180 AND 180),
  UNIQUE (trip_id, position)
);

CREATE TABLE IF NOT EXISTS likes (
  user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  trip_id bigint NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  PRIMARY KEY (trip_id, user_id)
);

-- id dibuat di perangkat pengguna, sehingga pengiriman ulang tidak menggandakan data.
CREATE TABLE IF NOT EXISTS check_ins (
  id            uuid PRIMARY KEY,
  user_id       bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  stop_id       bigint NOT NULL REFERENCES stops(id) ON DELETE CASCADE,
  checked_in_at timestamptz NOT NULL,
  synced_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, stop_id)
);

CREATE TABLE IF NOT EXISTS auth_attempts (
  key          text PRIMARY KEY,
  count        integer NOT NULL,
  window_start timestamptz NOT NULL
);

-- Daftar publik selalu diurutkan terbaru atau terpopuler.
CREATE INDEX IF NOT EXISTS trips_public_newest  ON trips (id DESC) WHERE is_public;
CREATE INDEX IF NOT EXISTS trips_public_popular ON trips (likes_count DESC, id DESC) WHERE is_public;
CREATE INDEX IF NOT EXISTS trips_owner          ON trips (user_id, id DESC);
CREATE INDEX IF NOT EXISTS trips_copied_from    ON trips (copied_from);
CREATE INDEX IF NOT EXISTS likes_user           ON likes (user_id);
CREATE INDEX IF NOT EXISTS check_ins_stop       ON check_ins (stop_id);
-- Trigram membuat pencarian ILIKE '%kata%' tetap memakai index.
CREATE INDEX IF NOT EXISTS trips_search ON trips USING gin ((title || ' ' || region) gin_trgm_ops) WHERE is_public;
