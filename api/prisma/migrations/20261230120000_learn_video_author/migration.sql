-- AlterTable
ALTER TABLE "LearnVideo" ADD COLUMN     "authorLinks" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "authorName" TEXT;
