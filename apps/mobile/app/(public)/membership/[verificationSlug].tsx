import { useLocalSearchParams } from "expo-router";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { SealCheckIcon, WarningCircleIcon } from "phosphor-react-native";

import { BrandLogo } from "@/components/brand-assets";
import { api } from "@/convex/_generated/api";
import { useQuery } from "@/lib/convex";
import { colors, layout } from "@/lib/theme";

function formatIssueDate(value: number) {
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value));
}

export default function MembershipVerificationScreen() {
  const params = useLocalSearchParams<{ verificationSlug?: string }>();
  const verificationSlug =
    typeof params.verificationSlug === "string" ? params.verificationSlug : "";
  const card = useQuery(
    api.membershipCards.getByVerificationSlug,
    verificationSlug ? { verificationSlug } : "skip",
  );

  if (!verificationSlug) {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>Membership card not found</Text>
      </View>
    );
  }

  if (card === undefined) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.selected} />
      </View>
    );
  }

  if (card === null) {
    return (
      <View style={styles.centered}>
        <WarningCircleIcon color={colors.danger} size={36} weight="fill" />
        <Text style={styles.title}>Membership card not found</Text>
        <Text style={styles.copy}>This verification link is not registered with SOTI.</Text>
      </View>
    );
  }

  const isActive = card.status === "active";

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <BrandLogo color={colors.ink} width={86} height={30} />
      <View style={styles.card}>
        <View style={styles.cardTopline}>
          <Text style={styles.eyebrow}>Verified membership</Text>
          <View style={[styles.statusPill, !isActive ? styles.statusPillRevoked : null]}>
            {isActive ? (
              <SealCheckIcon color={colors.background} size={16} weight="fill" />
            ) : (
              <WarningCircleIcon color={colors.background} size={16} weight="fill" />
            )}
            <Text style={styles.statusText}>{isActive ? "Active" : "Revoked"}</Text>
          </View>
        </View>

        <Text style={styles.memberName}>{card.displayNameSnapshot}</Text>
        <Text style={styles.place}>
          SOTI {card.placeNameSnapshot} {card.credentialYear}
        </Text>

        <View style={styles.idBlock}>
          <Text style={styles.idLabel}>Membership ID</Text>
          <Text style={styles.idValue}>{card.displayId}</Text>
        </View>

        <View style={styles.details}>
          <Text style={styles.detailLabel}>Batch</Text>
          <Text style={styles.detailValue}>
            {card.batchLabelSnapshot}
            {card.batchHouseNameSnapshot ? ` - ${card.batchHouseNameSnapshot}` : ""}
          </Text>

          <Text style={styles.detailLabel}>Issued</Text>
          <Text style={styles.detailValue}>{formatIssueDate(card.issuedAt)}</Text>
        </View>
      </View>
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
    gap: 24,
    maxWidth: layout.readingMaxWidth,
    padding: layout.pagePadding,
    paddingTop: 34,
    width: "100%",
  },
  centered: {
    alignItems: "center",
    backgroundColor: colors.background,
    flex: 1,
    gap: 12,
    justifyContent: "center",
    padding: 24,
  },
  title: {
    color: colors.ink,
    fontSize: 26,
    fontWeight: "800",
    textAlign: "center",
  },
  copy: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  card: {
    backgroundColor: colors.ink,
    borderRadius: 8,
    gap: 16,
    padding: 22,
  },
  cardTopline: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
  },
  eyebrow: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  statusPill: {
    alignItems: "center",
    backgroundColor: "#246b48",
    borderRadius: 6,
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  statusPillRevoked: {
    backgroundColor: colors.danger,
  },
  statusText: {
    color: colors.background,
    fontSize: 12,
    fontWeight: "800",
  },
  memberName: {
    color: colors.background,
    fontSize: 32,
    fontWeight: "900",
    lineHeight: 38,
  },
  place: {
    color: colors.accent,
    fontSize: 17,
    fontWeight: "700",
  },
  idBlock: {
    borderColor: "rgba(246, 241, 231, 0.24)",
    borderRadius: 6,
    borderWidth: 1,
    gap: 5,
    padding: 14,
  },
  idLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  idValue: {
    color: colors.background,
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 30,
  },
  details: {
    gap: 5,
  },
  detailLabel: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
  },
  detailValue: {
    color: colors.background,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 8,
  },
});

