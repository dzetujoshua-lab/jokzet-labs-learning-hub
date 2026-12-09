# Task experience, mission system and gamification: discovery report

Date: 2026-12-09. Base: master `ca18e87`. Read-only inspection; **no application code changed**. The specification (visual missions, mission map, workspace, assessment feedback, XP, levels, badges, streaks, challenges, leaderboards) was compared with what exists. Nothing in the specification was assumed to exist.

## 1. What already exists (verified in code)
| Capability | Where | State |
|---|---|---|
| Missions (title, kind, duration, `xpReward`, steps, skills, resources, role LESSON/BASELINE) | `model Mission`, `MissionStep`, `MissionSkill`, `MissionResource` | Exists. 18 lessons published (Level 0). |
| Per-learner progress with 7 statuses (NOT_STARTED, IN_PROGRESS, SUBMITTED, NEEDS_REVISION, COMPLETED, PASSED, SKIPPED), ticked steps, minutes | `model LearnerMission`, `src/lib/missions/service.ts` | Exists; spec statuses LOCKED, UNDER_REVIEW, EXPIRED are not stored (see plan). |
| Mission board and detail page, watch panel, workspace | `src/app/(app)/missions`, `src/components/missions/*` (716 lines) | Exists (lists, steps, resources). No map, no card system, no locked state. |
| Dashboard with level band, XP, day streak, evidence count | `src/components/dashboard/level-band.tsx`, `src/lib/plan/home.ts` | Exists. |
| XP and levels | `LearnerDepartment.xp`/`level` (per department), `levelFromXp = floor(xp / XP_PER_LEVEL)` in `src/lib/programme.ts` | Exists but **fixed-width levels, per department, no ledger, no names**. |
| XP integrity | Ticking a mission awards 0 XP (supervised-beta policy); XP only after a reviewer confirms an assessment; `xpAwarded` makes award/revoke idempotent; transaction-wrapped | Exists and tested (`missions.test.ts`, `reviews.test.ts`, `p0-integrity-access.test.ts`). |
| Submissions, evidence (files, links, text), upload safety, per-account quota | `Submission`, `EvidenceItem`, `SubmissionFile`, `src/lib/evidence/*` | Exists, tested. |
| Rubrics and per-criterion scores | `AssessmentRubric`, `RubricCriterion`, `AssessmentScore`, `Assessment`, `Feedback` | Exists. Rubrics seeded per mission. |
| AI assessment with human review and override | `AssessmentJob`, `src/lib/ai/*`, `AssessmentReview` | Exists; never verified against a real provider. |
| Achievements | `model Achievement` (code, name, description, icon), `UserAchievement` (unique per learner) | **Tables only.** No code ever creates an achievement or awards one; the dashboard only reads recent ones. |
| Streak | A "day streak" figure appears on the dashboard (derived from activity records) | Exists as a display; **no stored streak, longest streak or rules**. Programme timezone is fixed to Africa/Accra (`PROGRAMME_TIMEZONE`); profile has a `timezone` field. |
| Notifications and reminders | `Notification`, `Reminder`, `NotificationDelivery`, push | Exists (reminders, in-app). Not yet used for XP or badges. |
| Roles | LEARNER, ADMIN, AUTHOR (curriculum manager), REVIEWER (+ SUPPORT_ADMIN, SYSTEM_OPERATOR in unmerged PR 50) | Exists. |
| Audit log | `AuditLog` | In PR 50 (unmerged). |
| Resources shown on lessons and assessments | `LearningResource`, preparation panel | Exists (34 approved). |

## 2. What does not exist
Mission prerequisites and unlocking; stages or a course map; mission cards as a reusable component; difficulty field; a practical workspace for code (no editor, no execution); an XP transaction ledger; configurable level definitions; an achievement-awarding engine and event table; streak storage and rules; challenges (daily, weekly, bonus); leaderboards and a privacy opt-in; a gamification configuration screen; a notification for XP or badges; a mission admin editor (missions are defined in code and seeded); score-to-grade thresholds as configuration; assessment history comparison view.

## 3. Conflicts with the specification
1. **XP on completion.** The spec suggests 50 XP per completed task. The Academy's decision (supervised beta) is that self-reported completion earns nothing and XP follows a reviewer's confirmation. The engine must keep that rule: tasks award XP only through a verified event (an approved assessment).
2. **Levels.** Existing levels are per department and numeric. The spec wants a global progression (Explorer to Legend) that does not reset when courses change. Both are needed: keep department levels, add a separate overall level.
3. **Statuses.** The spec lists 8 mission statuses. LOCKED and EXPIRED are computed (from prerequisites and dates), UNDER_REVIEW is derivable from the assessment, so they should be derived, not stored, to avoid drift.
4. **Practical workspace and code execution** (spec section 6D) is the Phase 6 to 7 work in `UPDATED_DEVELOPMENT_ROADMAP.md`. It needs a security design and, for server-side execution, separate infrastructure. It cannot be built safely on the current hosting.
5. **Leaderboards.** The Academy is a small supervised beta (10 accounts); ranking children and young adults publicly has privacy and fairness risks. It must be opt-in and off by default.
6. **Spec roles** (Platform Administrator, Instructor) do not exist; existing roles map as Platform Administrator and Academy Administrator to ADMIN, Curriculum Manager to AUTHOR, Assessment Reviewer to REVIEWER. No new roles are needed.
7. **Spec data model names** overlap existing tables (Mission, Submission, Assessment, AssessmentScore). They must be mapped, not duplicated (see requirements matrix).

## 4. Reusable components and code
Dashboard cards and level band; `watch-panel` and the resource preparation panel; mission form and workspace; evidence upload; assessment views; the admin theme and charts (recharts, reduced-motion aware); the learner animated background and page transitions. New components (MissionCard, MissionMap, XP counter, badges and others) should reuse the existing UI primitives in `src/components/ui`.

## 5. Security and performance risks
- **XP manipulation and duplicate awards:** a ledger with a unique idempotency key per source event, written in the same transaction as the business change.
- **Retroactive changes:** existing learners have `LearnerDepartment.xp`; a ledger must be backfilled or started at zero with the existing total as an opening balance.
- **Achievement duplication:** `UserAchievement` already has a unique pair; keep it.
- **IDOR:** every new learner query scoped by `userId`; locked missions must be refused server-side, not just hidden.
- **Leaderboard privacy:** opt-in, display names only, time-bounded, no private assessment data.
- **Performance:** the dashboard already runs many queries; a map and ledger add more. Add indexes (ledger by user and date, events by key) and compute leaderboards from a snapshot, not per request. Measure with the baseline planned in Phase 1a before and after.
- **Migrations:** additive only; the production database is live. Each phase with a migration is rehearsed on a Neon copy first, with a restore point.
- **AI-generated grades:** the AI is unverified; feedback must say what it was based on and low confidence goes to a person (already true).

## 6. Dependencies on open work
PR 50 (audit log, extra roles, resource workflow) should be merged and migrated first, because overrides and configuration changes need the audit log. Real AI scoring needs provider funding. Performance measurement should precede adding the map and charts.
