CREATE TABLE IF NOT EXISTS mcp_audit (
    id           bigserial   PRIMARY KEY,
    created_at   timestamptz NOT NULL DEFAULT now(),
    mission_id   uuid,
    caller       text        NOT NULL,
    role         text        NOT NULL,
    transport    text        NOT NULL,
    tool         text,
    arguments    jsonb       NOT NULL DEFAULT '{}'::jsonb,
    outcome      text        NOT NULL CHECK (outcome IN ('ok','error','denied','unauthenticated')),
    duration_ms  integer     NOT NULL DEFAULT 0 CHECK (duration_ms >= 0)
);

CREATE INDEX IF NOT EXISTS mcp_audit_created_idx ON mcp_audit (created_at);
CREATE INDEX IF NOT EXISTS mcp_audit_outcome_idx ON mcp_audit (outcome, created_at);

CREATE OR REPLACE FUNCTION mcp_audit_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'mcp_audit is append-only';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS mcp_audit_no_update ON mcp_audit;
CREATE TRIGGER mcp_audit_no_update BEFORE UPDATE OR DELETE ON mcp_audit
    FOR EACH ROW EXECUTE FUNCTION mcp_audit_append_only();

DROP TRIGGER IF EXISTS mcp_audit_no_truncate ON mcp_audit;
CREATE TRIGGER mcp_audit_no_truncate BEFORE TRUNCATE ON mcp_audit
    FOR EACH STATEMENT EXECUTE FUNCTION mcp_audit_append_only();
