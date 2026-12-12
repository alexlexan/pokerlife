// web/src/entities/user/index.ts — the user: the signed-in viewer (profile, nickname rules) and how any user looks
// (frame, nick style, «Океан» badge). Import from "@/entities/user" only.
export { useMyCounts } from "./api/use-my-counts";
export { useMyProfile, MY_PROFILE_KEY } from "./api/use-my-profile";
export { checkNickname, nicknameKey, NICKNAME_MAX, type NicknameError, type NicknameCheck } from "./lib/nickname";
export { ViewerAvatar } from "./ui/viewer-avatar";
export { UserAvatar } from "./ui/user-avatar";
export { UserName } from "./ui/user-name";
export { AvatarFrame } from "./ui/avatar-frame";
export { StyledNick } from "./ui/styled-nick";
export { OceanBadge } from "./ui/ocean-badge";
export { CosmeticPreview } from "./ui/cosmetic-preview";
export { NO_LOOK, lookOf } from "./lib/look";
export { FRAME_LOOKS, NICK_LOOKS, OCEAN_LOOKS, lookKind, PREVIEW_NICK } from "./lib/looks";
