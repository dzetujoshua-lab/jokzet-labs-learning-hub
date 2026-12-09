# Task experience implementation plan

Date: 2026-12-09. Base: master `ca18e87`. Execution is one phase at a time. After each phase: tests run, changed files and results reported, risks listed, and **approval requested before the next phase**. A phase is not "complete" without test evidence. Every phase is its own pull request; nothing is deployed or migrated in production without separate approval.

## Decisions needed from the owner before Phase 1
1. **XP rule:** keep "XP only after a reviewer confirms" (recommended; it matches the supervised-beta policy), or allow XP for self-completed tasks.
2. **Leaderboards:** opt-in and off by default (recommended), or on for everyone.
3. **Overall levels:** adopt the ten-level names (Explorer to Legend) as a global level alongside department levels.
4. **Order relative to open work:** merge PR 50 and measure performance first (recommended), or start the task experience now.

## Phase 1: visual task foundation (about 1 week)
Mission card component and board, difficulty field, derived statuses (LOCKED, UNDER_REVIEW, EXPIRED computed, not stored), improved mission detail layout, dashboard progress cards, responsive and mobile layouts, reduced motion.
- Migration: add `Mission.difficulty` (additive, default).
- Likely files: `prisma/schema.prisma`, new migration, `prisma/curriculum/*` (difficulty values), `src/lib/missions/service.ts`, new `src/components/missions/mission-card.tsx`, `mission-board.tsx`, `mission-workspace.tsx`, `src/app/(app)/missions/[code]/page.tsx`, `src/components/home/learner-home.tsx`.
- Tests: card states, derived status unit tests, learner cannot see another learner's mission data, e2e board at desktop and 375 px.

## Phase 2: mission map (about 1 to 1.5 weeks)
Stages and prerequisites, server-enforced unlocking with a reason, map page, vertical mobile path, accessible list alternative.
- Migration: `MissionPrerequisite` (missionId, requiresMissionId, rule), optional stage grouping reusing `Level`.
- Likely files: schema, migration, `src/lib/missions/unlock.ts` (new, pure), `src/lib/missions/service.ts`, `src/app/(app)/curriculum/page.tsx` or new `courses/[code]/map`, `src/components/missions/mission-map.tsx`.
- Tests: unlock rules (pure), direct request to a locked mission refused server-side, no circular prerequisites, essential learning resources stay reachable, e2e.
- Risk: prerequisites must never block the baseline or the resources a learner needs.

## Phase 3: workspace and submission experience (about 1 week; non-code only)
Submission panel with review-before-submit, evidence gallery, submission history, status. The Monaco editor and code execution are **not** in this phase; they follow the security design (roadmap phases 6 and 7).
- Likely files: `src/components/evidence/*`, `src/components/missions/mission-form.tsx`, `src/lib/missions/submissions.ts`, new history page.
- Tests: evidence validation (existing plus new), ownership, history pagination, malicious file cases.

## Phase 4: assessment and feedback (about 1 to 1.5 weeks)
Score gauge, criteria breakdown chart, written feedback panel, attempt history, configurable grade thresholds, mission and rubric editor for curriculum managers (with audit), reviewer override with reason.
- Migration: thresholds configuration table (or settings row).
- Likely files: `src/lib/assessments/*`, `src/lib/reviews/*`, `src/components/assessments/*`, admin curriculum pages, `src/lib/audit.ts` use (needs PR 50).
- Tests: grade boundaries, override audit, cross-user, AI feedback never claims untested evidence.

## Phase 5: gamification engine (about 1.5 to 2 weeks)
`XpTransaction` ledger with unique idempotency key, `GamificationEvent`, `LevelDefinition`, achievement definitions and awarding using existing `Achievement`/`UserAchievement`, stored streaks (`LearnerStreak`) in the learner's timezone, challenges on top of the existing daily and weekly templates, notifications.
- Migration: new tables and an opening-balance entry from existing `LearnerDepartment.xp`; backfill rehearsed on a Neon copy; restore point first.
- Likely files: schema, migration, new `src/lib/gamification/*` (events, ledger, levels, achievements, streaks), `src/lib/reviews/service.ts` (publish events inside the existing confirmation transaction), `src/lib/missions/service.ts`, notifications, dashboard.
- Tests: duplicate event replay, concurrent awards, ledger sum equals balance, revoke through compensating entry, DST and timezone streak cases, achievement uniqueness, XP cannot be self-awarded from a client request.

## Phase 6: leaderboards and rewards (about 1 week)
Opt-in leaderboards (weekly and monthly), snapshots, privacy controls, admin disable switch, achievement gallery, level-up and badge animations with reduced motion, gamification configuration page.
- Likely files: schema (`LeaderboardSnapshot`, a profile opt-in field), `src/lib/gamification/leaderboard.ts`, admin gamification page, components.
- Tests: opt-out learners never appear, no contact details or private scores exposed, disabled switch hides everything, snapshot correctness.

## Phase 7: production QA (about 1 week)
Security review, regression run (registration, login, enrolment, timetable, assessments, admin), performance comparison with the baseline, mobile and accessibility checks, `docs/TASK_EXPERIENCE_QA_REPORT.md`.

## Quality gates for every phase
Build, typecheck, lint, the full unit and integration suite on a real test database, new security tests, browser tests at desktop and phone widths, migration rehearsal on a copy where schema changes, and an honest report of what was and was not verified.

## What this plan will not do
Run learner code on the application server; award XP from client-supplied values; show a learner's private scores in a ranking; deploy or migrate production without explicit approval.
