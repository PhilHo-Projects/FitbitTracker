-- Better Auth 1.7.0-1.7.2 required account.issuer. 1.7.3+ identifies accounts by
-- (providerId, accountId) again, never writes issuer, and refuses to start while it is
-- NOT NULL. 006 created no index on it, so the column is all there is to drop.
--
-- Rollback to 1.7.1: every account it wrote was local, with issuer = 'local:' || "providerId".
--   ALTER TABLE "account" ADD COLUMN issuer text;
--   UPDATE "account" SET issuer = 'local:' || "providerId";
--   ALTER TABLE "account" ALTER COLUMN issuer SET NOT NULL;
--   DELETE FROM schema_migrations WHERE filename = '012_drop_account_issuer.sql';
ALTER TABLE "account" DROP COLUMN issuer;
