import { StoriesSection } from "@/components/stories/stories-section";
import { HeroSection } from "@/components/hero-section";
import { PostsFeed } from "@/components/feed/posts-feed";
import { StreamsCarousel } from "@/components/streams-carousel";
import { ErrorBoundary } from "@/components/error-boundary";

export default function HomePage() {
  return (
    <div>
      <ErrorBoundary>
        <HeroSection />
      </ErrorBoundary>
      <ErrorBoundary>
        <StoriesSection />
      </ErrorBoundary>
      <ErrorBoundary>
        <StreamsCarousel />
      </ErrorBoundary>
      <div id="feed">
        <ErrorBoundary>
          <PostsFeed />
        </ErrorBoundary>
      </div>
    </div>
  );
}
