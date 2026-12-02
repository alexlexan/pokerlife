-- TG posts with video-only channel media: a cover image we added (the channel media stays as is)
ALTER TABLE "Post" ADD COLUMN     "posterUrl" TEXT;
