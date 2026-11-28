/*
  Warnings:

  - The values [meat] on the enum `food_tag` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "food_tag_new" AS ENUM ('beef', 'pork', 'poultry', 'other_meat', 'fish', 'shellfish', 'gelatin', 'dairy', 'eggs', 'honey', 'alcohol', 'peanuts', 'tree_nuts', 'gluten', 'soy', 'sesame');
ALTER TABLE "public"."claims" ALTER COLUMN "contains" DROP DEFAULT;
ALTER TABLE "user_restrictions" ALTER COLUMN "tag" TYPE "food_tag_new" USING ("tag"::text::"food_tag_new");
ALTER TABLE "claims" ALTER COLUMN "contains" TYPE "food_tag_new"[] USING ("contains"::text::"food_tag_new"[]);
ALTER TYPE "food_tag" RENAME TO "food_tag_old";
ALTER TYPE "food_tag_new" RENAME TO "food_tag";
DROP TYPE "public"."food_tag_old";
ALTER TABLE "claims" ALTER COLUMN "contains" SET DEFAULT ARRAY[]::"food_tag"[];
COMMIT;

-- AlterTable
ALTER TABLE "claims" ADD COLUMN     "contains_custom" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "ingredients" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "user_custom_restrictions" (
    "user_id" INTEGER NOT NULL,
    "label" TEXT NOT NULL,
    "severity" "restriction_severity" NOT NULL,

    CONSTRAINT "user_custom_restrictions_pkey" PRIMARY KEY ("user_id","label")
);

-- CreateIndex
CREATE INDEX "claims_contains_custom_idx" ON "claims" USING GIN ("contains_custom");

-- AddForeignKey
ALTER TABLE "user_custom_restrictions" ADD CONSTRAINT "user_custom_restrictions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE user_custom_restrictions
  ADD CONSTRAINT label_normalized CHECK (label = lower(btrim(label)));