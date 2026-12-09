# Requirements traceability matrix

Date: 2026-12-09. Base: master `dd79a18`. Status values: IMPLEMENTED, PARTIALLY IMPLEMENTED, NOT IMPLEMENTED, BROKEN, NEEDS VERIFICATION, CONFLICTING REQUIREMENT. Every status cites code or test evidence. "PR 50" is the open, unmerged Administration Centre phase 3. Sources: A = Admin Performance sprint, B = Friday/Unified sprint, C = Departments/DeepSeek directive, D = Video resource directive, E = Execution plan, F = Remaining phases, G = Security audit, H = the current engineering directive.

## A. Core platform
| Requirement | Source | Current implementation | Evidence | Status | Priority |
|---|---|---|---|---|---|
| Registration with 18+ confirmation | E, H | Register form, age confirmation stored | `tests/auth.test.ts`, `age-confirmation.test.ts`, `e2e/public-and-auth.spec.ts` | IMPLEMENTED | Done |
| Sign-in, server-side sessions, safe password storage | G, H | argon2id, hashed session tokens, `__Host-` cookie | `src/lib/auth/password.ts`, `cookie.ts`; `auth.test.ts` (12) | IMPLEMENTED | Done |
| Sign-in and registration rate limiting | G, H | Per-address, per-email and global limits | `src/lib/ratelimit.ts`; `security-hardening.test.ts` (28) | IMPLEMENTED | Done |
| Account lockout | G | Schema fields exist, never used | 0 uses of `failedLogins`/`lockedUntil` in `src/` | PARTIALLY IMPLEMENTED | Low |
| Password reset by email | F, G, H | None | 0 matches for reset, SMTP or mail | NOT IMPLEMENTED | **P0** |
| Email verification | H | None | 0 matches | NOT IMPLEMENTED | P1 |
| Multi-factor authentication for staff | H | None | 0 matches | NOT IMPLEMENTED | **P0** |
| Role-based access (learner, admin, curriculum manager, reviewer) | E, G, H | Role read from the database each request; services re-check | `src/lib/auth/dal.ts`; `admin-centre.test.ts`, `admin-phase2.test.ts` | IMPLEMENTED | Done |
| Support Admin and System Operator roles, permission table | Admin brief | In PR 50 only | PR 50 `src/lib/auth/permissions.ts`, `tests/admin-phase3.test.ts` (22) | PARTIALLY IMPLEMENTED (unmerged) | P1 |
| User profiles, privacy centre, export and deletion | E, G | Settings, privacy centre, data export, account deletion | `account-deletion.test.ts`, `data-export.test.ts`, `privacy-*.test.ts` | IMPLEMENTED | Done |
| Learner dashboard | B | Three-column layout, real data | `learner-home.test.ts` (12), `dashboard-layout.test.ts` (16), e2e | IMPLEMENTED | Done |
| Staff and admin dashboards | A, H | Administration Centre phases 1 and 2 | `admin-centre.test.ts`, `admin-phase2.test.ts`, `e2e/admin-centre.spec.ts` | IMPLEMENTED | Done |
| Course selection, enrolment, adding a course | C, E | Wizard, add-course with timetable check | `enrolment.test.ts` (13), `onboarding-flow.test.ts` (18), e2e | IMPLEMENTED | Done |
| Learning duration configuration | E, H | Duration choices and dates in onboarding | `plan-generate.test.ts`, e2e wizard | IMPLEMENTED | Done |
| Progress tracking | B, H | Activity records, plan completion, reviewer-confirmed XP; no mastery percentage by design | `learner-home.test.ts`, `reviews.test.ts` | PARTIALLY IMPLEMENTED | P2 |

## B. Academy learning engine
| Requirement | Source | Current implementation | Evidence | Status | Priority |
|---|---|---|---|---|---|
| Department and course management in the app | H | Programmes defined in code and seed; catalogue read from the database; no admin create or edit | `src/lib/departments.ts`, `prisma/seed.ts` | PARTIALLY IMPLEMENTED | P2 |
| Curriculum, syllabus and timetable generation | C, E | Plan generator, reschedule, catch-up | `plan-generate.test.ts`, `reschedule*.test.ts` | IMPLEMENTED | Done |
| Curriculum breadth | B, F | Level 0 only: 18 lessons; 47-mission framework is draft | `prisma/curriculum/level0.ts`, `framework/` | PARTIALLY IMPLEMENTED | P1 |
| Video learning resources | B, D | 34 approved resources on 17 of 18 lessons; content not watched in full; no recorded runtimes | `approved-catalogue.test.ts`; live count 34 | PARTIALLY IMPLEMENTED | P1 |
| Duration-aware video assignment | D | None: `durationMinutes` empty on every resource | `prisma/curriculum/resources.ts` | NOT IMPLEMENTED | P1 |
| Resource review and publish workflow | D, Admin brief | File-based approval on master; database workflow in PR 50 | PR 50 `src/lib/resources/workflow.ts` | PARTIALLY IMPLEMENTED (unmerged) | P1 |
| Broken-link detection | D | "Verify links now" action, link-age flag | `src/lib/admin/quality.ts`; `admin-phase2.test.ts` | PARTIALLY IMPLEMENTED (never run live) | P2 |
| Honest watch tracking, no false completion | B, D | Engagement advisory only, never awards credit | `tests/resources.test.ts`, `assessment-resources.test.ts` | IMPLEMENTED | Done |
| Practical missions (watch, do, experiment, show) | B, E | Mission page, steps, evidence | `missions.test.ts`, `mission-drafts.test.ts` | IMPLEMENTED | Done |
| Assessment: rubric, self-assessment, reviewer confirmation | E, G | Implemented; XP only on reviewer confirmation | `assessments.test.ts`, `reviews.test.ts`, `p0-integrity-access.test.ts` | IMPLEMENTED | Done |
| Remediation resources by weak rubric criterion | B, D | Mission-level only; no criterion link | `src/components/assessments/prepare-panel.tsx` | PARTIALLY IMPLEMENTED | P2 |
| Certificates | H | None | 0 matches | NOT IMPLEMENTED | P2 |
| Learner portfolios | H | Portfolio page and projects; no public sharing | `src/app/(app)/portfolio`, `portfolio-analytics.test.ts` | PARTIALLY IMPLEMENTED | P2 |

## C. Practical workspace
| Requirement | Source | Current implementation | Evidence | Status | Priority |
|---|---|---|---|---|---|
| Monaco code editor | H | None | 0 matches for `monaco`; no dependency | NOT IMPLEMENTED | P3 |
| HTML, CSS and JavaScript execution with safe live preview | H | None (the only iframe is the YouTube player) | `src/components/missions/watch-panel.tsx` | NOT IMPLEMENTED | P3 |
| Project saving for code | H | Evidence upload only | `src/lib/evidence/*` | NOT IMPLEMENTED | P3 |
| Automated code assessment | H | The AI reads submitted evidence; it executes nothing | `src/lib/ai/package.ts` | NOT IMPLEMENTED | P3 |

## D. Interactive labs
| Requirement | Source | Current implementation | Evidence | Status | Priority |
|---|---|---|---|---|---|
| SQL, cybersecurity, cloud, AI and website-studio environments | H | None. Lessons ask learners to use their own virtual machine or cloud account. | 0 matches for lab, runner or SQL engines | NOT IMPLEMENTED | P3 |
| Sandboxing of any execution | H | Not applicable until execution exists; rule recorded | n/a | NEEDS VERIFICATION (design) | P3 |

## E. AI learning intelligence
| Requirement | Source | Current implementation | Evidence | Status | Priority |
|---|---|---|---|---|---|
| DeepSeek assessment integration | C, H | Complete in code; never succeeded against the real provider (live attempt refused: no credit) | `ai-assessment.test.ts` (fake provider); live job code BILLING | PARTIALLY IMPLEMENTED | **P0** |
| Second provider (Gemini) | H | Adapter and tests; unverified against the real API | `tests/ai-assessment.test.ts` Gemini block | PARTIALLY IMPLEMENTED | P1 |
| Provider failure never produces a score; resilient jobs | C, A | Parked on billing or key faults, retries, escalation, admin re-run | `jobs.ts`, `ai-assessment.test.ts` | IMPLEMENTED | Done |
| Personalised learning plans | C, E | Implemented | `plan-generate.test.ts` | IMPLEMENTED | Done |
| Performance analysis and recommendations | H | Weak-skill tags and mission-level next steps; a recommendation model exists | `src/lib/plan/home.ts` | PARTIALLY IMPLEMENTED | P2 |
| Evidence-based grading with strict validation | C | Only the learner's own evidence; strict validator; low confidence goes to a person | `src/lib/ai/validate.ts`, `package.ts` | IMPLEMENTED | Done |

## F. Business and platform management
| Requirement | Source | Current implementation | Evidence | Status | Priority |
|---|---|---|---|---|---|
| Subscription management and payments | H | None (push subscriptions only) | 0 matches for payment providers | NOT IMPLEMENTED | P3 (needs decision) |
| Staff permissions | G, H | Admin, curriculum manager, reviewer on master | `dal.ts`; tests above | IMPLEMENTED | Done |
| Curriculum reviewer workflow | D, H | See resource workflow row | PR 50 | PARTIALLY IMPLEMENTED | P1 |
| Administrative analytics | A, H | Dashboard figures, charts, activity; no reports | `src/lib/admin/overview.ts` | PARTIALLY IMPLEMENTED | P2 |
| Notifications | H | Reminders: in-app, browser, optional push; cron live; no email | `notifications.test.ts`, cron heartbeat | PARTIALLY IMPLEMENTED | P2 |
| Organisation management | H | None | 0 matches | NOT IMPLEMENTED | P3 (needs decision) |

## G. Security
| Requirement | Source | Current implementation | Evidence | Status | Priority |
|---|---|---|---|---|---|
| Input validation | G, H | Zod on server actions and routes | `src/lib/*/schema.ts`, `validation.ts` | IMPLEMENTED | Done |
| CSRF protection | G | Origin check on cookie-authenticated route handlers; server actions use Next's same-origin protection | `src/lib/http.ts`; `security-routes.test.ts` (8) | IMPLEMENTED | Done |
| SQL injection prevention | G | Prisma; raw SQL only as tagged templates | `src/lib/ratelimit.ts` | IMPLEMENTED | Done |
| XSS defence (CSP) | G | CSP enforced, but scripts allow `'unsafe-inline'` | `next.config.ts` | PARTIALLY IMPLEMENTED | P1 |
| IDOR and ownership | G | Server-scoped queries; cross-user tests | `p0-integrity-access.test.ts`, `reviews.test.ts` | IMPLEMENTED | Done |
| File upload security | G | Magic-byte sniffing, size caps, quota, secret scan, sandboxed streaming | `src/lib/evidence/files.ts`, `stream.ts`; `evidence.test.ts` (13) | IMPLEMENTED | Done |
| SSRF | G, D | No server fetch of learner links; host allow-list for resources | `src/lib/resources/embed.ts`; `resources.test.ts` | IMPLEMENTED | Done |
| Secrets and database credentials | G | Environment only; limited database role; owner password rotated | `docs/SECURITY_AUDIT_REPORT.md` section 10 | IMPLEMENTED | Done |
| Off-account evidence backup | G | On-account copy only | same | PARTIALLY IMPLEMENTED | P1 |
| Audit logging | G, Admin brief | Role history only on master; full log in PR 50 | `RoleAudit`; PR 50 `AuditLog` | PARTIALLY IMPLEMENTED (unmerged) | P1 |
| Monitoring and alerting | F | Heartbeat only | cron route | NOT IMPLEMENTED | P1 |
| Secure execution of learner code | H | Not applicable yet | n/a | NEEDS VERIFICATION (design) | P3 |

## H. Performance, accessibility and quality
| Requirement | Source | Current implementation | Evidence | Status | Priority |
|---|---|---|---|---|---|
| Measured performance baseline and targets (Lighthouse 85+, LCP, INP, CLS) | A | Never measured | no results exist | NEEDS VERIFICATION | **P0** |
| Database query efficiency | A | 67 indexes; the admin overview runs about 21 queries per request, unmeasured | `src/lib/admin/overview.ts` | NEEDS VERIFICATION | P1 |
| Lazy secondary charts, skeletons, independent widgets | A | Charts load with the page; one query failure fails the page | `src/app/(admin)/admin/page.tsx` | NOT IMPLEMENTED | P1 |
| Mobile responsiveness | A, B | Checked at 375 px for learner and admin dashboards, no overflow; tablet not tested | browser checks, `e2e` | PARTIALLY IMPLEMENTED | P2 |
| Accessibility | A, B | Labels, roles, reduced motion; no automated scan or screen-reader pass | component code | PARTIALLY IMPLEMENTED | P2 |
| Error handling states | A | `error.tsx`, `loading.tsx` per area | `src/app/(app)/error.tsx`, `loading.tsx` | PARTIALLY IMPLEMENTED | P2 |
| Automated browser tests | B | 16 passing locally; not in CI | `e2e/` | PARTIALLY IMPLEMENTED | P1 |
| CI gate | F | None | `.github/workflows` has the release build only | NOT IMPLEMENTED | P1 |

## I. Documentation conflicts
| Requirement | Source | Current implementation | Evidence | Status | Priority |
|---|---|---|---|---|---|
| QA report for another product | `JOKZET_QA_FINAL_REPORT.md` | Not Academy | `REFERENCE_DOCUMENTATION_ANALYSIS.md` C1 | CONFLICTING REQUIREMENT | Info |
| Resource status names `VERIFIED`, `BROKEN` | D | Database states differ | `schema.prisma` `ApprovalStatus` | CONFLICTING REQUIREMENT | Info |
| Admin navigation groups with pages that do not exist | A | Only existing pages listed | `admin-nav.tsx` | CONFLICTING REQUIREMENT | Info |
| Editor, labs, payments, organisations versus supervised beta and cPanel hosting | H | Out of current scope | `IMPLEMENTATION_GAP_ANALYSIS.md` | CONFLICTING REQUIREMENT | Decision needed |
