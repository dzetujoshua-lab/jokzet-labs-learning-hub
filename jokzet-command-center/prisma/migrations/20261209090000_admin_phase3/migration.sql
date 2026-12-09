-- Administration Centre phase 3. Additive only: nothing existing is removed or renamed, and no learner data is touched.
--   * two more staff roles (support admin, system operator)
--   * one more review stage for learning resources (RECOMMENDED: a Curriculum Manager approved it, an Academy Admin has not yet)
--   * who proposed a resource, when it was submitted, and whether it comes from the reviewed catalogue file
--   * an append-only audit log of sensitive administrative actions

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "UserRole" ADD VALUE 'SUPPORT_ADMIN';
ALTER TYPE "UserRole" ADD VALUE 'SYSTEM_OPERATOR';

-- AlterEnum
ALTER TYPE "ApprovalStatus" ADD VALUE 'RECOMMENDED';

-- AlterTable
ALTER TABLE "LearningResource" ADD COLUMN     "createdById" TEXT,
ADD COLUMN     "fromCatalogueFile" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "submittedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "ResourceReview" ADD COLUMN     "reviewerId" TEXT;

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actorId" TEXT,
    "actorLabel" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT,
    "targetLabel" TEXT,
    "reason" TEXT,
    "before" JSONB,
    "after" JSONB,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AuditLog_at_idx" ON "AuditLog"("at");

-- CreateIndex
CREATE INDEX "AuditLog_action_at_idx" ON "AuditLog"("action", "at");

-- CreateIndex
CREATE INDEX "AuditLog_targetType_targetId_idx" ON "AuditLog"("targetType", "targetId");

-- CreateIndex
CREATE INDEX "AuditLog_actorId_at_idx" ON "AuditLog"("actorId", "at");


-- Every resource that exists today was loaded from the reviewed catalogue file (the only way to add one before this release).
UPDATE "LearningResource" SET "fromCatalogueFile" = true;

-- The audit log can only ever grow: updates are refused, and deletes are refused unless a transaction explicitly sets
-- app.audit_purge (used only by the automated tests to clean up after themselves; the application never sets it).
CREATE OR REPLACE FUNCTION audit_log_guard() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'AuditLog is append-only';
  END IF;
  IF TG_OP = 'DELETE' AND coalesce(current_setting('app.audit_purge', true), '') <> 'on' THEN
    RAISE EXCEPTION 'AuditLog is append-only';
  END IF;
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "AuditLog_guard" BEFORE UPDATE OR DELETE ON "AuditLog" FOR EACH ROW EXECUTE FUNCTION audit_log_guard();
