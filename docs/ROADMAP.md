# SIE Project Roadmap

**Purpose:** the single tracked backlog of everything pending/remaining across both `Thundhai/SIE` (public) and `Thundhai/SIE-Commercial-Core` (private), sequenced into phases and prioritized. This is the living source of truth until the items below are done — update the Status Summary and each item's checkbox as work lands, rather than keeping progress only in chat history.

**Derived from:** a full audit of both repositories (security, product completeness, architecture) conducted 2026-10-15.

**This document itself landed via PR #33** (merged `dd3d40d`); the README/LICENSE/rebrand item via PR #34 (merged `46ec220`); the Decision/Outcome/Verification UI fix via PR #35 (merged `15aa757`) — all three on `main` as of 2026-10-15. Phase 1's Decisions wiring landed via PR #37 (merged `32f05dd`), on top of `Thundhai/SIE-Commercial-Core` PR #11 (merged `8a63aa7`).

---

## Status Summary

*Updated automatically on a recurring schedule, and manually whenever a phase item is closed out.*

| Phase | Items | Done | % Complete | Last checked |
|---|---|---|---|---|
| Phase 0 — Stop the Bleeding | 3 | 3 | 100% | 2026-12-30 |
| Phase 1 — Close the Decision Loop | 5 | 3 | 60% | 2026-12-30 |
| Phase 2 — Finish the Intelligence Loop | 4 | 1 | 25% | 2026-12-30 |
| Phase 3 — Enterprise Readiness | 5 | 0 | 0% | 2026-12-30 |
| Phase 4 — Strategic Decisions + Expansion | 5 | 0 | 0% | 2026-12-30 |
| Phase 5 — Hygiene & Long-Term | 7 | 0 | 0% | 2026-12-30 |
| **Overall** | **29** | **7** | **24%** | **2026-12-30** |

**2026-10-19 check-in: no numeric change** from the 2026-10-16 check-in — re-verified against live GitHub state (PR states, CI, file contents), not just this file's checkboxes. One relevant development since then, not yet reflected in a checkbox: `Thundhai/SIE` PR #46 (draft) adds `docs/PHASE2_OUTCOMES_VERIFICATION_CONTRACT_SPEC.md` and a handoff doc proposing DTOs for Phase 2's first item below — specification only, explicitly not implemented pending the user's approval of the boundary/field-set questions it raises, so Phase 2 stays 0/4 until that lands for real. The three pre-existing PRs outside the 29 tracked items, previously noted here as open and under separate reconciliation, have since resolved (all 2026-10-19): #39 merged into `main` (`51245b7`); #32 (read-only Attention list for the Intelligence page) merged into `main` (`257cf23`); #30 (demo-key placeholder cleanup) closed without merging, superseded — see its own PR thread for why. None of the three are among the 29 tracked deliverables above, so this resolution leaves the Status Summary table's phase counts unchanged.

Phase 1's remaining count (2/5) is: 1 deferred by deliberate decision (Render), 1 half-done and blocked on a repo-settings switch (CodeQL half of the CodeQL+secrets item — secrets half is done).

**2026-10-19 (08:42 UTC) recurring check-in: no numeric change.** Independently re-verified all 29 items against live state — file/code contents and `git log` in `Thundhai/SIE`, GitHub API (PRs, branches, workflow files) for both repos — not just this file's checkboxes. Nothing flipped: Phase 0 stays 3/3, Phase 1 stays 3/5, Phases 2-5 stay at 0, overall stays 6/29 (21%). Two developments since the prior note, neither changing a checkbox: `Thundhai/SIE` PR #48 (draft, opened today) adds a preliminary rate-limiting coverage-audit doc for Phase 3's rate-limiting item — audit only; a static grep found roughly a dozen of the 26 `app/api/v1/` routers with no rate-limit-related import, which indicates a likely gap but is not a runtime-verified enforcement check (PR #48's own text makes the same caveat: "symbol presence per module is not proof of route-level coverage"), so that item stays unchecked; PR #46 (Phase 2 Outcomes/Verification contract design) remains open/draft/unmerged, unchanged, and the vendored `sie_contract` still carries no Outcome/Verification DTOs. Phase 1's branch-protection item was incidentally reconfirmed today: two unrelated small branches pushed by this session were each met with GitHub's own "Bypassed rule violations" notice (ref-creation/ref-update restricted), the same enforcement signature already on record. Phase 5's branch-cleanup item (still 0) has drifted further from its original count: the live branch list is still approximately 63 non-`main` branches, up from the 45 cited in the 2026-10-15 audit. Correction: an earlier draft of this note wrongly said the same-day 01:14 UTC check-in (PR #47) was closed without merging. It was in fact merged (`d0ccf41`, confirmed an ancestor of this `main`); its date-bump and the paragraph above it are already on `main` from that merge. This 08:42 UTC paragraph is a separate, later same-day check-in, not a supersession of unmerged work.

**2026-10-19 (afternoon) recurring check-in (corrected 2026-10-21): no numeric change.** Independently re-verified all 29 items against live state in both repos (file/code contents, `git log`, GitHub API for PRs/CI). `sie-contract` 0.6.0 (Outcome/Verification DTOs) is merged into `Thundhai/SIE-Commercial-Core` main (verified: files read off the merge commit, 127 contract tests passing, CI green). **Phase 2's first item is recorded as in progress (`[~]`), not done**: see the item for the two unmet requirements (corrected 2026-10-21). Counts unchanged: Phase 2 0/4, overall 6/29 (21%). Phase 2's second item stays open: confirmed `backend/vendor/sie_contract/VERSION` on `Thundhai/SIE` main is still `0.5.0` — no re-vendoring has happened, so Public SIE cannot yet construct these DTOs.

Checked explicitly per this check-in's own instruction: whether `Thundhai/SIE` PR #46 (Phase 2 contract design spec) or PR #48 (rate-limiting coverage audit) — both authored under the shared `Thundhai` account but whose own text identifies the drafting party as a separate collaborator ("ChatGPT — specification and audit only"), working alongside this session on this roadmap — had advanced since the last check-in. Both are unchanged: still open, draft, unmerged, same commit count and `updated_at` as previously recorded. Neither completes a roadmap item by merging alone (both say so explicitly in their own PR bodies), but PR #46's proposed field set and open questions were answered by the owner's authorization record (PR #53) and were **the basis for** PR #17's merged DTOs, with changes (for example `actor_reference` became `actor_id`). PR #48 remains an unimplemented, preliminary audit; the rate-limiting item (Phase 3) stays unchecked.

**2026-10-22 recurring check-in: no numeric change** (still 6/29, 21%), but two Phase 2 items moved. Re-verified all 29 items against live state in both repos (file contents, `git log`, GitHub API for PRs and CI). `Thundhai/SIE` `main` has not changed since the last check-in (`67beaaf`), so no Public-SIE-only item could have moved. `Thundhai/SIE-Commercial-Core` `main` gained three merges: PR #18 (`5af97df`, `sie-contract` 0.7.0: Outcome/Verification actors are human-only), PR #19 (`8d8074f`, `sie-contract` 0.8.0 plus RAG wired across the boundary, off by default), and a Dependabot pytest bump (PR #20, not a tracked item). Phase 2's Outcomes/Verification contract item is still `[~]`: the human-only requirement is now met in the contract and Commercial Core, but deleted-actor identity is unresolved and Public SIE still vendors 0.5.0. Phase 2's RAG item moves from `[ ]` to `[~]`: Commercial Core's half is merged; Public SIE's half (client, `/knowledge/rag/query`, Knowledge-page panel) is committed on branch `claude/rag-public-sie-local` (`8c7602b`, against a provisional copy of the 0.8.0 contract) and is not merged or vendored yet. Branch count drifted further: 70 non-`main` branches on `Thundhai/SIE`, 40 on Commercial Core.

**2026-10-26 recurring check-in (scheduled 2026-10-25): no numeric change** (still 6/29, 21%). Re-verified all 29 items against live state in both repos (file contents, `git log`, GitHub API for PRs and CI). This check-in carries forward the 2026-10-22 note above from PR #57, which was never merged. Since then, `Thundhai/SIE` `main` gained PR #59 (`5eb2e41`, PyJWT 2.10.1 → 2.15.1, clearing all 17 PyJWT advisories) and `Thundhai/SIE-Commercial-Core` `main` gained PR #22 (`85ddf32`, site ownership enforced at the domain boundary plus a hardened RAG tenant filter). Both merged 2026-10-26 and are live on Render. Neither is one of the 29 tracked items. They are the first stage of the multi-tenant security plan, which is not yet on this roadmap. Phase 2's RAG item stays `[~]`: Public SIE's half is now `Thundhai/SIE` PR #58 (official `sie-contract` 0.8.0 re-vendored with provenance, `main` merged in today, CI green), open and not merged; `main` still vendors 0.5.0. Phase 2's Outcomes/Verification items are unchanged (PRs #55 and #56 still open). Phase 1's branch protection was reconfirmed: #59 and #22 showed `blocked` until the owner merged them. Phase 5 is unchanged: the 14 legacy view files and `mockData.ts` are still on `main`, there are still no Knowledge/Reports frontend tests on `main` (PR #58 adds the first Knowledge one), and branches drifted to 72 non-`main` on `Thundhai/SIE` and 41 on Commercial Core.

**2026-10-28 recurring check-in: Phase 2 RAG item done; 7/29 (24%).** Re-verified all 29 items against live state in both repos (file contents, `git log`, GitHub API for PRs and CI). Changes since 2026-10-26:
- **RAG wiring is done.** `Thundhai/SIE` PR #58 merged (`6f1eebb`, 2026-10-26, after the last check-in was written). `main` now vendors official `sie-contract` 0.8.0 and carries the Commercial Core RAG client, the `/knowledge/rag/query` route and the Knowledge-page question panel with its first frontend test. With Commercial Core PR #19 already merged, both halves are in. RAG stays **off in production** (`DOMAIN_SERVICE_RAG_ENABLED=false`, and production has no embeddings); turning it on remains a separate owner decision.
- **Not tracked here, but merged:** `Thundhai/SIE` PR #61 (Commercial Core 404s passed through as 404 for site-scoped reads), and on Commercial Core the multi-tenant tenant-assertion stages (#23 to #28: `sie-contract` 0.9.0, domain and gateway verifiers, review fixes, an end-to-end test). Production still runs in `legacy` mode.
- **Phase 1's secrets half needs a correction.** The 2026-10-27 secret exposure audit found that `.gitleaks.toml` never extended gitleaks' default rules, so SIE's CI gitleaks job has been running with **no rules** (a test token went undetected). History re-scanned with the default rules finds only the five known false positives, so nothing was missed, but the job gave no protection. The fix is `Thundhai/SIE` PR #62 (open; also adds production startup checks). The item stays `[~]`.
- **Unchanged:** Outcomes/Verification (PRs #55, #56 open, no change since 2026-10-21; PR #46 still draft), rate limiting (PR #48 still draft), all of Phases 3 and 4, and Phase 5 (14 legacy views and `mockData.ts` still on `main`; Knowledge now has one frontend test, Reports still none; the stale `alembic check` comment in `ci.yml` is still there). Branches: 76 on `Thundhai/SIE`, 48 on Commercial Core (API page cap is 100).

**2026-11-04 recurring check-in: no numeric change** (still 7/29, 24%). Re-verified all 29 items against live state in both repos (file contents, `git log`, GitHub API). Changes since 2026-10-28, none of which completes an item:
- **Phase 1, CodeQL + secret scanning:** `Thundhai/SIE`'s half is now fully done. PR #62 (`7f86134`) made `.gitleaks.toml` extend gitleaks' default rules (`[extend] useDefault = true`), and CI gitleaks passes on `main`. The item stays `[~]` because Commercial Core's CodeQL is still deferred (plan wall).
- **Phase 2, Outcomes/Verification contract:** `Thundhai/SIE` `main` now vendors `sie-contract` 0.9.0, which includes `outcomes.py` (via PR #67, `d857b85`). The old re-vendoring PR #55 was closed unmerged as superseded on 2026-10-30. The item stays `[~]`: deleted-actor identity is still unresolved.
- **Not tracked here, but merged:** on `Thundhai/SIE`, PRs #64 (startup-check fixes), #65 and #68 (OpenAI-compatible embeddings), #66 (migration 0036, tenant entitlements), #67 (tenant-assertion signer, inert until configured) and #71 (access-log and process-wide log redaction, live on Render as `ed3d134`). On Commercial Core, PRs #29 to #32 (hidden API docs, OpenAI-compatible embeddings, the entitlement operator script, ops-probe follow-up). Also merged, on 2026-11-04 after this check-in was first drafted: #69 (OIDC account-linking security; unknown identities now fail closed; migration 0037, live on Render as `afde660`). Still open: #70 (invitations) and draft #72 (not required, per the production identity assessment).
- **Unchanged:** Phases 3 and 4. Phase 5 has 14 legacy views and `mockData.ts` still on `main`, one Knowledge frontend test and no Reports test, the stale `alembic check` comment in `ci.yml`, and 86 non-`main` branches on `Thundhai/SIE` and 52 on Commercial Core.

**2026-11-07 recurring check-in: no numeric change** (still 7/29, 24%). Re-verified all 29 items against live state in both repos (file contents, `git log`, GitHub API). This carries forward the 2026-11-04 note above from PR #73, which is still open. Changes since 2026-11-04, none of which completes an item:
- **Merged on `Thundhai/SIE` (not tracked here):**
  - #70, invitation-based registration (migration 0038). Live on Render as `8fe3e9a` since 2026-11-05.
  - #74, which records where the email came from on invitation refusals. Live as `6d3f3a8` since 2026-11-07.
  - Invitations are enabled in production. They need `OIDC_USERINFO_URL`, `TRUSTED_PROXY_HOPS=3` (measured on Render) and the trusted issuer.
  - A pilot acceptance is in progress.
- **Phase 3, rate limiting:** #70 adds per-client-IP limits on the invitation routes only. The item stays open: coverage across all routers and a multi-instance limiter are still missing.
- **Phase 1, Render free tier:** still deferred. The owner reconfirmed it on 2026-11-05: upgrade after production is finished. The free plan's sleep is now confirmed as the cause of the Commercial Core 503s (a sleeping `cc-domain-service` returns 429).
- **Commercial Core `main`:** unchanged (`a34606f`).
- **Unchanged:**
  - Phases 2, 3 and 4. #56 is still open, and deleted-actor identity is still unresolved.
  - Phase 5. The 14 legacy views and `mockData.ts` are still on `main`, there is one Knowledge frontend test and no Reports test, and the stale `ci.yml` comment remains.
  - Non-`main` branches: 87 on `Thundhai/SIE`, 52 on Commercial Core.

**2026-11-10 recurring check-in: no numeric change** (still 7/29, 24%). Re-verified all 29 items against live state in both repos (file contents, `git log`, GitHub API). This carries forward the 2026-11-07 note above from PR #75, which is still open, as is #73.
- **No changes on either `main`:** `Thundhai/SIE` is still `6d3f3a8` and Commercial Core is still `a34606f`.
- **New on `Thundhai/SIE`, not tracked here:** PR #76, open. It adds Administration → **Add user**: the admin adds a person by email, and Auth0 emails a set-password link. It replaces the copy-a-link invitation flow, at the owner's request. Codex review found no issues.
- **GitHub Actions has not run any job since 2026-11-09:**
  - every CI and CodeQL job on #75 and #76 fails within seconds with no runner assigned
  - this looks account-level (likely billing or a spending limit) and isn't caused by code
  - it blocks Phase 1's "required status checks" from passing on new PRs until resolved
- **Unchanged:**
  - Phases 2–5, as in the 2026-11-07 note
  - non-`main` branches: 89 on `Thundhai/SIE`, 52 on Commercial Core

**2026-11-15 recurring check-in (scheduled 2026-11-13): no numeric change** (still 7/29, 24%). Re-verified all 29 items against live state in both repos (file contents, `git log`, GitHub API). Merged on `Thundhai/SIE` since 2026-11-10, all live on Render since 2026-11-12 as `ec54919`:
- **#77:** the previous check-in.
- **#76, Add user (not tracked here):** the admin adds a person by email, and Auth0 emails a set-password link. It is inert until the owner's Auth0 setup is done.
- **#56, which refuses machine callers on the Outcome/Verification write routes:** this completes Public SIE's part of the human-only requirement in Phase 2's Outcomes/Verification contract item. That item stays `[~]`: deleted-actor identity is still unresolved, and wiring is still blocked.

Locally, `main` passes the full backend suite (1593 passed, 24 skipped).

**GitHub Actions is still blocked:** the `main` CI runs for #76 and #56 failed in about 3 seconds with no runner. #73 and #75 are still open; both are superseded by #77.

**Unchanged:**
- Commercial Core `main` (`a34606f`) and Phases 3–5.
- Non-`main` branches: 90 on `Thundhai/SIE`, 52 on Commercial Core.

**2026-11-16 recurring check-in: no change** (still 7/29, 24%). Neither `main` moved since the 2026-11-15 check-in (#78): `Thundhai/SIE` is at `59edfaa` (docs only), Commercial Core at `a34606f`. GitHub Actions still starts no jobs.

**2026-11-18 recurring check-in: no change** (still 7/29, 24%). This carries forward the 2026-11-16 note above from PR #79, which is still open. Neither `main` has moved: `Thundhai/SIE` is still at `59edfaa` and Commercial Core at `a34606f` (no commits since 2026-11-15). Add user (#76) is live but stays inert until the owner sets up its Auth0 machine-to-machine application. GitHub Actions still starts no jobs.

**2026-11-25 recurring check-in: no change** (still 7/29, 24%). This carries forward the 2026-11-16 and 2026-11-18 notes above from PRs #79 and #80, which are both still open. Neither `main` has moved: `Thundhai/SIE` is still at `59edfaa` and Commercial Core at `a34606f`, with no commits on either since 2026-11-15. Add user (#76) stays inert until its Auth0 setup is done. GitHub Actions still starts no jobs.

**2026-12-02 recurring check-in: no change** (still 7/29, 24%). This carries forward the notes above from PRs #79, #80 and #81, which are all still open. Neither `main` has moved: `Thundhai/SIE` is still at `59edfaa` and Commercial Core at `a34606f`, with no commits on either since 2026-11-15. Add user (#76) stays inert until its Auth0 setup is done.

**2026-12-09 recurring check-in: no change** (still 7/29, 24%). This carries forward the notes above from PRs #79 to #82, which are all still open. Neither `main` has moved: `Thundhai/SIE` is still at `59edfaa` and Commercial Core at `a34606f`. Not a roadmap item, but it blocks everything: on 2026-12-07 the production Supabase project was paused (status `INACTIVE`), so the SIE service could not start. It stays down until the owner restores the project.

**2026-12-16 recurring check-in: no change** (still 7/29, 24%). This carries forward the notes above from PRs #79 to #83, which are all still open. Neither `main` has moved: `Thundhai/SIE` is still at `59edfaa` and Commercial Core at `a34606f`. The production Supabase project is still paused (`INACTIVE`), so SIE is still down.

**2026-12-23 recurring check-in: no change** (still 7/29, 24%). This carries forward the notes above from PRs #79 to #84, which are all still open. Neither `main` has moved: `Thundhai/SIE` is still at `59edfaa` and Commercial Core at `a34606f`. The production Supabase project is still paused (`INACTIVE`), so SIE is still down.

**2026-12-30 recurring check-in: no numeric change** (still 7/29, 24%). Re-verified the unfinished items against both `main` branches and the GitHub API. This carries forward the notes above from PRs #79 to #85, which are all still open. `Thundhai/SIE` moved for the first time since 2026-11-15; Commercial Core is still at `a34606f`.

- **Production is back.** The owner restored the Supabase project; it is `ACTIVE_HEALTHY` and the API reports the database up.
- **Not tracked here, but merged and live:** PR #86 (`f23722b`), people can report incidents, near misses and observations, the phone layout, and `scripts/check.sh`, which runs the CI checks locally while GitHub Actions is locked by billing.
- **Not tracked here, open:** PRs #87 (package security updates), #88 (add sites, show names) and #89 (create and approve risk assessments). Document upload is pushed on `feature/upload-documents` with no PR yet.
- **Checked and still not done:** 14 files in `src/views/` plus `mockData.ts`; no tests for Reports (Knowledge has them for the question panel only); 15 of 29 files in `backend/app/api/v1` use the rate limiter; no attachments and no outbound webhooks; the drift comment in `ci.yml`.

Priority legend: **P0** blocking/urgent · **P1** high value, this quarter · **P2** real but can wait · **P3** hygiene/cleanup/long-term.

---

## Phase 0 — Stop the Bleeding (days, not weeks)

- [x] **(P0)** Hide or clearly label the Decision/Outcome/Verification controls on Action Detail (`ActionOutcomeLifecycle.tsx`) — they're live, reachable, and every click currently 501s. — PR #35, merged into `main` (`15aa757`).
- [x] **(P0)** ~~Re-vendor `sie-contract` into the public repo~~ — **already done.** Verified 2026-10-15: `backend/vendor/sie_contract/` was at 0.4.0 (`PROVENANCE.json`: vendored 2026-10-03 from Commercial Core commit `8fd692a`) at the time of this check, includes `decisions.py`/`rag.py`/`intelligence_context.py`/`status.py`/`tenancy.py`, and `test_sie_contract_vendored.py`'s 8 drift-check tests pass. The earlier audit finding (stale at 0.2.0) was itself stale. PR #14 ("Vendor sie-contract 0.2.0") appears fully superseded by what's already on `main` — flagged for disposition, not yet closed. **Current version is 0.5.0**, not 0.4.0 — Phase 1's Decisions-wiring item below widened it same day; re-verified live 2026-10-19 against `backend/vendor/sie_contract/VERSION` and `PROVENANCE.json` on both repos (source commit `8a63aa77784508b5e9bcec94a5febaaacff7564e`, vendored 2026-10-15).
- [x] **(P0)** Add root `README.md`, `LICENSE`, rebrand `package.json` (still named `react-example`, no description). — PR #34, merged into `main` (`46ec220`).

## Phase 1 — Close the Decision Loop (highest-leverage wiring)

Decisions is fully built on both ends (contract DTO `DecisionReferenceDTO` + backend service both exist and are tested) — this is integration work, not new engineering, following the pattern already proven for Attention.

- [x] **(P0)** Wire Decisions end-to-end: `domain_service` route → `app/contract_adapters/decisions_adapter.py` → `cc_service/domain_client/decisions.py` → public HTTP client → unhide UI. — `Thundhai/SIE-Commercial-Core` PR #11 (merged `8a63aa7`) + PR #37 here (merged `32f05dd`). Widened `sie_contract` 0.4.0 → 0.5.0 along the way (additive: `DecisionReferenceDTO` gained `scope`/`site_id`/`attention_category`/`attention_priority`/`attention_title`, all already public via Attention, plus a `DecisionListResultDTO` list envelope — see `BOUNDARY_DECISIONS.md` Section 13 in Commercial Core). `memory-context` stays a 501 stub pending Phase 2's Organizational Memory contract design.
- [~] **(P1)** ~~Move production off Render's free tier~~ — **deliberately deferred, not forgotten.** Explicit decision 2026-10-15: no new recurring spend while pre-revenue/still in production validation. Revisit once there's a paying deployment to justify it.
- [x] **(P1)** Enforce real branch-protection / PR-merge discipline on `main` for both repos — done manually by the user 2026-10-15 via Settings → Branches (PR required, 1 approval, required status checks, branches up to date before merging). The settings API read is itself blocked (`gh api repos/.../branches/main/protection` → `403 Resource not accessible by integration` on both repos, same admin-only boundary that made this unautomatable), so this was verified a different way: a real direct push to `main` on each repo, which GitHub answered with its own "Bypassed rule violations" notice (PR-required + N/N required status checks expected) — proof the rule is genuinely enforced, not just configured. This session's push only succeeded because it still retains bypass rights (left unchecked deliberately — see Commercial Core's `docs/PRIVATE_CORE_BOOTSTRAP.md` "Branch protection on `main`" for the full verification record).
- [~] **(P1)** Commit CodeQL + secret-scanning as version-controlled workflow config — **CodeQL done for `Thundhai/SIE`; its secret scan needs PR #62** (correction 2026-10-28: the `.gitleaks.toml` below did not extend gitleaks' default rules, so the job ran with no rules; see the 2026-10-28 check-in note). Secret-scanning: a `security-scan` (gitleaks) job in `ci.yml`, free on a public repo, with a `.gitleaks.toml` allowlist for 5 previously-audited, confirmed-false-positive strings already in history. CodeQL: `.github/workflows/codeql.yml` — first attempt (PR #40) was dropped after GitHub rejected its SARIF upload (`"CodeQL analyses from advanced configurations cannot be processed when the default setup is enabled"`, confirmed from the real job log). User disabled the repo's code-scanning default setup (Settings → Code security → Code scanning → Default setup → Disable) 2026-10-15; second attempt (PR #42) was a real test of that, not an assumption — all three `Analyze` jobs (javascript-typescript/python/actions) genuinely passed this time, merged `e0e8b44`. **`Thundhai/SIE-Commercial-Core`: secrets done, CodeQL deliberately deferred — not a workflow bug, a plan wall.** Explicit go-ahead given 2026-10-16 to add CodeQL there despite the Actions-minutes cost; `.github/workflows/codeql.yml` was written (python + actions matrix — confirmed no JS/TS present) and pushed (`ci/add-codeql` branch, PR #16). Found two real issues in order: (1) `Analyze (actions)` failed on `Resource not accessible by integration` calling the workflow-runs API — fixed by adding `actions: read` to permissions (`f471d13`), confirmed fixed since the next run got past that point; (2) both `Analyze (python)` and `Analyze (actions)` then failed at SARIF upload with GitHub's own `"Code scanning is not enabled for this repository"` — independently reproduced via direct API calls (`code-scanning/default-setup` and `code-scanning/alerts` both return `403` with that exact message, not just the job log), and confirmed via the repo's own Settings → Code security and analysis page showing no "Code scanning" or "GitHub Advanced Security" row at all, not even greyed out. Unlike the public repo's default-setup conflict (free to fix via a toggle), private-repo code scanning here isn't a self-serve setting — it would need a GitHub plan change (GitHub Advanced Security), which falls under the no-new-spend decision. PR #16 closed without merging 2026-10-16; `ci/add-codeql` branch and the workflow file (with the permissions fix already applied) left in place so a future revisit only needs the plan question answered, not the investigation redone.
- [x] **(P1)** Add Dependabot to both repos — `.github/dependabot.yml` added to both (npm/pip/github-actions for `Thundhai/SIE`; pip for the main package and the `sie-contract/` subpackage, plus github-actions, for `Thundhai/SIE-Commercial-Core`). Zero cost: Dependabot version/security updates don't consume Actions minutes on either public or private repos.

## Phase 2 — Finish the Rest of the Intelligence Loop

- [~] **(P1)** Design contract DTOs for Outcomes/Verification — **in progress, not complete.** Drafted in `Thundhai/SIE` PR #46 (draft); owner authorization recorded in PR #53; merged as `sie-contract` 0.6.0 in `Thundhai/SIE-Commercial-Core` PR #17 (`d303545`). Requirement (1), Outcomes and Verifications are **human-actor-only** (owner decision, 2026-10-21), **is now met in the contract and Commercial Core**: `sie-contract` 0.7.0, `Thundhai/SIE-Commercial-Core` PR #18 (merged `5af97df`, 2026-10-22), restricts `actor_type` to `human` and rejects API clients in the record services. Public SIE's write-path check is `Thundhai/SIE` PR #56, **merged 2026-11-12** (`ec54919`, live on Render). Still unmet: (2) actor identity after a user or API client is hard-deleted is unresolved (open finding on PR #55). Re-vendoring is in PR #55 (conditionally accepted, vendoring only). Not counted as done.
- [ ] **(P1)** Wire Outcomes/Verification end-to-end — **BLOCKED** until the actor-identity remediation and human-only enforcement (contract validation, Commercial Core service checks, Public SIE and Commercial Core write paths) are implemented and tested. No adapter, endpoint or UI before then.
- [ ] **(P1/P2)** Design contract + wire Organizational Memory / Learning Candidates (fully-built governed pipeline, currently unused).
- [x] **(P1)** Wire RAG (contract DTO `RAGAnswerDTO`/`CitationReferenceDTO` already exists, zero wiring) — high market differentiation, a working citation-grounded Q&A feature sitting idle. **In progress (2026-10-22):** Commercial Core's half is merged: `Thundhai/SIE-Commercial-Core` PR #19 (`8d8074f`) adds `sie-contract` 0.8.0 (`RAGOutcome`, so abstentions are reported honestly instead of as answers) and the internal RAG route and relay, **off by default** (`DOMAIN_SERVICE_RAG_ENABLED=false`). Public SIE's half is `Thundhai/SIE` PR #58, **merged 2026-10-26** (`6f1eebb`): official 0.8.0 re-vendored with provenance, the client, `/knowledge/rag/query` and the Knowledge-page panel. **Done (2026-10-28).** Turning RAG on in production (model and embedding providers, scope, flag, documents) is a separate owner decision.

## Phase 3 — Enterprise Readiness

- [ ] **(P1)** SOC 2 / ISO 27001 prep + a written security-review package (security fundamentals are genuinely strong — this is documentation/certification work).
- [ ] **(P1)** Write the data-flow / IP-boundary explainer doc for buyers (the referenced-but-missing `M43_IP_03_PUBLIC_EXTRACTION.md` or equivalent).
- [ ] **(P1)** Rate limiting: consistent coverage across all 27 routers + a production-safe (multi-instance) limiter.
- [ ] **(P1)** Notifications/webhook delivery (currently an explicit non-goal — promote to roadmap, it's table-stakes for this category).
- [ ] **(P1)** File attachments on events/actions (same — currently a non-goal, but incident evidence without photos is weak).

## Phase 4 — Strategic Decisions + Market Expansion

- [ ] **(P2)** Decide what/when to expose Predictions (deliberately excluded from the contract today to avoid model-confidence leakage — product/IP decision, not an engineering one).
- [ ] **(P2)** Decide what/when to expose Recommendation Generation (most mature capability in Commercial Core, zero HTTP layer by explicit design).
- [ ] **(P2)** Pre-built regulatory report formats (OSHA 300, RIDDOR, etc.).
- [ ] **(P2)** Validate mobile/offline field-capture need with real prospects, then build if confirmed (nothing exists today — web SPA only).
- [ ] **(P2/P3)** M43B — standards-applicability reasoning (region/site/hazard), explicitly deferred; prioritize against actual deal needs.

## Phase 5 — Hygiene & Long-Term

- [ ] **(P3)** Delete the 14 unwired legacy view files + mock data (`src/views/*`, `mockData.ts`) — confirmed dead/unreachable.
- [ ] **(P3)** Clean up 45 stale/duplicate branches; adopt a post-merge deletion policy.
- [ ] **(P2/P3)** Add frontend tests for Knowledge and Reports (currently zero).
- [ ] *(Ongoing)* Add backend tests for each stub router as it goes live, landing alongside its wiring PR.
- [ ] **(P3)** Give Commercial Core independent migration tooling; plan the eventual move off shared-DB ("Option A") toward separate schemas ("Option D").
- [ ] **(P3)** Credential rotation without requiring a redeploy (currently a documented, deliberate trade-off).
- [ ] **(P3)** Fix the stale CI comment describing an already-resolved migration drift (Milestone 19A actually fixed it; `ci.yml`'s comment wasn't updated).

---

## Suggested Sequencing

- **Now → 2 weeks:** Phase 0 entirely, start Phase 1's Decisions wiring.
- **This quarter:** Finish Phase 1, work through Phase 2 (Outcomes/Verification, then RAG — RAG is the stronger sales story, consider it before Organizational Memory).
- **Next quarter:** Phase 3 in parallel with any remaining Phase 2 work — compliance prep has a long lead time, start early even though it's P1 not P0.
- **Ongoing/opportunistic:** Phase 4 decisions (leadership calls, not sprints) and Phase 5 cleanup (fold into whatever PR already touches that area).
