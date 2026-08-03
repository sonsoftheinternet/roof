import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { WithSkiaWeb } from "@shopify/react-native-skia/lib/module/web";

import type { MembershipShareSheetProps } from "@/components/membership-share-sheet-content";
import { colors } from "@/lib/theme";

export function MembershipShareSheet(props: MembershipShareSheetProps) {
  if (!props.visible) {
    return null;
  }

  return (
    <WithSkiaWeb
      componentProps={props}
      fallback={<MembershipShareFallback {...props} />}
      getComponent={() =>
        import("@/components/membership-share-sheet-content")
      }
      opts={{ locateFile: () => "/canvaskit.wasm" }}
    />
  );
}

function MembershipShareFallback({
  onClose,
  visible,
}: MembershipShareSheetProps) {
  return (
    <Modal animationType="fade" transparent visible={visible}>
      <View style={styles.root}>
        <Pressable onPress={onClose} style={styles.backdrop} />
        <View style={styles.loadingCard}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.loadingText}>Preparing your badge...</Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.74)",
  },
  loadingCard: {
    alignItems: "center",
    backgroundColor: colors.paper,
    borderColor: colors.border,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 15,
  },
  loadingText: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "700",
  },
});
