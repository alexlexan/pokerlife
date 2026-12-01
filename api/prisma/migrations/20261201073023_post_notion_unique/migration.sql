-- DropIndex
DROP INDEX "Post_notionPageId_idx";

-- CreateIndex
CREATE UNIQUE INDEX "Post_notionPageId_key" ON "Post"("notionPageId");
