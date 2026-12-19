# Deploy log

## 2026-12-19 — migration connection string corrected

`MIGRATION_DATABASE_URL` pointed at the direct connection; it now uses the
session pooler on 5432, which is the pair `docs/deployment-env-checklist.md`
describes (`DATABASE_URL` on 6543 for app traffic, `MIGRATION_DATABASE_URL` on
5432 for DDL).

Effect: before this, the migrate step did not reach the database the app reads,
so migrations written by the team never landed in production and nothing said
so. The deploy that carries this entry exists to run the migrate step with the
corrected string. It carries no application change beyond this line.
