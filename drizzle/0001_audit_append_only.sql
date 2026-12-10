-- Audit log is append-only. Updates are always rejected; deletes only inside a
-- retention purge job that sets: SET LOCAL cc.audit_purge = 'on'
CREATE OR REPLACE FUNCTION audit_logs_guard() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('cc.audit_purge', true) = 'on' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'audit_logs is append-only (%)', TG_OP;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER audit_logs_no_update BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_guard();
--> statement-breakpoint
ALTER TABLE tasks ADD CONSTRAINT tasks_parent_fk FOREIGN KEY (parent_id) REFERENCES tasks(id) ON DELETE CASCADE;
--> statement-breakpoint
ALTER TABLE risks ADD CONSTRAINT risks_scale_ck CHECK (likelihood BETWEEN 1 AND 5 AND impact BETWEEN 1 AND 5);
--> statement-breakpoint
ALTER TABLE client_domains ADD CONSTRAINT client_domains_maturity_ck CHECK (maturity BETWEEN 1 AND 5);
--> statement-breakpoint
ALTER TABLE time_entries ADD CONSTRAINT time_hours_ck CHECK (hours > 0 AND hours <= 24);
