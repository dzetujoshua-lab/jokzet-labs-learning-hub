-- The application role may add and read audit entries but never change or remove them.
-- The AuditLog_guard trigger already refuses UPDATE and DELETE; this removes the privileges as well, so the
-- guard is not the only protection. Idempotent, and a no-op where the application role does not exist
-- (local and test databases connect as the owner).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'jokzet_app') THEN
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE "AuditLog" FROM jokzet_app;
  END IF;
END
$$;
