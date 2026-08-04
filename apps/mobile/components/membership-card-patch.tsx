import { useMemo, type ReactNode } from "react";
import type { PointerEvent, StyleProp, ViewStyle } from "react-native";
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { colors } from "@/lib/theme";

type MembershipCardPatchData = {
  batchHouseNameSnapshot?: string;
  batchLabelSnapshot: string;
  credentialYear: number;
  displayId: string;
  displayNameSnapshot: string;
  placeNameSnapshot: string;
  sequenceNumber?: number;
  status: "active" | "revoked";
};

type MembershipCardPatchAction = {
  disabled?: boolean;
  icon: ReactNode;
  isPending?: boolean;
  label: string;
  onPress: () => void;
  pendingLabel?: string;
};

export function MembershipCardPatch({
  card,
  primaryAction,
  secondaryAction,
  style,
  tertiaryAction,
}: {
  card: MembershipCardPatchData;
  primaryAction?: MembershipCardPatchAction;
  secondaryAction?: MembershipCardPatchAction;
  style?: StyleProp<ViewStyle>;
  tertiaryAction?: MembershipCardPatchAction;
}) {
  const serialNumber =
    card.sequenceNumber ??
    Number.parseInt(card.displayId.match(/(\d+)$/)?.[1] ?? "", 10);
  const formattedSerial = Number.isFinite(serialNumber)
    ? `#${String(serialNumber).padStart(3, "0")}`
    : card.displayId;
  const cardLift = useMemo(() => new Animated.Value(0), []);
  const cardTiltX = useMemo(() => new Animated.Value(0), []);
  const cardTiltY = useMemo(() => new Animated.Value(0), []);
  const cardGlowX = useMemo(() => new Animated.Value(0), []);
  const cardGlowY = useMemo(() => new Animated.Value(0), []);

  const animatedCardStyle = {
    transform: [
      { perspective: 900 },
      {
        translateY: cardLift.interpolate({
          inputRange: [0, 1],
          outputRange: [0, -2],
        }),
      },
      {
        rotateX: cardTiltX.interpolate({
          inputRange: [-1, 1],
          outputRange: ["1.6deg", "-1.6deg"],
        }),
      },
      {
        rotateY: cardTiltY.interpolate({
          inputRange: [-1, 1],
          outputRange: ["-2deg", "2deg"],
        }),
      },
      {
        scale: cardLift.interpolate({
          inputRange: [0, 1],
          outputRange: [1, 1.003],
        }),
      },
    ],
  };
  const animatedGlowStyle = {
    transform: [
      {
        translateX: cardGlowX.interpolate({
          inputRange: [-1, 1],
          outputRange: [-72, 72],
        }),
      },
      {
        translateY: cardGlowY.interpolate({
          inputRange: [-1, 1],
          outputRange: [-28, 42],
        }),
      },
    ],
    opacity: cardLift.interpolate({
      inputRange: [0, 1],
      outputRange: [0.04, 0.1],
    }),
  };

  function animateCardLift(toValue: number) {
    Animated.timing(cardLift, {
      toValue,
      duration: toValue === 1 ? 180 : 360,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }

  function glideCardValue(value: Animated.Value, toValue: number) {
    Animated.spring(value, {
      toValue,
      damping: 28,
      stiffness: 190,
      mass: 0.45,
      useNativeDriver: true,
    }).start();
  }

  function resetCardTilt() {
    animateCardLift(0);
    Animated.parallel([
      Animated.spring(cardTiltX, {
        toValue: 0,
        damping: 18,
        stiffness: 140,
        mass: 0.7,
        useNativeDriver: true,
      }),
      Animated.spring(cardTiltY, {
        toValue: 0,
        damping: 18,
        stiffness: 140,
        mass: 0.7,
        useNativeDriver: true,
      }),
      Animated.spring(cardGlowX, {
        toValue: 0,
        damping: 20,
        stiffness: 120,
        mass: 0.8,
        useNativeDriver: true,
      }),
      Animated.spring(cardGlowY, {
        toValue: 0,
        damping: 20,
        stiffness: 120,
        mass: 0.8,
        useNativeDriver: true,
      }),
    ]).start();
  }

  function handleCardPointerMove(event: PointerEvent) {
    const target = event.currentTarget as unknown as {
      getBoundingClientRect?: () => {
        height: number;
        left: number;
        top: number;
        width: number;
      };
    };
    const bounds = target.getBoundingClientRect?.();

    if (!bounds || bounds.width === 0 || bounds.height === 0) {
      return;
    }

    const x = (event.nativeEvent.clientX - bounds.left) / bounds.width;
    const y = (event.nativeEvent.clientY - bounds.top) / bounds.height;
    const normalizedX = Math.max(-1, Math.min(1, x * 2 - 1));
    const normalizedY = Math.max(-1, Math.min(1, y * 2 - 1));

    animateCardLift(1);
    glideCardValue(cardTiltX, normalizedY);
    glideCardValue(cardTiltY, normalizedX);
    glideCardValue(cardGlowX, normalizedX);
    glideCardValue(cardGlowY, normalizedY);
  }

  const hasActions = primaryAction || secondaryAction || tertiaryAction;

  return (
    <Animated.View style={[styles.membershipPatch, animatedCardStyle, style]}>
      <Pressable
        accessibilityLabel={`SOTI membership card ${card.displayId}`}
        onHoverIn={() => animateCardLift(1)}
        onHoverOut={resetCardTilt}
        onPointerLeave={resetCardTilt}
        onPointerMove={handleCardPointerMove}
        onPressIn={() => animateCardLift(1)}
        onPressOut={resetCardTilt}
        style={styles.patchSurface}
      >
        <Animated.View
          pointerEvents="none"
          style={[styles.patchCursorGlow, animatedGlowStyle]}
        />
        <View style={styles.patchGridLineHorizontal} />
        <View style={styles.patchGridLineVertical} />

        <View style={styles.patchTopline}>
          <Text style={styles.patchTitle}>SOTI membership</Text>
          <Text style={styles.patchStatus}>
            {card.status === "active" ? "Active" : "Revoked"}
          </Text>
        </View>

        <View style={styles.patchBody}>
          <Text style={styles.patchName}>{card.displayNameSnapshot}</Text>
          <Text style={styles.patchPlace}>
            {card.placeNameSnapshot} {card.credentialYear}
          </Text>
        </View>

        <View style={styles.patchIdRow}>
          <View style={styles.patchIdBlock}>
            <Text style={styles.patchIdLabel}>Membership ID</Text>
            <Text style={styles.patchId}>{card.displayId}</Text>
          </View>
          <View style={styles.patchSerial}>
            <Text style={styles.patchSerialLabel}>Issued</Text>
            <Text style={styles.patchSerialValue}>{formattedSerial}</Text>
          </View>
        </View>

        <Text style={styles.patchBatch}>
          {card.batchLabelSnapshot}
          {card.batchHouseNameSnapshot ? ` / ${card.batchHouseNameSnapshot}` : ""}
        </Text>

        {hasActions ? (
          <View
            style={[
              styles.patchActions,
              tertiaryAction ? styles.patchActionsStacked : null,
            ]}
          >
            {primaryAction ? (
              <Pressable
                accessibilityRole="button"
                disabled={primaryAction.disabled}
                onPress={primaryAction.onPress}
                style={({ pressed }) => [
                  styles.patchAction,
                  styles.patchActionPrimary,
                  pressed ? styles.patchActionActive : null,
                  primaryAction.disabled ? styles.patchActionDisabled : null,
                ]}
              >
                {primaryAction.icon}
                <Text style={styles.patchActionPrimaryText}>
                  {primaryAction.isPending
                    ? primaryAction.pendingLabel ?? primaryAction.label
                    : primaryAction.label}
                </Text>
              </Pressable>
            ) : null}
            {tertiaryAction ? (
              <View style={styles.patchSecondaryActions}>
                {secondaryAction ? (
                  <Pressable
                    accessibilityRole="button"
                    disabled={secondaryAction.disabled}
                    onPress={secondaryAction.onPress}
                    style={({ pressed }) => [
                      styles.patchAction,
                      styles.patchActionSecondary,
                      pressed ? styles.patchActionActive : null,
                      secondaryAction.disabled ? styles.patchActionDisabled : null,
                    ]}
                  >
                    {secondaryAction.icon}
                    <Text style={styles.patchActionSecondaryText}>
                      {secondaryAction.isPending
                        ? secondaryAction.pendingLabel ?? secondaryAction.label
                        : secondaryAction.label}
                    </Text>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  disabled={tertiaryAction.disabled}
                  onPress={tertiaryAction.onPress}
                  style={({ pressed }) => [
                    styles.patchAction,
                    styles.patchActionSecondary,
                    pressed ? styles.patchActionActive : null,
                    tertiaryAction.disabled ? styles.patchActionDisabled : null,
                  ]}
                >
                  {tertiaryAction.icon}
                  <Text style={styles.patchActionSecondaryText}>
                    {tertiaryAction.isPending
                      ? tertiaryAction.pendingLabel ?? tertiaryAction.label
                      : tertiaryAction.label}
                  </Text>
                </Pressable>
              </View>
            ) : secondaryAction ? (
              <Pressable
                accessibilityRole="button"
                disabled={secondaryAction.disabled}
                onPress={secondaryAction.onPress}
                style={({ pressed }) => [
                  styles.patchAction,
                  styles.patchActionSecondary,
                  pressed ? styles.patchActionActive : null,
                  secondaryAction.disabled ? styles.patchActionDisabled : null,
                ]}
              >
                {secondaryAction.icon}
                <Text style={styles.patchActionSecondaryText}>
                  {secondaryAction.isPending
                    ? secondaryAction.pendingLabel ?? secondaryAction.label
                    : secondaryAction.label}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  membershipPatch: {
    borderRadius: 8,
  },
  patchSurface: {
    backgroundColor: "#171611",
    borderColor: "#4c4638",
    borderRadius: 8,
    borderWidth: 1,
    gap: 18,
    overflow: "hidden",
    padding: 20,
  },
  patchCursorGlow: {
    backgroundColor: "rgba(255, 250, 240, 0.2)",
    borderRadius: 120,
    filter: "blur(34px)",
    height: 150,
    left: "52%",
    position: "absolute",
    top: 8,
    width: 220,
  },
  patchGridLineHorizontal: {
    backgroundColor: "rgba(255, 250, 240, 0.045)",
    height: 1,
    left: 0,
    position: "absolute",
    right: 0,
    top: 92,
  },
  patchGridLineVertical: {
    backgroundColor: "rgba(255, 250, 240, 0.04)",
    bottom: 0,
    position: "absolute",
    right: 118,
    top: 0,
    width: 1,
  },
  patchTopline: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  patchStatus: {
    color: colors.selected,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0,
  },
  patchBody: {
    gap: 6,
  },
  patchTitle: {
    color: "rgba(239, 217, 180, 0.78)",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0,
    textTransform: "uppercase",
  },
  patchName: {
    color: colors.selected,
    fontSize: 34,
    fontWeight: "900",
    lineHeight: 39,
  },
  patchPlace: {
    color: "#efd9b4",
    fontSize: 16,
    fontWeight: "800",
    lineHeight: 22,
  },
  patchIdRow: {
    alignItems: "stretch",
    flexDirection: "row",
    gap: 10,
  },
  patchIdBlock: {
    backgroundColor: "rgba(255, 250, 240, 0.055)",
    borderColor: "rgba(255, 250, 240, 0.14)",
    borderRadius: 6,
    borderWidth: 1,
    flex: 1,
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  patchIdLabel: {
    color: "rgba(190, 182, 167, 0.88)",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0,
    textTransform: "uppercase",
  },
  patchId: {
    color: colors.selected,
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 28,
  },
  patchSerial: {
    alignItems: "flex-end",
    borderColor: "rgba(239, 217, 180, 0.18)",
    borderRadius: 6,
    borderWidth: 1,
    justifyContent: "center",
    minWidth: 88,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  patchSerialLabel: {
    color: "rgba(190, 182, 167, 0.8)",
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  patchSerialValue: {
    color: "#efd9b4",
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 26,
  },
  patchBatch: {
    color: "rgba(255, 250, 240, 0.82)",
    fontSize: 14,
    fontWeight: "700",
    lineHeight: 20,
  },
  patchActions: {
    flexDirection: "row",
    gap: 10,
  },
  patchActionsStacked: {
    flexDirection: "column",
  },
  patchSecondaryActions: {
    flexDirection: "row",
    gap: 10,
  },
  patchAction: {
    alignItems: "center",
    borderRadius: 6,
    flex: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  patchActionPrimary: {
    backgroundColor: colors.selected,
  },
  patchActionSecondary: {
    backgroundColor: "rgba(255, 250, 240, 0.065)",
    borderColor: "rgba(255, 250, 240, 0.16)",
    borderWidth: 1,
  },
  patchActionActive: {
    opacity: 0.86,
  },
  patchActionDisabled: {
    opacity: 0.48,
  },
  patchActionPrimaryText: {
    color: colors.background,
    fontSize: 15,
    fontWeight: "900",
  },
  patchActionSecondaryText: {
    color: colors.selected,
    fontSize: 15,
    fontWeight: "900",
  },
});
