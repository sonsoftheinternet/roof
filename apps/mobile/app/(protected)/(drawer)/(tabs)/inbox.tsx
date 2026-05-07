import { useState } from "react";
import {
  Alert,
  Linking,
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
import { openBrowserAsync, WebBrowserPresentationStyle } from "expo-web-browser";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { EmptyState } from "@/components/empty-state";
import { MentionText } from "@/components/mention-text";
import { MembershipCardPatch } from "@/components/membership-card-patch";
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

  const safeNotifications = notifications ?? [];
  const hasMembershipPrompt =
    membership?.kind === "eligible" || membership?.kind === "claimed";
  const hasNotifications = safeNotifications.length > 0;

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
      const linkedInUrl = getLinkedInAddToProfileUrl(membership.card);

      await markLinkedInAdded({ cardId: membership.card._id });

      if (process.env.EXPO_OS === "web") {
        await Linking.openURL(linkedInUrl);
      } else {
        await openBrowserAsync(linkedInUrl, {
          presentationStyle: WebBrowserPresentationStyle.AUTOMATIC,
        });
      }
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
        <MembershipCardPatch
          card={membership.card}
          primaryAction={{
            disabled: isOpeningLinkedIn || membership.card.status !== "active",
            icon: <LinkedinLogoIcon color={colors.ink} size={18} weight="fill" />,
            isPending: isOpeningLinkedIn,
            label: "LinkedIn",
            onPress: () => void handleOpenLinkedIn(),
            pendingLabel: "Opening",
          }}
          secondaryAction={{
            icon: <ArrowSquareOutIcon color={colors.selected} size={18} weight="bold" />,
            label: "Verify",
            onPress: () => void handleOpenVerification(),
          }}
        />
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
});
