// web/src/entities/learn-video/index.ts — our teaching videos (/learn/videos). Import from "@/entities/learn-video" only.
export { fetchLearnVideo, fetchLearnVideos, hasLearnVideosQuery } from "./api/queries";
export { KINDS, activeChapter, formatDuration, kindsOf, parseStart, qualities, startQuality, type Quality } from "./lib/video";
export { learnVideoLd } from "./lib/json-ld";
export { VideoAuthor } from "./ui/video-author";
export { VideoCard } from "./ui/video-card";
export { VideoPlayer } from "./ui/video-player";
