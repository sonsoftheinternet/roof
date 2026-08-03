import { Redirect } from "expo-router";

import { SkiaMembershipBadgeLab } from "@/components/prototypes/skia-membership-badge-lab";

export default function MembershipBadgePrototypeScreen() {
  const prototypesEnabled =
    __DEV__ || process.env.EXPO_PUBLIC_ENABLE_PROTOTYPES === "true";

  if (!prototypesEnabled) {
    return <Redirect href="/(protected)/(drawer)/profile" />;
  }

  return <SkiaMembershipBadgeLab />;
}
