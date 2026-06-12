/*
  Warnings:

  - You are about to drop the column `bodyEn` on the `Post` table. All the data in the column will be lost.
  - You are about to drop the column `bodyRu` on the `Post` table. All the data in the column will be lost.
  - You are about to drop the column `titleEn` on the `Post` table. All the data in the column will be lost.
  - You are about to drop the column `titleRu` on the `Post` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Post" DROP COLUMN "bodyEn",
DROP COLUMN "bodyRu",
DROP COLUMN "titleEn",
DROP COLUMN "titleRu",
ADD COLUMN     "text" TEXT;
