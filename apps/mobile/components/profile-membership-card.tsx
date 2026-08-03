import { useState, type ReactNode } from "react";
import {
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import {
  ArrowSquareOutIcon,
  IdentificationCardIcon,
  LinkedinLogoIcon,
  SealCheckIcon,
  ShareNetworkIcon,
} from "phosphor-react-native";
import { openBrowserAsync, WebBrowserPresentationStyle } from "expo-web-browser";

import { MembershipBadgeDisplay } from "@/components/membership-badge-display";
import { MembershipShareSheet } from "@/components/membership-share-sheet";
import { PrimaryButton } from "@/components/primary-button";
import { api } from "@/convex/_generated/api";
import { useMutation, useQuery } from "@/lib/convex";
import {
  getLinkedInAddToProfileUrl,
  getMembershipVerificationUrl,
} from "@/lib/membership";
import { colors } from "@/lib/theme";

export function ProfileMembershipCard() {
  const membership = useQuery(api.membershipCards.getMine, {});
  const claimMembership = useMutation(api.membershipCards.claimMine);
  const markLinkedInAdded = useMutation(api.membershipCards.markLinkedInAdded);
  const [isClaiming, setIsClaiming] = useState(false);
  const [isOpeningLinkedIn, setIsOpeningLinkedIn] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);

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

  function handleOpenShare() {
    setIsShareOpen(true);
  }

  if (membership?.kind === "eligible") {
    return (
      <View style={styles.membershipPanel}>
        <View style={styles.membershipHeader}>
          <View style={styles.membershipIcon}>
            <IdentificationCardIcon
              color={colors.background}
              size={24}
              weight="fill"
            />
          </View>
          <View style={styles.membershipHeading}>
            <Text style={styles.membershipTitle}>
              Claim your SOTI membership card
            </Text>
            <Text style={styles.membershipMeta}>
              {membership.placeName} {membership.credentialYear} - {membership.label}
            </Text>
          </View>
        </View>
        <Text style={styles.membershipCopy}>
          Your card gets the next global SOTI 2026 number and a verification
          link for LinkedIn.
        </Text>
        <PrimaryButton
          disabled={isClaiming}
          label={isClaiming ? "Claiming..." : "Claim membership card"}
          leadingIcon={
            <SealCheckIcon color={colors.background} size={18} weight="bold" />
          }
          onPress={() => void handleClaimMembership()}
        />
      </View>
    );
  }

  if (membership?.kind === "claimed") {
    const isActive = membership.card.status === "active";

    return (
      <>
        <View style={styles.claimedMembership}>
          <MembershipBadgeDisplay card={membership.card} />

          <View style={styles.membershipStatusRow}>
            <View style={styles.membershipStatusCopy}>
              <View style={styles.membershipStatusHeading}>
                <View
                  style={[
                    styles.membershipStatusDot,
                    !isActive ? styles.membershipStatusDotRevoked : null,
                  ]}
                />
                <Text style={styles.membershipStatusTitle}>
                  {isActive ? "Active membership" : "Membership revoked"}
                </Text>
              </View>
              <Text style={styles.membershipStatusMeta}>
                {membership.card.batchLabelSnapshot}
                {membership.card.batchHouseNameSnapshot
                  ? ` · ${membership.card.batchHouseNameSnapshot}`
                  : ""}
              </Text>
            </View>
            <Text style={styles.membershipSerial}>
              #{String(membership.card.sequenceNumber).padStart(3, "0")}
            </Text>
          </View>

          <View style={styles.membershipActions}>
            <PrimaryButton
              disabled={!isActive}
              label="Share personal badge"
              leadingIcon={
                <ShareNetworkIcon
                  color={colors.background}
                  size={18}
                  weight="bold"
                />
              }
              onPress={handleOpenShare}
            />
            <View style={styles.membershipSecondaryActions}>
              <MembershipSecondaryAction
                disabled={isOpeningLinkedIn || !isActive}
                icon={
                  <LinkedinLogoIcon
                    color={colors.selected}
                    size={18}
                    weight="fill"
                  />
                }
                label={isOpeningLinkedIn ? "Opening" : "Add to LinkedIn"}
                onPress={() => void handleOpenLinkedIn()}
              />
              <MembershipSecondaryAction
                icon={
                  <ArrowSquareOutIcon
                    color={colors.selected}
                    size={18}
                    weight="bold"
                  />
                }
                label="Verify"
                onPress={() => void handleOpenVerification()}
              />
            </View>
          </View>
        </View>
        <MembershipShareSheet
          card={membership.card}
          onClose={() => setIsShareOpen(false)}
          visible={isShareOpen}
        />
      </>
    );
  }

  return null;
}

function MembershipSecondaryAction({
  disabled,
  icon,
  label,
  onPress,
}: {
  disabled?: boolean;
  icon: ReactNode;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.membershipSecondaryAction,
        pressed ? styles.membershipActionPressed : null,
        disabled ? styles.membershipActionDisabled : null,
      ]}
    >
      {icon}
      <Text style={styles.membershipSecondaryActionText}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  claimedMembership: {
    gap: 16,
  },
  membershipActions: {
    gap: 10,
  },
  membershipSecondaryActions: {
    flexDirection: "row",
    gap: 10,
  },
  membershipSecondaryAction: {
    alignItems: "center",
    backgroundColor: colors.selectedSoft,
    borderColor: colors.border,
    borderRadius: 6,
    borderWidth: 1,
    flex: 1,
    flexDirection: "row",
    gap: 8,
    justifyContent: "center",
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  membershipSecondaryActionText: {
    color: colors.ink,
    fontSize: 15,
    fontWeight: "700",
  },
  membershipActionPressed: {
    opacity: 0.9,
  },
  membershipActionDisabled: {
    opacity: 0.55,
  },
  membershipStatusRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: 16,
    justifyContent: "space-between",
    paddingHorizontal: 4,
  },
  membershipStatusCopy: {
    flex: 1,
    gap: 4,
  },
  membershipStatusHeading: {
    alignItems: "center",
    flexDirection: "row",
    gap: 8,
  },
  membershipStatusDot: {
    backgroundColor: colors.accent,
    borderRadius: 3,
    height: 6,
    width: 6,
  },
  membershipStatusDotRevoked: {
    backgroundColor: colors.danger,
  },
  membershipStatusTitle: {
    color: colors.ink,
    fontSize: 14,
    fontWeight: "800",
  },
  membershipStatusMeta: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    paddingLeft: 14,
  },
  membershipSerial: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.5,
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
