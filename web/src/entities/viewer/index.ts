// web/src/entities/viewer/index.ts — the signed-in user. Import from "@/entities/viewer" only.
export { useMyCounts } from "./api/use-my-counts";
export { useMyProfile, MY_PROFILE_KEY } from "./api/use-my-profile";
export { checkNickname, nicknameKey, NICKNAME_MAX, type NicknameError, type NicknameCheck } from "./lib/nickname";
export { ViewerAvatar } from "./ui/viewer-avatar";
