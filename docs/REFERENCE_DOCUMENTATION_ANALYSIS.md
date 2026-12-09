# Reference documentation analysis

Date: 2026-12-09. Scope: the ten Markdown files in `docs/reference/` (the recovered archive). Method: every file was opened and read or, for long documents already known to the team, read by structure and compared with the current copies in `docs/`. Nothing here is treated as true until it is checked against the code (see `CURRENT_PLATFORM_AUDIT.md` and `REQUIREMENTS_TRACEABILITY_MATRIX.md`).

## 1. Documents inspected
| # | File | Size | What it is | Executed? |
|---|---|---:|---|---|
| 1 | `README_ARCHIVE_INDEX.md` | 1.8 KB | Index of the recovery. Says one referenced file (`JOKZET_Labs_Academy_Master_CPanel_Neon_Deployment.md`) could not be recovered, and warns the QA report may not be Academy-specific. | n/a |
| 2 | `JOKZET_Academy_Admin_Dashboard_Performance_UX_Improvement_Sprint.md` | 12 KB | A 13-phase **performance and admin UX directive** (audit, baseline, JS and animation reduction, query and index work, dashboard hierarchy, navigation groups, lazy charts, skeletons, reliability, security preservation, testing, targets: Lighthouse 85+, LCP under 2.5 s, INP under 200 ms, CLS under 0.1). | **No.** Never run. The Administration Centre was built from a different brief. |
| 3 | `JOKZET_Academy_Friday_90_Percent_Product_Improvement_Sprint.md` | 26 KB | The Friday readiness directive (benchmark, assessment resources, dashboard, enrolment correctness). | Yes (PRs 39, 40; `docs/FRIDAY_90_PERCENT_READINESS_REPORT.md`). **Superseded by #4.** |
| 4 | `JOKZET_Academy_Unified_Friday_90_Percent_Implementation_Master_Prompt.md` | 38 KB | Same directive plus the animated-background workstream (sections 15 to 18). | Yes (same PRs). Score reported honestly as 65 %, not 90 %. |
| 5 | `JOKZET_Academy_Implementation_Departments_Timetable_Resources_DeepSeek.md` | 25 KB | Enrolled-only departments, automatic course setup, DeepSeek assessment. | Yes (enrolments, add-a-course, AI pipeline). AI never verified against the real provider. |
| 6 | `JOKZET_Academy_Video_Resource_Research_and_Integration_Prompt.md` | 15 KB | Verified video research, **duration-aware assignment**, review workflow, player UX, remediation. | **Partly.** 34 resources approved and linked; duration-aware assignment, verified runtimes and segments, broken-link tracking and per-criterion remediation are not done. |
| 7 | `JOKZET_Labs_Academy_Implementation_Execution_Plan_Prompt.md` | 37 KB | Owner-approval execution plan: one initial course, expandable enrolment, credit policy, workstreams A to G, phases 0 to 9. | Mostly executed, in order, through the PRs of 12 to 19 November. |
| 8 | `JOKZET_QA_FINAL_REPORT.md` | 24 KB | A QA report for **a different product**: a six-page marketing site with one contact form and no sign-in, dated 1 November, 47 unit tests and 162 browser tests. | **Not applicable. Excluded** (see conflict C1). |
| 9 | `REMAINING_DEVELOPMENT_PHASES.md` | 48 KB | The roadmap written on 18 November. Content identical to `docs/REMAINING_DEVELOPMENT_PHASES.md` (only line endings differ). | Stale: many items since done (see matrix). |
| 10 | `SECURITY_AUDIT_REPORT.md` | 31 KB | The 18 November security audit. The copy in `docs/` is newer: it adds section 10, a remediation log. | Findings largely remediated (see matrix). |

## 2. Requirements extracted
- **Platform and learning engine** (docs 3 to 7): personalised plans, enrolment rules, timetable, missions with watch, do, experiment, show, assessment, feedback; supervised-beta credit policy (only a reviewer's confirmation awards XP).
- **Resources** (doc 6): free, embeddable, verified videos; watch time fitted to each learner's session length; admin review and audit trail; honest watch tracking; remediation by weak criterion.
- **AI** (docs 5, 6, 9): asynchronous, resilient, never fabricates a score, provider optional.
- **Administration** (doc 2, and the Administration Centre brief): fast, operational first screen, grouped permissioned navigation, lazy secondary charts, widgets that fail independently, no dependency on the AI provider.
- **Security** (docs 9, 10): credential protection, credit integrity, headers, backups, account recovery, audit logging.
- **Roadmap** (doc 9): the phases that remained on 18 November.

## 3. Conflicts, duplicates and stale items, with a recommended resolution
| ID | Conflict | Recommendation |
|---|---|---|
| C1 | `JOKZET_QA_FINAL_REPORT.md` describes a different product (marketing site, no authentication, 47 tests). Its numbers (162 browser tests, Lighthouse gate) do not describe the Academy (49 test files, 668 tests, 16 browser tests). | Exclude from all requirements. Move it out of the Academy reference set. |
| C2 | Doc 3 and doc 4 are two versions of one directive; doc 4 adds the animation workstream. | Treat doc 4 as authoritative; keep doc 3 only as history. |
| C3 | Doc 7 says "planning only"; the owner then instructed implementation in chat. | The later written instruction wins (already followed). |
| C4 | Doc 9 is the 18 November roadmap; much is done (credential rotation, credit policy, learner home, enrolment, CSP, backups on account). Doc 10 in the archive lacks the remediation log that `docs/SECURITY_AUDIT_REPORT.md` has. | Use `docs/` copies; supersede doc 9 with `UPDATED_DEVELOPMENT_ROADMAP.md`. |
| C5 | Doc 6 uses statuses `VERIFIED` and `BROKEN`; the database has `DRAFT`, `PENDING_REVIEW`, `APPROVED`, `REJECTED`, `ARCHIVED` (and `RECOMMENDED` in the unmerged PR 50). | Keep the database states; record "verified" as `lastVerifiedAt` and "broken" as a failed link check, not as new states. |
| C6 | Doc 2 lists navigation groups (Operations, Learning Management, Assessment, Insights, System) with pages that do not exist (Courses, Enrolments, Analytics, Reports, Notifications, Settings). The "no dead links" rule from the Administration Centre brief forbids listing them early. | Add each entry only when its page exists; adopt the grouping once there are enough pages. |
| C7 | The current directive adds scope that no earlier document or roadmap contains: Monaco editor, code execution, SQL, cybersecurity and cloud labs, a website studio, subscriptions, payments, organisation management. It conflicts with the supervised-beta posture and with the current hosting (shared cPanel, no containers). | Needs owner decisions on priority, hosting for execution environments, and payment provider before design (see roadmap phases 7 to 9). |
| C8 | Docs 5 and 9 name DeepSeek as the single provider; the code now supports DeepSeek and Gemini behind `AI_PROVIDER`. | Update the docs; DeepSeek remains the default. |
| C9 | The archive says the deployment document is missing. | Not needed: deployment is documented in `docs/CPANEL_DEPLOYMENT_REPORT.md` and `deploy/cpanel/README.md`. |

## 4. Proposed versus implemented
A requirement in these documents is a proposal until the matrix cites evidence in the code or in test results. Notable cases where a document sounds finished but the code is not: **duration-aware video assignment** (every resource has no recorded runtime), **real AI scoring** (never called successfully; the one live attempt was refused for no provider credit), **audit logging** (role changes only on master; the full log is in PR 50, unmerged).
