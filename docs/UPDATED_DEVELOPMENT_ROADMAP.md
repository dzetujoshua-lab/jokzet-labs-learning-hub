# Updated development roadmap

Date: 2026-12-09. Supersedes `docs/REMAINING_DEVELOPMENT_PHASES.md` (18 November). Each phase is small, ends with the quality gates (build, types, lint, unit and integration tests, permission and security tests, browser checks where relevant), and needs the owner's approval to start. Nothing is deployed, migrated in production, or merged without that approval.

## Phase 0: close what is open (days)
1. Confirm release `run16` (Admin phase 2) is live (owner checks the new menu entries).
2. Merge PR 50 when its full suite is green; **apply its migration to production before switching its release** (restore point first). Build and switch.
3. Merge this documentation branch.

## Phase 1: safe operation (about 2 weeks)
| Step | Needs from the owner |
|---|---|
| 1a. Measure performance (Lighthouse, bundle size, query counts, the slow pages) and write the baseline | nothing |
| 1b. Password reset by email and email verification | an email sender and domain |
| 1c. Staff multi-factor authentication | nothing |
| 1d. Monitoring and alerts; off-account evidence backup | a service and a backup destination |
| 1e. CI gate and browser tests in CI | nothing |

## Phase 2: performance and admin experience (about 1 to 2 weeks, after 1a)
Fix what the measurements show, highest impact first: consolidate or cache the admin overview queries safely (no cross-user leakage), lazy-load secondary charts, make widgets fail independently with skeletons and retry, budget the animated background on slow devices. Add Reports, Analytics, Notifications and Settings pages to the admin navigation as each exists.

## Phase 3: real AI assessment (about 1 week once credit exists)
Owner funds DeepSeek or provides a paid Gemini key. Run the provider check, score about ten real submissions, compare with a reviewer, tune the confidence threshold, and only then describe AI results to learners as dependable.

## Phase 4: content and learning engine (weeks, owner-bound)
Curriculum Managers review the 47-mission framework and publish Level 1. Record runtimes for resources and make session planning duration-aware; criterion-linked remediation (small migration); a main resource for SYS-L0-01 and the two partial lessons; certificates once the owner defines what a certificate certifies.

## Phase 5: tighten the web security posture (about 1 week)
Remove `'unsafe-inline'` from the CSP with nonces; automated accessibility scan; screen-reader and tablet checks.

## Phase 6: browser practical workspace (about 2 weeks, after a security design)
In-browser editor with a sandboxed HTML, CSS and JavaScript preview that runs on the learner's device, project saving, and tasks that use it. No server-side code execution.

## Phase 7: isolated execution and labs (months, owner decision)
Only after the owner approves hosting for it: a separate isolated service for SQL and server-side tasks; then cybersecurity, cloud and AI labs, each with its own threat model and legal boundaries.

## Phase 8: business features (months, owner decision)
Subscriptions, payments and organisation management once the business model and payment provider are chosen.

## Dependencies
Phase 1b needs an email provider; Phase 2 needs 1a; Phase 3 needs funding; Phase 4 needs reviewers; Phases 6 and 7 need a written security design first; Phase 8 needs decisions. Phase 0 comes first because the open migration changes columns the live code will read.

## Requirements that cannot be completed safely yet
Server-side execution of learner code on the current hosting (it would expose the application). Payments before a provider and policy exist. Any claim that AI scores are dependable before Phase 3.
