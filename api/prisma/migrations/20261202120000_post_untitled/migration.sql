-- TG posts: the moderator decided "no headline" (false + null title = not decided yet, legacy)
ALTER TABLE "Post" ADD COLUMN     "untitled" BOOLEAN NOT NULL DEFAULT false;
