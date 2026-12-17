# Migrations

Work on a disposable database that has realistic size and awkward rows: nulls, duplicates, old formats. Confirm the connection target before every command.

1. Record the schema and row counts. Apply the migration. Record the time, locks and result.
2. Run the old and new versions of the application against the migrated schema if releases overlap.
3. Check data, not only schema: counts, totals, sampled rows and constraints.
4. Run the down migration, then apply again. If it cannot be undone, say so and describe the restore path and whether it was tested.
5. Interrupt a long backfill and restart it. It should continue without duplicating or losing rows.

Split risky changes into add, backfill, switch and remove, in separate releases. Never run a migration against a shared or production database as part of this check.
