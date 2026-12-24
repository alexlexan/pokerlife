-- Our YouTube videos about the series (video ids), shown in the «Видео» tab of its page.
ALTER TABLE "Festival" ADD COLUMN "videos" TEXT[] DEFAULT ARRAY[]::TEXT[];
