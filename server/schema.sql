CREATE TABLE IF NOT EXISTS users(
 id serial PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL,
 password_hash text NOT NULL, role text NOT NULL DEFAULT 'patient' CHECK(role IN ('patient','doctor')),
 revision bigint NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions(
 digest text PRIMARY KEY, user_id integer REFERENCES users ON DELETE CASCADE NOT NULL, expires timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS assignments(
 doctor_id integer REFERENCES users ON DELETE CASCADE, patient_id integer REFERENCES users ON DELETE CASCADE,
 PRIMARY KEY(doctor_id,patient_id)
);
CREATE TABLE IF NOT EXISTS readings(
 id serial PRIMARY KEY, user_id integer REFERENCES users ON DELETE CASCADE NOT NULL,
 day date NOT NULL, slot smallint NOT NULL CHECK(slot BETWEEN 0 AND 3),
 value smallint NOT NULL CHECK(value BETWEEN 40 AND 600),
 UNIQUE(user_id,day,slot)
);
CREATE OR REPLACE FUNCTION bump_revision() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE users SET revision=revision+1 WHERE id=COALESCE(NEW.user_id,OLD.user_id);
 RETURN NULL;
END $$;
CREATE OR REPLACE TRIGGER reading_changed AFTER INSERT OR UPDATE OR DELETE ON readings
FOR EACH ROW EXECUTE FUNCTION bump_revision();

ALTER TABLE users ADD COLUMN IF NOT EXISTS registration text,
 ADD COLUMN IF NOT EXISTS specialty text, ADD COLUMN IF NOT EXISTS clinic text,
 ADD COLUMN IF NOT EXISTS code text UNIQUE;
UPDATE users SET code='DOC-10482',registration='DEMO-001',specialty='Endocrinology',clinic='Sweety Demo Clinic'
 WHERE role='doctor' AND email='doctor@sweety.test' AND code IS NULL;
-- Upgrade pending v4 profiles once, preserving existing IDs and past rejections.
DO $$
BEGIN
 IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema=current_schema()
            AND table_name='users' AND column_name='review') THEN
  UPDATE users SET code='DOC-'||upper(left(replace(gen_random_uuid()::text,'-',''),10)),review=NULL
   WHERE role='doctor' AND review='pending' AND code IS NULL;
 END IF;
END $$;
ALTER TABLE assignments ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'connected'
 CHECK(status IN ('pending','connected','rejected','cancelled','disconnected')),
 ADD COLUMN IF NOT EXISTS changed_at timestamptz NOT NULL DEFAULT now();
CREATE TABLE IF NOT EXISTS notices(
 id serial PRIMARY KEY, owner integer NOT NULL REFERENCES users ON DELETE CASCADE,
 message text NOT NULL, seen boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION connection_event() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE target integer; actor integer; action text;
BEGIN
 IF NEW.status='pending' OR NEW.status='cancelled' OR NEW.status='disconnected' THEN
 target=NEW.doctor_id; actor=NEW.patient_id;
 ELSE target=NEW.patient_id; actor=NEW.doctor_id; END IF;
 action=CASE NEW.status WHEN 'pending' THEN ' sent a connection request.'
 WHEN 'cancelled' THEN ' cancelled their request.' WHEN 'connected' THEN ' accepted your request.'
 WHEN 'rejected' THEN ' declined your request.' ELSE ' stopped sharing readings.' END;
 INSERT INTO notices(owner,message) SELECT target,name||action FROM users WHERE id=actor;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER connection_changed AFTER INSERT OR UPDATE OF status ON assignments
FOR EACH ROW EXECUTE FUNCTION connection_event();
