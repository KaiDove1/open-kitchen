ALTER TABLE events DROP CONSTRAINT IF EXISTS events_mission_id_fkey;
ALTER TABLE events ADD CONSTRAINT events_mission_id_fkey
    FOREIGN KEY (mission_id) REFERENCES missions(id) ON DELETE RESTRICT;

ALTER TABLE events DROP CONSTRAINT IF EXISTS events_task_id_fkey;
ALTER TABLE events ADD CONSTRAINT events_task_id_fkey
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE RESTRICT;

CREATE OR REPLACE FUNCTION events_reject_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'events is append-only: % is not allowed', TG_OP
        USING ERRCODE = 'restrict_violation';
END
$$;

DROP TRIGGER IF EXISTS events_append_only ON events;
CREATE TRIGGER events_append_only
    BEFORE UPDATE OR DELETE OR TRUNCATE ON events
    FOR EACH STATEMENT EXECUTE FUNCTION events_reject_change();
