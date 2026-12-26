-- AlterTable
ALTER TABLE "users" ADD COLUMN "restrictions_set_at" TIMESTAMPTZ(6);

-- Anyone who already listed a restriction has clearly filled in the survey,
-- so don't remind them. Users with no rows can't be told apart from users
-- who never looked, so they stay NULL and get the reminder.
UPDATE "users" SET "restrictions_set_at" = now()
WHERE "id" IN (
  SELECT "user_id" FROM "user_restrictions"
  UNION
  SELECT "user_id" FROM "user_custom_restrictions"
);
