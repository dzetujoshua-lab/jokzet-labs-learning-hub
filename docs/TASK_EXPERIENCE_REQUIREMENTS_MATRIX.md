# Task experience requirements matrix

Date: 2026-12-09. Base: master `ca18e87`. Status: IMPLEMENTED, PARTIALLY IMPLEMENTED, NOT IMPLEMENTED, CONFLICTING. "Maps to" names the existing entity to reuse; no duplicate tables.

| # | Requirement (spec section) | Maps to / evidence | Status | Plan phase |
|---|---|---|---|---|
| 1 | Learner dashboard with course, level, XP, streak (3) | `level-band.tsx`, `plan/home.ts`, `learner-home.test.ts` | PARTIALLY IMPLEMENTED | 1 |
| 2 | Only enrolled departments shown (3.1) | enrolment model and tests | IMPLEMENTED | none |
| 3 | Progress cards (missions, completed, pending, average score) | analytics service | PARTIALLY IMPLEMENTED | 1 |
| 4 | Mission statuses incl. LOCKED, UNDER_REVIEW, EXPIRED (3.3) | `LearnerMissionStatus` (7 values) | PARTIALLY IMPLEMENTED (derive the rest) | 1 |
| 5 | Mission card component (4) | none | NOT IMPLEMENTED | 1 |
| 6 | Difficulty field | none on `Mission` | NOT IMPLEMENTED (small migration) | 1 |
| 7 | Mission detail: overview, resources, instructions, steps (6A to 6C) | `missions/[code]/page.tsx`, `watch-panel.tsx`, steps | PARTIALLY IMPLEMENTED | 1 |
| 8 | Visual mission map, stages (5) | none | NOT IMPLEMENTED | 2 |
| 9 | Prerequisites and unlock rules, server-enforced (5.2) | none | NOT IMPLEMENTED (new `MissionPrerequisite`) | 2 |
| 10 | Mobile vertical map and list alternative (5.3) | none | NOT IMPLEMENTED | 2 |
| 11 | Practical workspace by course (6D) | evidence upload only | PARTIALLY IMPLEMENTED | 3 (non-code), 6 to 7 (code) |
| 12 | Monaco editor, live preview | none | NOT IMPLEMENTED | roadmap 6 |
| 13 | Safe code execution isolated from the app server | none | NOT IMPLEMENTED; needs isolated service | roadmap 7 |
| 14 | Submission types and validation (6E) | `Submission`, `EvidenceItem`, evidence tests (13) | PARTIALLY IMPLEMENTED | 3 |
| 15 | Submission history view | data exists; no history page | PARTIALLY IMPLEMENTED | 3 |
| 16 | Rubrics configurable per task (7.2) | `AssessmentRubric`, `RubricCriterion` | IMPLEMENTED in data, no editor | 4 |
| 17 | Score, grade, pass status, configurable thresholds (7.1) | `Assessment`, outcome enum; thresholds in code | PARTIALLY IMPLEMENTED | 4 |
| 18 | Visual feedback (gauge, criteria chart, history) (7.2) | per-criterion scores stored; no chart | PARTIALLY IMPLEMENTED | 4 |
| 19 | Written feedback with actions and next steps (7.3) | `Feedback`, `ActivityRecommendation` | PARTIALLY IMPLEMENTED | 4 |
| 20 | Reviewer workflow and override with reason and audit (7.5) | `AssessmentReview`; audit log in PR 50 | PARTIALLY IMPLEMENTED | 4 |
| 21 | AI assessment with schema validation, retries, provenance | `src/lib/ai/*`, 29 tests (fake provider) | PARTIALLY IMPLEMENTED (not verified live) | roadmap 3 |
| 22 | XP awarded only by verified server events (8.1) | reviewer-confirmed XP; ticking awards 0 | IMPLEMENTED | none |
| 23 | Auditable XP ledger, idempotency keys (8.1, 9) | only a running total (`xp`, `xpAwarded`) | NOT IMPLEMENTED | 5 |
| 24 | Configurable levels and names, global level separate from course (8.2) | fixed `XP_PER_LEVEL`, per department | PARTIALLY IMPLEMENTED | 5 |
| 25 | Achievement definitions and awarding (8.3) | tables only, never awarded | PARTIALLY IMPLEMENTED | 5 |
| 26 | Streaks in learner timezone, longest streak (8.4) | display only; programme timezone fixed | PARTIALLY IMPLEMENTED | 5 |
| 27 | Daily, weekly and bonus challenges (8.5) | `DailyMissionInstance`, `WeeklyMissionTemplate` | PARTIALLY IMPLEMENTED | 5 |
| 28 | Opt-in leaderboards, time-bounded, admin switch (8.6) | none | NOT IMPLEMENTED | 6 |
| 29 | Level-up and badge animations with reduced motion (8.7) | motion system exists | NOT IMPLEMENTED | 6 |
| 30 | Event engine with transaction and duplicate protection (9) | none | NOT IMPLEMENTED | 5 |
| 31 | Gamification notifications, preferences, no duplicates (12) | notification system exists | PARTIALLY IMPLEMENTED | 5 |
| 32 | Admin: mission editor, rubric editor, prerequisites, XP and badge configuration (11) | missions defined in code; admin curriculum page is read and resource workflow only | NOT IMPLEMENTED | 4 to 6 |
| 33 | Role-based admin permissions (11) | permission table (PR 50) | PARTIALLY IMPLEMENTED | needs PR 50 |
| 34 | Performance measured before and after (15) | no baseline exists | NOT IMPLEMENTED | before phase 1 |
| 35 | Security tests: IDOR, XP replay, locked-mission API access (16) | ownership and XP tests exist; new ones needed per phase | PARTIALLY IMPLEMENTED | every phase |
| 36 | XP 50 per task completion (8.1 table) | contradicts supervised-beta policy | CONFLICTING | decision needed |
| 37 | Public leaderboards for all learners (8.6) | privacy risk | CONFLICTING (make opt-in) | decision needed |
