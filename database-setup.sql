CREATE TABLE IF NOT EXISTS users (
  id text PRIMARY KEY NOT NULL,
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  password_hash text NOT NULL,
  role text DEFAULT 'tenant' NOT NULL,
  status text DEFAULT 'active' NOT NULL,
  created_at integer NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS users_email_idx ON users (email);

CREATE TABLE IF NOT EXISTS sessions (
  id text PRIMARY KEY NOT NULL,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash text NOT NULL,
  expires_at integer NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS sessions_token_idx ON sessions (token_hash);

CREATE TABLE IF NOT EXISTS properties (
  id text PRIMARY KEY NOT NULL,
  host_id text NOT NULL REFERENCES users(id),
  title text NOT NULL,
  description text NOT NULL,
  price integer NOT NULL,
  listing_type text NOT NULL,
  property_type text NOT NULL,
  bedrooms integer DEFAULT 0 NOT NULL,
  bathrooms integer DEFAULT 0 NOT NULL,
  square_feet integer,
  estate text NOT NULL,
  town text NOT NULL,
  county text NOT NULL,
  approximate_location text,
  status text DEFAULT 'pending' NOT NULL,
  max_guests integer,
  cleaning_fee integer,
  check_in_time text,
  check_out_time text,
  minimum_nights integer,
  house_rules text,
  is_featured integer DEFAULT 0 NOT NULL,
  previous_price integer,
  views integer DEFAULT 0 NOT NULL,
  created_at integer NOT NULL,
  updated_at integer NOT NULL
);
CREATE INDEX IF NOT EXISTS properties_location_idx ON properties (county, town, estate);
CREATE INDEX IF NOT EXISTS properties_search_idx ON properties (status, listing_type, property_type);
CREATE INDEX IF NOT EXISTS properties_price_idx ON properties (price);
CREATE INDEX IF NOT EXISTS properties_host_idx ON properties (host_id);

CREATE TABLE IF NOT EXISTS property_images (
  id text PRIMARY KEY NOT NULL,
  property_id text NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  object_key text NOT NULL,
  alt text,
  position integer DEFAULT 0 NOT NULL
);
CREATE INDEX IF NOT EXISTS property_images_property_idx ON property_images (property_id);

CREATE TABLE IF NOT EXISTS amenities (
  id text PRIMARY KEY NOT NULL,
  name text NOT NULL,
  category text NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS amenities_name_idx ON amenities (name);

CREATE TABLE IF NOT EXISTS property_amenities (
  property_id text NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  amenity_id text NOT NULL REFERENCES amenities(id) ON DELETE CASCADE,
  PRIMARY KEY (property_id, amenity_id)
);

CREATE TABLE IF NOT EXISTS reviews (
  id text PRIMARY KEY NOT NULL,
  user_id text NOT NULL REFERENCES users(id),
  property_id text NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  water integer NOT NULL,
  electricity integer NOT NULL,
  security integer NOT NULL,
  noise integer NOT NULL,
  roads integer NOT NULL,
  internet integer NOT NULL,
  overall real NOT NULL,
  comment text,
  created_at integer NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS reviews_user_property_idx ON reviews (user_id, property_id);
CREATE INDEX IF NOT EXISTS reviews_property_idx ON reviews (property_id);

CREATE TABLE IF NOT EXISTS favourites (
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id text NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  created_at integer NOT NULL,
  PRIMARY KEY (user_id, property_id)
);

CREATE TABLE IF NOT EXISTS reports (
  id text PRIMARY KEY NOT NULL,
  user_id text NOT NULL REFERENCES users(id),
  property_id text NOT NULL REFERENCES properties(id),
  reason text NOT NULL,
  details text,
  status text DEFAULT 'open' NOT NULL,
  created_at integer NOT NULL
);
CREATE INDEX IF NOT EXISTS reports_status_idx ON reports (status);

CREATE TABLE IF NOT EXISTS notifications (
  id text PRIMARY KEY NOT NULL,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type text NOT NULL,
  title text NOT NULL,
  body text NOT NULL,
  read_at integer,
  created_at integer NOT NULL
);
CREATE INDEX IF NOT EXISTS notifications_user_idx ON notifications (user_id, read_at);

CREATE TABLE IF NOT EXISTS inquiries (
  id text PRIMARY KEY NOT NULL,
  property_id text NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  tenant_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  host_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  message text NOT NULL,
  phone text,
  host_reply text,
  replied_at integer,
  status text DEFAULT 'new' NOT NULL,
  created_at integer NOT NULL
);
CREATE INDEX IF NOT EXISTS inquiries_host_idx ON inquiries (host_id, status);
CREATE INDEX IF NOT EXISTS inquiries_tenant_idx ON inquiries (tenant_id);
CREATE INDEX IF NOT EXISTS inquiries_property_idx ON inquiries (property_id);

CREATE TABLE IF NOT EXISTS saved_searches (
  id text PRIMARY KEY NOT NULL,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name text NOT NULL,
  filters text NOT NULL,
  created_at integer NOT NULL
);
CREATE INDEX IF NOT EXISTS saved_searches_user_idx ON saved_searches (user_id);

CREATE TABLE IF NOT EXISTS host_verifications (
  id text PRIMARY KEY NOT NULL,
  user_id text NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  phone text NOT NULL,
  id_type text NOT NULL,
  id_document_key text NOT NULL,
  selfie_key text NOT NULL,
  status text DEFAULT 'pending' NOT NULL,
  rejection_reason text,
  submitted_at integer NOT NULL,
  reviewed_at integer,
  reviewed_by text REFERENCES users(id)
);
CREATE UNIQUE INDEX IF NOT EXISTS host_verifications_user_idx ON host_verifications (user_id);
CREATE INDEX IF NOT EXISTS host_verifications_status_idx ON host_verifications (status, submitted_at);

INSERT OR IGNORE INTO amenities (id, name, category) VALUES
('amenity-wifi', 'Fast Wi-Fi', 'Connectivity'),
('amenity-parking', 'Secure parking', 'Convenience'),
('amenity-security', '24/7 security', 'Safety'),
('amenity-water', 'Reliable water', 'Utilities'),
('amenity-backup', 'Backup power', 'Utilities'),
('amenity-pool', 'Swimming pool', 'Leisure'),
('amenity-gym', 'Gym', 'Leisure'),
('amenity-balcony', 'Balcony', 'Outdoor'),
('amenity-garden', 'Private garden', 'Outdoor'),
('amenity-pet', 'Pet friendly', 'Policy'),
('amenity-kitchen', 'Equipped kitchen', 'Home'),
('amenity-aircon', 'Air conditioning', 'Comfort');
