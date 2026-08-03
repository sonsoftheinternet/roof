import { useState } from "react";
import { Alert, Linking, StyleSheet, Text, View } from "react-native";
import {
  ArrowSquareOutIcon,
  IdentificationCardIcon,
  LinkedinLogoIcon,
  SealCheckIcon,
  ShareNetworkIcon,
} from "phosphor-react-native";
import { openBrowserAsync, WebBrowserPresentationStyle } from "expo-web-browser";

import { MembershipCardPatch } from "@/components/membership-card-patch";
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
    return (
      <>
        <MembershipCardPatch
          card={membership.card}
          primaryAction={{
            disabled: membership.card.status !== "active",
            icon: (
              <ShareNetworkIcon
                color={colors.background}
                size={18}
                weight="bold"
              />
            ),
            label: "Share personal badge",
            onPress: handleOpenShare,
          }}
          secondaryAction={{
            disabled: isOpeningLinkedIn || membership.card.status !== "active",
            icon: (
              <LinkedinLogoIcon
                color={colors.selected}
                size={18}
                weight="fill"
              />
            ),
            isPending: isOpeningLinkedIn,
            label: "Add to LinkedIn",
            onPress: () => void handleOpenLinkedIn(),
            pendingLabel: "Opening",
          }}
          tertiaryAction={{
            icon: (
              <ArrowSquareOutIcon
                color={colors.selected}
                size={18}
                weight="bold"
              />
            ),
            label: "Verify",
            onPress: () => void handleOpenVerification(),
          }}
        />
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

const styles = StyleSheet.create({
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
