import { StoriesSection } from "@/components/stories/stories-section";
import { HeroSection } from "@/components/hero-section";
import { PostsFeed } from "@/components/feed/posts-feed";
import { StreamsCarousel } from "@/components/streams-carousel";

export default function HomePage() {
  return (
    <div>
      <HeroSection />
      <StoriesSection />
      <StreamsCarousel />
      <div id="feed">
        <PostsFeed />
      </div>
    </div>
  );
}
