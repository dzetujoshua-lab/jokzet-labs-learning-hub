# Current platform audit

Date: 2026-12-09. Base: master `dd79a18` (Administration Centre phase 2). Method: read-only inspection of the code, schema, tests and the live health endpoint; no application code was changed. Items marked "not measured" were not measured.

## 1. Architecture discovered
| Area | Finding | Evidence |
|---|---|---|
| Application | Next.js 16.4.6, React 19.3, TypeScript, Tailwind 4.3, in `jokzet-command-center/`; the Base44/Vite app at the repository root is a legacy reference and is untouched | `package.json` |
| Data | PostgreSQL on Neon through Prisma 7.10 (driver adapter); 66 models, 21 migrations, 67 `@@index` entries | `prisma/schema.prisma`, `prisma/migrations/` |
| Authentication | Own implementation: argon2id (`@node-rs/argon2`, 19 MiB, 2 passes), server-side sessions with hashed tokens, `__Host-` cookie, httpOnly, secure, sameSite lax | `src/lib/auth/password.ts`, `cookie.ts`, `sessions.ts` |
| Authorization | Role read from the database on every request; `requireRole` in the learner area; services re-check | `src/lib/auth/dal.ts` |
| Routing | Route groups `(public)`, `(auth)`, `(account)`, `(app)`, `(admin)`; `proxy.ts` does the optimistic signed-out redirect | `src/app`, `src/proxy.ts` |
| AI assessment | One job per submission, atomic claim, bounded retries, daily budgets, strict validator, escalation to a person; providers DeepSeek and Gemini behind `AI_PROVIDER`; cron-driven | `src/lib/ai/*`, `src/app/api/cron/dispatch/route.ts` |
| Hosting | cPanel (CloudLinux, Node 24, Passenger/LiteSpeed); builds on GitHub Actions; the owner fetches, switches and restarts a release in the cPanel Terminal | `.github/workflows/cpanel-release.yml`, `deploy/cpanel/README.md` |
| Operations | Reminders cron with heartbeat; nightly evidence backup (on the same account) | `src/app/api/cron/dispatch/route.ts` |
| Charts and motion | recharts on the client; one CSS-only animation system, reduced-motion aware | `src/components/home/doodles.css`, `src/components/admin/admin-charts.tsx` |

## 2. Live state (as last confirmed)
Live release `run15` confirmed by the owner (dashboard and admin dashboard showing); `run16` (Admin phase 2) built but not confirmed live. Production holds 10 accounts, 34 approved learning resources linked to 17 of 18 lessons, one AI job (stopped: provider refused for no credit). PR 50 (Administration Centre phase 3, with a database migration) is open and **not applied to production**.

## 3. Existing features verified (code and tests)
- **Registration, sign-in, sessions, rate limiting:** `tests/auth.test.ts` (12), `age-confirmation.test.ts`, `security-hardening.test.ts` (28), e2e registration and sign-in (`e2e/public-and-auth.spec.ts`).
- **Onboarding, personalised plan, timetable, reschedule:** `onboarding-flow.test.ts` (18), `plan-generate.test.ts`, `plan-service.test.ts`, `reschedule*.test.ts`, `timetable*.test.ts`; e2e wizard to home.
- **Enrolment and adding a course:** `enrolment.test.ts` (13); e2e second course.
- **Learner dashboard and search:** `learner-home.test.ts` (12), `dashboard-layout.test.ts` (16); e2e.
- **Missions, evidence, assessments, reviewer-confirmed credit:** `missions.test.ts`, `evidence.test.ts` (13), `assessments.test.ts`, `reviews.test.ts`, `p0-integrity-access.test.ts` (6).
- **AI assessment pipeline (with a fake provider):** `ai-assessment.test.ts` (29).
- **Learning resources:** 34 approved and linked (`approved-catalogue.test.ts`), the preparation panel on lessons and assessments (`assessment-resources.test.ts`).
- **Administration Centre phases 1 and 2:** `admin-centre.test.ts`, `admin-phase2.test.ts`; e2e for access and navigation.
- **Privacy:** account deletion, data export, privacy centre and policy tests.
- Full suite at the phase 2 merge: **49 files, 668 tests passing**, production build compiling.

## 4. Missing or incomplete (from code search)
Zero matches in `src/` and `prisma/schema.prisma` for: a code editor (Monaco), code execution or a sandbox runner (`child_process`, `vm`, containers), SQL or other lab environments, payments or billing (Stripe, Paystack, Flutterwave), subscriptions in the commercial sense (the only matches are browser push subscriptions), certificates, organisation or tenant management, password reset, email sending, email verification, multi-factor authentication, error monitoring. The account-lockout fields `failedLogins` and `lockedUntil` exist in the schema and are used **nowhere** (rate limiting covers sign-in instead).

## 5. Critical and notable security risks (with evidence)
| # | Risk | Severity | Evidence |
|---|---|---|---|
| 1 | **No account recovery**: no password reset, no email system. A learner or staff member who forgets a password is locked out unless the owner intervenes at the database. | High | 0 matches for reset, SMTP or mail in `src/` |
| 2 | **No multi-factor authentication for staff**, including Academy Admins who now control roles, resource publication and suspensions. | High | 0 matches for MFA or TOTP |
| 3 | **CSP allows `'unsafe-inline'` scripts**, which weakens the XSS defence the policy exists to give. | Medium | `next.config.ts`: `script-src 'self' 'unsafe-inline'` |
| 4 | **Administrative actions are only partly audited on master**: role changes are recorded; resource decisions, suspensions, AI re-runs and provider checks are not, until PR 50 is merged and migrated. | Medium | `RoleAudit` only on master; `AuditLog` is in PR 50 |
| 5 | **No monitoring or alerting** beyond a scheduler heartbeat; a failure is noticed when someone looks. | Medium | no error-tracking dependency |
| 6 | **Evidence backups live on the same hosting account**; an account-level loss loses both. Production holds no evidence yet. | Medium | `docs/SECURITY_AUDIT_REPORT.md` section 10 (PARTIAL) |
| 7 | **The host overrides some security headers** (`X-Frame-Options`, a shorter `Permissions-Policy`); `frame-ancestors 'none'` in the CSP still covers framing. | Low | live header check on 18 November |
| 8 | **Dead lockout fields** invite a false belief that accounts lock. | Low | 0 uses |
| 9 | **Learner-code execution does not exist**, so there is no exposure today; building it would be the highest-risk change in the roadmap and must never run on the web server. | Future | requirement in the current directive |
Controls verified as present: parameterised data access (Prisma; the raw queries use tagged templates), Origin checks on cookie-authenticated route handlers (`src/lib/http.ts`), upload validation (magic-byte sniffing, per-kind size limits, 500 MiB per-account quota, secret scanning, sandboxed streaming CSP), host allow-list and no server-side fetching of learner links (SSRF), object-level ownership tests, limited database role for the application, rotated database credentials, HSTS and an enforced CSP.

## 6. Performance and UI/UX issues
- **Performance has never been measured.** There is no Lighthouse, LCP, INP or bundle-size record, so the "site is too slow" feedback is unexplained. Candidate causes visible in the code (not yet proved): the admin overview issues about 21 parallel queries per request and is recomputed every time; charts are client-side recharts with no lazy loading; every signed-in page carries the animated background and per-page transitions; the host is a shared cPanel server with a first-request compile cost.
- The two themes (learner and admin) are separate by design.
- Admin widgets do not fail independently: one failing query fails the page (the overview is one `Promise.all`).
- Accessibility: labelled controls, roles, reduced-motion support and 375 px checks exist; there is no automated accessibility scan and no screen-reader pass.
- Tablet layout was never separately tested.

## 7. Content issues
Only Level 0 is published (18 lessons across 9 programmes); the 47-mission framework is draft and unpublished. Resources have no recorded runtime, so session-length fitting is impossible. Three lessons lack a main resource.
