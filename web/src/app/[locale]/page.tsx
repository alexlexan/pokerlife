import { StoriesSection } from "@/components/stories/stories-section";
import { HeroSection } from "@/components/hero-section";
import { PostsFeed } from "@/components/feed/posts-feed";

export default function HomePage() {
  return (
    <div>
      <HeroSection />
      <StoriesSection />
      <PostsFeed />
    </div>
  );
}
