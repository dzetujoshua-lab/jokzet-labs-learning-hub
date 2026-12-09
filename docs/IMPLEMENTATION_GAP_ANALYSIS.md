# Implementation gap analysis

Date: 2026-12-09. Built from `REQUIREMENTS_TRACEABILITY_MATRIX.md`. Priorities: P0 blocks safe or honest operation, P1 needed for a dependable pilot, P2 improves the product, P3 expansion that needs owner decisions. Effort figures are rough estimates, not commitments.

## 1. Critical blockers
1. **AI assessment has never worked against a real provider.** The provider account has no credit and no paid Gemini key exists. Until one real submission is scored and compared with a reviewer, "AI-assessed" is an untested claim. Needs the owner (funding).
2. **No account recovery.** No password reset or email system. Needs the owner to choose an email sender.
3. **No multi-factor authentication for staff**, while staff now control roles, publication and suspensions.
4. **No performance measurement.** The slowness feedback cannot be acted on responsibly without a baseline.
5. **In-flight database migration** (PR 50) must be applied in the right order before its release is switched in, or learner resource pages break (the new code reads new columns).

## 2. Gaps by area
| Area | Gap | Depends on | Risk if ignored | Effort |
|---|---|---|---|---|
| Security | Password reset, email verification | Email provider and sender domain (owner) | Lockouts; support burden | 3 to 5 days |
| Security | Staff MFA (TOTP) | None | Admin takeover | 3 to 4 days |
| Security | Remove `'unsafe-inline'` from the CSP (nonces) | Next.js nonce support, test of every page | XSS impact | 2 to 4 days |
| Security | Off-account backup | A destination (owner) | Single point of loss | 1 day |
| Security | Monitoring and alerts | A service choice (owner) | Silent failure | 1 to 2 days |
| Security | Audit log, extra roles | PR 50, migration approval | Unaccountable admin actions | merged work, 1 day to deploy |
| Performance | Baseline, then fixes: lazy charts, independent widgets, query consolidation, animation budget | Measuring first | Slow pages persist | 1 day to measure, 3 to 6 days to fix |
| Learning content | Level 1 and above; the 47-mission framework reviewed and published | Curriculum Manager review (owner) | Learners run out of material | weeks, owner-bound |
| Resources | Recorded runtimes; duration-aware session fitting; resources for SYS-L0-01 | Runtime data (research) | Sessions mis-sized | 3 to 5 days code, research bound |
| Resources | Criterion-linked remediation | A link table (migration) | Generic feedback | 2 to 3 days |
| Learning | Certificates | Product decision on what a certificate certifies (credit policy) | None yet | 3 to 5 days |
| Admin | Reports, analytics, notifications, settings, monitoring pages | Phase 3 first | Incomplete Centre | 2 to 3 days each |
| Quality | CI gate (lint, types, tests) and browser tests in CI | A test database in CI | Regressions reach release | 1 to 2 days |
| Accessibility | Automated scan, screen-reader pass, tablet check | None | Exclusion; compliance | 2 days |
| Workspace | Monaco and safe HTML, CSS, JavaScript preview | Security design | See below | 1 to 2 weeks |
| Workspace | Server-side code or SQL execution | A separate isolated execution service (not the web server) | Highest-risk feature | 3 to 6 weeks |
| Labs | SQL, cybersecurity, cloud, AI, site-builder environments | Execution service; legal boundaries for security labs | Safety and legal | 4 to 8 weeks each |
| Business | Subscriptions, payments, organisations | Provider and business model decisions (owner) | Rework | 4 to 8 weeks |

## 3. Why the practical workspace and labs need their own decision
- **Hosting:** the application runs on shared cPanel hosting. It cannot safely run learner code, containers or per-learner databases. Any execution has to happen in a separate, isolated service (for example short-lived containers with no network, CPU and memory limits, and no access to application secrets), never in the web process.
- **A safe middle step exists:** an in-browser editor with a sandboxed preview for HTML, CSS and JavaScript (an iframe with a restrictive `sandbox` attribute and a separate origin or `srcdoc`) runs on the learner's own device, so it needs no server execution. It still needs its own CSP and review.
- **Security labs** must stay inside legal, authorised, isolated targets (the lessons already say "scan only your own lab").
- These are not in any earlier roadmap and conflict with the current supervised-beta focus, so they are sequenced after the pilot basics.

## 4. Performance and UI/UX issues to resolve (suspected, to be proved by measurement)
Admin overview does about 21 parallel queries on every request; secondary charts load eagerly; the animated background loads on every signed-in page; widgets fail together; no skeleton for slow sections; first request after a release is slow while the server warms.

## 5. Files likely to require modification (by phase)
| Work | Likely files |
|---|---|
| Finish phase 3 | merge PR 50; deploy order only |
| Password reset and email | new `src/lib/email/*`, `src/lib/auth/reset.ts` (an owner reset script exists untracked), `src/app/(auth)/*`, `prisma/schema.prisma` (reset tokens), `tests/auth.test.ts` |
| Staff MFA | `src/lib/auth/*`, `prisma/schema.prisma` (secrets, recovery codes), staff settings page, `tests/auth.test.ts` |
| CSP nonces | `next.config.ts`, `src/proxy.ts`, `src/app/layout.tsx`, `tests/security-headers.test.ts` |
| Performance work | `src/lib/admin/overview.ts`, `src/app/(admin)/admin/page.tsx`, `src/components/admin/admin-charts.tsx`, `src/components/home/doodles.css`, `src/app/(app)/loading.tsx`, `next.config.ts` |
| Duration-aware resources | `prisma/curriculum/resources.ts`, `src/lib/plan/generate.ts`, `src/components/missions/*`, `src/lib/resources/service.ts` |
| Criterion remediation | `prisma/schema.prisma` (link table), `src/components/assessments/prepare-panel.tsx`, `src/lib/resources/service.ts` |
| Certificates | new `src/lib/certificates/*`, schema, learner and public verify pages |
| Browser workspace | new `src/components/workspace/*`, CSP changes in `next.config.ts`, new route group |
| CI | `.github/workflows/ci.yml` (new), `playwright.config.ts` |

## 6. Tests required to validate each phase
Security items: abuse and negative-path tests (token reuse, expiry, enumeration, rate limits), CSP header tests and a browser pass for broken inline scripts. Performance: before and after Lighthouse and bundle size on the same machine, query counts per page. Resource work: runtime arithmetic, long-video splitting, no learner leakage. Workspace: attempts to escape the sandbox, access cookies or the parent page, network use, infinite loops, large output. Every phase: lint, typecheck, unit and integration, browser tests (desktop and phone), permission and cross-user tests, production build.
