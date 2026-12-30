# Continuous Integration

**SIE Milestone 19: Continuous Integration & Quality Gate Foundation v0.1.**
CI infrastructure only — this workflow (`.github/workflows/ci.yml`) runs
the repository's existing backend and frontend checks for real, on
GitHub's own infrastructure, so every future milestone can be
independently verified rather than relying only on locally reported
results. It does not add, change, redesign, or skip any of those checks
— it runs the exact commands a contributor already runs locally.

## Running the checks locally (what we rely on now)

GitHub Actions has started no jobs since 2026-11-09: the account is locked
for billing. Until that changes, run the same checks before every push:

```bash
scripts/check.sh            # backend, frontend, secrets scan
scripts/check.sh --codeql   # the same, plus CodeQL
```

It runs what the workflows below run, against real PostgreSQL 16 with
pgvector, and prints PASS or FAIL for each check. It uses its own databases
(`sie_check`, `sie_check_test`) and never touches any other. The secrets and
CodeQL scans see commits only, so commit first.

Unlike GitHub's, a local result isn't recorded anywhere by itself. Put it in
the pull request, with the commit it was run on. The checks required on
`main` stay red, so merging takes an administrator.

## What CI checks

### Backend job

Runs on Ubuntu, against a real **PostgreSQL 16 + pgvector** service
container (`pgvector/pgvector:pg16` — the same image
`backend/docker-compose.yml` uses for local development; upstream
PostgreSQL 16 with the pgvector extension available to enable, not a
fork or a substitute). In order:

1. Install `backend/requirements.txt`.
2. Create the separate `sie_test` database (the application's own `sie`
   database is created by the service container itself), then enable and
   **verify** the `vector` extension is actually present on both
   databases — a real assertion that fails the job if pgvector genuinely
   isn't available, not an assumption.
3. `alembic upgrade head` against a fresh database — proves the full
   migration history applies cleanly end to end.
4. `python -m pytest -q` — the full backend suite, including the
   `@pytest.mark.postgres`-marked tests that need real pgvector operators
   (`tests/postgres_support.py`) and would otherwise self-skip. Nothing
   here is skipped, faked, or made non-fatal.
5. `alembic check` — verifies there is no autogenerate-detectable drift
   between the current models and the migration history's head state.

**Resolved (SIE Milestone 19A: Migration/Model Drift Resolution).** Step 5
originally failed on every run — a real, pre-existing condition Milestone
19's own first CI run correctly surfaced, not something it introduced:
migration `0006_semantic_embeddings` creates a raw composite index
(`ix_knowledge_chunk_embeddings_model_identity`) that
`app/models/embedding.py` never declared a matching `Index(...)` for, so
every `alembic check`/`--autogenerate` run proposed dropping a real,
still-used index (`RetrievalService._model_clause()` filters on exactly
that `(provider, model_name, model_version)` triple for every retrieval
search — confirmed before making this change). The fix is metadata-only:
`app/models/embedding.py`'s `__table_args__` now declares that same
index (same name, same three columns, non-unique) — the index itself
already existed in the database from migration 0006, so no new migration
was needed or added, and no existing migration was edited.
`tests/test_migrations.py::test_alembic_check_reports_no_drift_after_upgrade_head`
guards against this regressing silently — it runs the same
autogenerate-diff comparison `alembic check` does against a freshly
migrated, real PostgreSQL 16 database and fails if models and migrations
ever disagree again.

### Frontend job

Runs on Ubuntu using **Bun** — this repository's lockfile is `bun.lock`
(no `package-lock.json`/`yarn.lock`/`pnpm-lock.yaml` exists), so Bun is
the project's own established package manager, not a substitution this
workflow invented. `bun run <script>` executes the exact script
`package.json` already defines; nothing here redefines `test`, `lint`,
or `build`.

1. `bun install --frozen-lockfile`
2. `bun run test` (Vitest)
3. `bun run lint` — **exactly** what `package.json` already defines
   `lint` to be (`tsc --noEmit`); this workflow does not redesign the
   linting architecture.
4. `bun run build` (production Vite build)

## When CI runs

- Every push to `main` or any `claude/**` branch.
- Every pull request targeting `main`.
- On demand, via `workflow_dispatch`.

Branch protection (making these checks *required* before a PR can merge
to `main`) is deliberately **not** enabled by this milestone — see its
own completion report. That's a follow-on step once CI has been observed
running reliably across several commits.

## What a green build means — and doesn't

A green build means the repository's own existing automated checks
(backend migrations + pytest, frontend tests + typecheck + build) passed
against that exact commit, on GitHub's infrastructure, independent of any
locally reported result. **It is not a claim that SIE is
production-ready** — while the production authentication boundary
itself is now built (SIE Milestone 20 — see `docs/PRODUCTION_AUTH.md`),
this build does not include a real login flow for any specific identity
provider, does not run against real enterprise data, does not contact any
external LLM provider, does not exercise the real semantic embedding
provider against a real pretrained model (see below), and does not
evaluate UX, security, or performance beyond what the underlying test
suites already assert.

**Semantic embeddings (SIE Milestone 21) — CI vs. separate real-model
validation.** `EMBEDDING_PROVIDER` stays at its default (`hashing`,
deterministic and dependency-free) for this backend job; `sentence-
transformers`/`torch` are deliberately **not** in
`backend/requirements.txt` (the default PyPI `torch` wheel bundles a
500+ MB CUDA runtime with no CPU-only build reachable from this
environment's/CI's allowed package sources), so a green build here never
means the real `SentenceTransformerEmbeddingProvider` ran. Tests that
need it (`tests/test_sentence_transformer_provider.py`,
`tests/test_retrieval_service_real_provider.py`,
`tests/test_rag_service_real_provider.py`) self-skip cleanly, and the
semantic-evaluation report-writing test
(`tests/evaluation/test_semantic_embedding_evaluation.py`) records
`real_provider_available: false` and reports only the hashing baseline
half. See `docs/SEMANTIC_EMBEDDING.md`'s own "CI strategy" section for
how the real-provider side is validated instead: locally, on demand,
never claimed as something this CI run itself covers.

## Environment / credentials

Every credential in the workflow (`sie`/`sie`, the local database
names) is an ephemeral, CI-only value scoped to the job's own service
container — the same defaults `backend/docker-compose.yml` already uses
for local development, never a real environment's credentials. No
secret, API key, or production credential is used or required; CI never
contacts an external LLM provider or touches real enterprise data.
