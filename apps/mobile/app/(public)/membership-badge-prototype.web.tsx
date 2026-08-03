import { Redirect } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { WithSkiaWeb } from "@shopify/react-native-skia/lib/module/web";

export default function MembershipBadgePrototypeWebScreen() {
  const prototypesEnabled =
    __DEV__ || process.env.EXPO_PUBLIC_ENABLE_PROTOTYPES === "true";

  if (!prototypesEnabled) {
    return <Redirect href="/(protected)/(drawer)/profile" />;
  }

  if (typeof window === "undefined") {
    return <PrototypeFallback />;
  }

  return (
    <WithSkiaWeb
      fallback={<PrototypeFallback />}
      getComponent={() =>
        import("@/components/prototypes/skia-membership-badge-lab")
      }
      opts={{ locateFile: () => "/canvaskit.wasm" }}
    />
  );
}

function PrototypeFallback() {
  return (
    <View style={styles.fallback}>
      <Text style={styles.fallbackText}>Polishing the metal...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: "center",
    backgroundColor: "#080a0d",
    flex: 1,
    justifyContent: "center",
  },
  fallbackText: {
    color: "#89929a",
    fontSize: 14,
    fontWeight: "700",
  },
});
