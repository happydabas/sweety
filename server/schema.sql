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
