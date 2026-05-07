import { useMemo, useState } from "react";
import type { PointerEvent } from "react-native";
import {
  Alert,
  Animated,
  Easing,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { router } from "expo-router";
import {
  ArrowSquareOutIcon,
  IdentificationCardIcon,
  LinkedinLogoIcon,
  SealCheckIcon,
} from "phosphor-react-native";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { EmptyState } from "@/components/empty-state";
import { MentionText } from "@/components/mention-text";
import { ProfileUsername } from "@/components/profile-username";
import { PrimaryButton } from "@/components/primary-button";
import { useMutation, useQuery } from "@/lib/convex";
import {
  getLinkedInAddToProfileUrl,
  getMembershipVerificationUrl,
} from "@/lib/membership";
import { colors, layout } from "@/lib/theme";
import { formatRelativeTime } from "@/lib/time";

export default function InboxTabScreen() {
  const notifications = useQuery(api.notifications.listMine, {});
  const membership = useQuery(api.membershipCards.getMine, {});
  const claimMembership = useMutation(api.membershipCards.claimMine);
  const markLinkedInAdded = useMutation(api.membershipCards.markLinkedInAdded);
  const markRead = useMutation(api.notifications.markRead);
  const [isClaiming, setIsClaiming] = useState(false);
  const [isOpeningLinkedIn, setIsOpeningLinkedIn] = useState(false);
  const cardLift = useMemo(() => new Animated.Value(0), []);
  const cardTiltX = useMemo(() => new Animated.Value(0), []);
  const cardTiltY = useMemo(() => new Animated.Value(0), []);
  const cardGlowX = useMemo(() => new Animated.Value(0), []);
  const cardGlowY = useMemo(() => new Animated.Value(0), []);

  const safeNotifications = notifications ?? [];
  const hasMembershipPrompt =
    membership?.kind === "eligible" || membership?.kind === "claimed";
  const hasNotifications = safeNotifications.length > 0;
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

  async function handleOpenNotification(
    notificationId: Id<"notifications">,
    postId: Id<"posts"> | null,
  ) {
    await markRead({ notificationId });

    if (postId) {
      router.push({
        pathname: "/(protected)/post/[id]",
        params: { id: postId },
      });
    }
  }

  async function handleClaimMembership() {
    try {
      setIsClaiming(true);
      await claimMembership({});
    } catch (error) {
      Alert.alert(
        "Could not claim card",
        error instanceof Error ? error.message : "Try again in a moment.",
      );
    } finally {
      setIsClaiming(false);
    }
  }

  async function handleOpenLinkedIn() {
    if (membership?.kind !== "claimed") {
      return;
    }

    try {
      setIsOpeningLinkedIn(true);
      await markLinkedInAdded({ cardId: membership.card._id });
      await Linking.openURL(getLinkedInAddToProfileUrl(membership.card));
    } catch (error) {
      Alert.alert(
        "Could not open LinkedIn",
        error instanceof Error ? error.message : "Try again in a moment.",
      );
    } finally {
      setIsOpeningLinkedIn(false);
    }
  }

  async function handleOpenVerification() {
    if (membership?.kind !== "claimed") {
      return;
    }

    await Linking.openURL(getMembershipVerificationUrl(membership.card));
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.hero}>
        <Text style={styles.title}>Inbox</Text>
        <Text style={styles.copy}>
          Claim your SOTI membership card and keep up with mentions from the
          community.
        </Text>
      </View>

      {membership?.kind === "eligible" ? (
        <View style={styles.membershipPanel}>
          <View style={styles.membershipHeader}>
            <View style={styles.membershipIcon}>
              <IdentificationCardIcon color={colors.background} size={24} weight="fill" />
            </View>
            <View style={styles.membershipHeading}>
              <Text style={styles.membershipTitle}>Claim your SOTI membership card</Text>
              <Text style={styles.membershipMeta}>
                {membership.placeName} {membership.credentialYear} -{" "}
                {membership.label}
              </Text>
            </View>
          </View>
          <Text style={styles.membershipCopy}>
            Your card gets the next global SOTI 2026 number and a verification
            link for LinkedIn.
          </Text>
          <PrimaryButton
            label={isClaiming ? "Claiming..." : "Claim membership card"}
            onPress={() => void handleClaimMembership()}
            disabled={isClaiming}
            leadingIcon={<SealCheckIcon color={colors.background} size={18} weight="bold" />}
          />
        </View>
      ) : null}

      {membership?.kind === "claimed" ? (
        <Animated.View
          style={[styles.membershipPatch, animatedCardStyle]}
        >
          <Pressable
            accessibilityLabel={`SOTI membership card ${membership.card.displayId}`}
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
              <View style={styles.patchMark}>
                <Text style={styles.patchMarkText}>S</Text>
              </View>
              <Text style={styles.patchStatus}>
                {membership.card.status === "active" ? "Active" : "Revoked"}
              </Text>
            </View>

            <View style={styles.patchBody}>
              <Text style={styles.patchTitle}>SOTI membership</Text>
              <Text style={styles.patchName}>{membership.card.displayNameSnapshot}</Text>
              <Text style={styles.patchPlace}>
                {membership.card.placeNameSnapshot} {membership.card.credentialYear}
              </Text>
            </View>

            <View style={styles.patchIdRow}>
              <View style={styles.patchIdBlock}>
                <Text style={styles.patchIdLabel}>Membership ID</Text>
                <Text style={styles.patchId}>{membership.card.displayId}</Text>
              </View>
              <View style={styles.patchSerial}>
                <Text style={styles.patchSerialLabel}>Issued</Text>
                <Text style={styles.patchSerialValue}>
                  #{String(membership.card.sequenceNumber).padStart(3, "0")}
                </Text>
              </View>
            </View>

            <Text style={styles.patchBatch}>
              {membership.card.batchLabelSnapshot}
              {membership.card.batchHouseNameSnapshot
                ? ` / ${membership.card.batchHouseNameSnapshot}`
                : ""}
            </Text>

            <View style={styles.patchActions}>
              <Pressable
                accessibilityRole="button"
                disabled={isOpeningLinkedIn || membership.card.status !== "active"}
                onPress={() => void handleOpenLinkedIn()}
                style={({ pressed }) => [
                  styles.patchAction,
                  styles.patchActionPrimary,
                  pressed ? styles.patchActionActive : null,
                  isOpeningLinkedIn || membership.card.status !== "active"
                    ? styles.patchActionDisabled
                    : null,
                ]}
              >
                <LinkedinLogoIcon color={colors.ink} size={18} weight="fill" />
                <Text style={styles.patchActionPrimaryText}>
                  {isOpeningLinkedIn ? "Opening" : "LinkedIn"}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => void handleOpenVerification()}
                style={({ pressed }) => [
                  styles.patchAction,
                  styles.patchActionSecondary,
                  pressed ? styles.patchActionActive : null,
                ]}
              >
                <ArrowSquareOutIcon color={colors.selected} size={18} weight="bold" />
                <Text style={styles.patchActionSecondaryText}>Verify</Text>
              </Pressable>
            </View>
          </Pressable>
        </Animated.View>
      ) : null}

      {hasNotifications ? (
        safeNotifications.map((notification) => (
          <View key={notification._id} style={styles.notificationRow}>
            <View style={styles.notificationHeader}>
              <Text style={styles.notificationTitle}>
                <ProfileUsername username={notification.actor?.username} /> mentioned you
              </Text>
              <Text style={styles.meta}>
                {formatRelativeTime(notification.createdAt)}
              </Text>
            </View>
            <MentionText
              text={notification.comment?.body ?? notification.post?.title ?? "Open the thread"}
              style={styles.notificationCopy}
              numberOfLines={3}
            />
            <PrimaryButton
              label={notification.readAt ? "Open thread" : "Mark read and open"}
              onPress={() =>
                void handleOpenNotification(notification._id, notification.postId)
              }
              variant={notification.readAt ? "secondary" : "solid"}
            />
          </View>
        ))
      ) : (
        !hasMembershipPrompt && (
          <EmptyState
            title="Nothing in your inbox"
            description="Mentions from posts and replies will land here."
          />
        )
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    alignSelf: "center",
    maxWidth: layout.readingMaxWidth,
    padding: layout.pagePadding,
    width: "100%",
    gap: 14,
  },
  hero: {
    paddingVertical: 10,
    gap: 8,
  },
  title: {
    color: colors.ink,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
  },
  copy: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  notificationRow: {
    borderTopColor: colors.border,
    borderTopWidth: 1,
    paddingVertical: 16,
    gap: 10,
  },
  notificationHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  notificationTitle: {
    flex: 1,
    color: colors.ink,
    fontSize: 16,
    fontWeight: "700",
  },
  meta: {
    color: colors.muted,
    fontSize: 12,
  },
  notificationCopy: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
  membershipPanel: {
    backgroundColor: colors.paper,
    borderColor: colors.border,
    borderRadius: 8,
    borderWidth: 1,
    gap: 14,
    padding: 16,
  },
  membershipHeader: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
  },
  membershipIcon: {
    alignItems: "center",
    backgroundColor: colors.selected,
    borderRadius: 8,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  membershipHeading: {
    flex: 1,
    gap: 3,
  },
  membershipTitle: {
    color: colors.ink,
    fontSize: 17,
    fontWeight: "700",
    lineHeight: 22,
  },
  membershipMeta: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: "700",
  },
  membershipCopy: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
  },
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
  patchMark: {
    alignItems: "center",
    backgroundColor: colors.selected,
    borderRadius: 6,
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  patchMarkText: {
    color: colors.background,
    fontSize: 18,
    fontWeight: "900",
    lineHeight: 22,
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
