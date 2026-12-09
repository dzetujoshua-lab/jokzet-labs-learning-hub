# Administration Centre, Phase 3

Branch `feature/admin-phase3`. **Contains a database migration. Not applied to production and not deployed.** The migration was applied only to the two local databases and to a throwaway copy of the live database (see "Rehearsal").

## What this adds
1. **More roles and a permission model.** Two new staff roles, Support Admin and System Operator. One table (`src/lib/auth/permissions.ts`) says what each role can do, and every page, action and service checks it from the database. "Super Admin" and "Academy Admin" stay one role (`ADMIN`), by the owner's decision.
2. **An append-only audit log** (`AuditLog`, page `/admin/audit`). Who, what, to what, when, why, and before/after values where safe. A database trigger refuses updates and deletes. Secret-looking values (passwords, keys, tokens, cookies, evidence) are dropped before anything is written.
3. **A controlled resource workflow** on `/admin/curriculum`: DRAFT, submitted for review, recommended by a Curriculum Manager, approved and published by an Academy Admin; or changes requested or rejected; or withdrawn.
4. **Account suspension** for learners (Support Admin and Academy Admin), with a required reason, immediate sign-out and untouched learner work.

## Permission matrix
| Permission | Academy Admin | Curriculum Manager | Support Admin | System Operator | Assessment Reviewer |
|---|:-:|:-:|:-:|:-:|:-:|
| Open the Administration Centre | yes | yes | yes | yes | no |
| Dashboard (figures, no learner names) | yes | no | yes | yes | no |
| Learner directory | yes | no | yes | no | no |
| Suspend or restore a learner | yes | no | yes | no | no |
| Staff and roles | yes | no | no | no | no |
| View curriculum and quality checks | yes | yes | no | yes | no |
| Propose, submit and review resources | yes | yes | no | no | no |
| Publish or withdraw a resource | yes | no | no | no | no |
| Verify resource links | yes | yes | no | no | no |
| AI Assessment Centre (view) | yes | no | no | yes | no |
| Provider check, re-run a stopped AI job | yes | no | no | yes | no |
| Audit log | yes | no | no | yes | no |
| Review queue (own departments for reviewers) | yes | no | no | no | yes |

## Resource workflow rules
- Learners still see only `APPROVED` resources. `APPROVED` is reachable only by an Academy Admin from `RECOMMENDED`, so no learner-facing query changed and the 34 live resources are untouched.
- A proposal must pass the same checks as the catalogue file (https, approved host, YouTube only for videos and playlists, one main resource per lesson). Proposals create no link that could clash with an existing main resource.
- Separation of duties: you cannot review your own proposal (an Academy Admin may, with a written reason); an Academy Admin who proposed a resource needs a written reason to publish it; a Curriculum Manager cannot publish.
- Every transition is a compare-and-set, so two people acting at once cannot both succeed, and each is audited in the same transaction.
- A resource created or withdrawn in the app belongs to the app: the catalogue-file load never changes, archives or unlinks it (new column `fromCatalogueFile`).

## Database changes (additive only)
Enum values `UserRole.SUPPORT_ADMIN`, `UserRole.SYSTEM_OPERATOR`, `ApprovalStatus.RECOMMENDED`; columns `LearningResource.createdById/submittedAt/fromCatalogueFile` (existing 34 rows set to `true`) and `ResourceReview.reviewerId`; table `AuditLog` with its append-only trigger. Nothing is removed or renamed; no learner row is touched. Migration `20261209090000_admin_phase3`.

## Rehearsal (throwaway copy of the live database, 9 December 2026)
Applied cleanly. Learner counts (users, profiles, lessons, submissions, assessments, scores, evidence, skills, XP, enrolments, plan sessions, AI jobs) and curriculum counts (lessons, steps, rubrics and versions, 34 resources, links, reviews) were identical before and after. All 34 resources marked as catalogue-owned. The app's limited database role can read and write the new table, and the trigger refused an update and a delete. The catalogue load ran afterwards: 34 resources, 0 archived, 0 managed in the app.

## Deploying it (needs the owner's go-ahead for the migration)
1. Create a restore-point Neon branch of production.
2. Apply the migration to production (`prisma migrate deploy` with the owner connection). It is additive, so the running release is unaffected.
3. Build and switch the release; restart.
4. Optional: run the catalogue load (`prisma db seed`); it is a no-op for existing rows.
Order matters: migrate before switching, because the new release reads the new columns.

## Tests
`tests/admin-phase3.test.ts` (22): the permission matrix and its enforcement by every service from the database, suspended staff losing access at once, role changes audited atomically (refused changes leave nothing), secret scrubbing, the append-only trigger, suspension (reason required, sessions ended, sign-in refused, work untouched, staff and self protected), the whole resource path (validation, invisibility until published, separation of duties, simultaneous publish, withdraw, changes requested, decline, no stage skipping), and the catalogue load never undoing the app's decisions. Browser: `e2e/admin-centre.spec.ts` now covers every admin page for signed-out visitors, learners, an Academy Admin, a Support Admin and a Curriculum Manager.
Correction to Phase 2: the browser-test extension for the Phase 2 pages that the Phase 2 pull request described did not actually land in that merge; it is included here.

## Not done
Assessment score overrides and enrolment changes by admins (no admin workflow exists for them; reviewers already adjust scores through the review process), platform configuration changes (configuration is environment-based, not in the app), learner detail pages, analytics, reports, notifications, settings and system-monitoring pages. The "Super Admin" role is not separate. Tablet layout not separately tested.
