import { ActivityIndicator, StyleSheet, Text, View } from "react-native";
import { WithSkiaWeb } from "@shopify/react-native-skia/lib/module/web";

import type { MembershipBadgeDisplayProps } from "@/components/membership-badge-display-content";
import { colors } from "@/lib/theme";

const MEMBERSHIP_BADGE_ASPECT_RATIO = 900 / 650;

export function MembershipBadgeDisplay(props: MembershipBadgeDisplayProps) {
  return (
    <WithSkiaWeb
      componentProps={props}
      fallback={<MembershipBadgeFallback />}
      getComponent={() =>
        import("@/components/membership-badge-display-content")
      }
      opts={{ locateFile: () => "/canvaskit.wasm" }}
    />
  );
}

function MembershipBadgeFallback() {
  return (
    <View style={styles.frame}>
      <ActivityIndicator color={colors.accent} />
      <Text style={styles.loadingText}>Engraving your badge...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignItems: "center",
    aspectRatio: MEMBERSHIP_BADGE_ASPECT_RATIO,
    backgroundColor: "#07090a",
    borderRadius: 12,
    gap: 10,
    justifyContent: "center",
    overflow: "hidden",
    width: "100%",
  },
  loadingText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "700",
  },
});
