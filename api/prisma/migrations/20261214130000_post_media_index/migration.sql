-- Newest published posts of a media source (tab «Подписки»: last post per media).
CREATE INDEX "Post_mediaSourceId_published_createdAt_idx" ON "Post"("mediaSourceId", "published", "createdAt" DESC);
