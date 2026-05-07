import { StyleSheet, Text, View } from "react-native";

import { formatShortCalendarDate } from "@/convex/lib/dates";
import { colors } from "@/lib/theme";

type Batch = {
  _id?: string;
  label: string;
  houseName: string;
  cityName: string;
  badgeCode?: string;
  badgeColor?: string;
  startsOn?: string;
  endsOn?: string;
};

type BadgeType = "core";

const fallbackBadgeColors = ["#c56f42", "#4ba68f", "#d6b35a", "#b87d92"] as const;
const coreBadge = {
  code: "core",
  label: "SOTI team",
  color: "#ead17a",
};

function formatDateRange(batch: Batch) {
  const startsOn = formatShortCalendarDate(batch.startsOn);
  const endsOn = formatShortCalendarDate(batch.endsOn);

  if (startsOn && endsOn) {
    return `${startsOn} - ${endsOn}`;
  }

  return startsOn ?? endsOn;
}

function normalizeBadgeCode(batch: Batch) {
  if (batch.badgeCode?.trim()) {
    return batch.badgeCode.trim().toLowerCase().slice(0, 6);
  }

  const houseCode = batch.houseName.trim().replace(/[^a-z0-9]/gi, "").toLowerCase();
  const cityCode = batch.cityName.trim().replace(/[^a-z0-9]/gi, "").toLowerCase();
  const houseLooksSeasonal =
    /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\d{2}/.test(
      houseCode,
    ) || houseCode.includes(cityCode);
  const source = houseLooksSeasonal ? cityCode : houseCode;
  const firstLetter = (source || cityCode || batch.label).slice(0, 1).toLowerCase();
  const yearMatch = [batch.startsOn, batch.label].filter(Boolean).join(" ").match(/(?:20)?(\d{2})/);

  return `${firstLetter || "b"}${yearMatch?.[1] ?? ""}`.slice(0, 6);
}

function normalizeColor(value: string | undefined, fallback: string) {
  return value && /^#[0-9a-fA-F]{6}$/.test(value) ? value : fallback;
}

function BadgeChip({
  code,
  label,
  color,
  compact,
}: {
  code: string;
  label: string;
  color: string;
  compact: boolean;
}) {
  return (
    <View style={[styles.badge, compact ? styles.badgeCompact : null]}>
      <Text
        style={[
          styles.code,
          { color },
          compact ? styles.codeCompact : null,
        ]}
      >
        {code}
      </Text>
      {!compact ? <Text style={styles.label}>{label}</Text> : null}
    </View>
  );
}

export function BatchBadges({
  batches,
  badgeTypes = [],
  compact = false,
}: {
  batches: Batch[];
  badgeTypes?: BadgeType[];
  compact?: boolean;
}) {
  const hasCoreBadge = badgeTypes.includes("core");

  if (batches.length === 0 && !hasCoreBadge) {
    return null;
  }

  return (
    <View style={[styles.badges, compact ? styles.badgesCompact : null]}>
      {hasCoreBadge ? (
        <BadgeChip
          code={coreBadge.code}
          label={coreBadge.label}
          color={coreBadge.color}
          compact={compact}
        />
      ) : null}
      {batches.map((batch, index) => {
        const color = normalizeColor(
          batch.badgeColor,
          fallbackBadgeColors[index % fallbackBadgeColors.length],
        );
        const dateRange = formatDateRange(batch);

        return (
          <BadgeChip
            key={batch._id ?? `${batch.label}-${index}`}
            code={normalizeBadgeCode(batch)}
            label={`${batch.houseName}${dateRange ? ` - ${dateRange}` : ""}`}
            color={color}
            compact={compact}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  badges: {
    alignItems: "baseline",
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  badgesCompact: {
    gap: 6,
  },
  badge: {
    alignItems: "baseline",
    flexDirection: "row",
    gap: 6,
  },
  badgeCompact: {
    minHeight: 18,
  },
  code: {
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0,
    lineHeight: 16,
  },
  codeCompact: {
    fontSize: 11,
    lineHeight: 14,
  },
  label: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
});
