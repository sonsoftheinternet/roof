// TypeScript and non-platform tooling resolve this file. Metro selects the
// `.native` or `.web` implementation for the target platform.
export {
  getMembershipShareVideoUri,
  saveMembershipVideo,
  shareMembershipVideo,
} from "@/lib/membership-share-video.native";
