import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";

export const MEMBERSHIP_CREDENTIAL_YEAR = 2026;
export const MEMBERSHIP_COUNTER_SCOPE = `SOTI-${MEMBERSHIP_CREDENTIAL_YEAR}`;
export const CORE_MEMBERSHIP_PLACE_CODE = "CORE";
export const CORE_MEMBERSHIP_PLACE_NAME = "Core";
export const CORE_MEMBERSHIP_LABEL = "Core SOTI team";

const PLACE_CODES: Record<string, string> = {
  barcelona: "BCN",
  dublin: "DUB",
  valencia: "VAL",
};

type DatabaseCtx = QueryCtx | MutationCtx;

function normalizePlaceName(value: string) {
  return value.trim().toLowerCase();
}

function fallbackPlaceCode(placeName: string) {
  const normalized = placeName
    .trim()
    .toUpperCase()
    .replace(/[^A-Z]/g, "");

  return (normalized.slice(0, 3) || "SOT").padEnd(3, "X");
}

export function getMembershipPlaceCode(placeName: string) {
  const normalized = normalizePlaceName(placeName);

  return PLACE_CODES[normalized] ?? fallbackPlaceCode(placeName);
}

export function formatMembershipDisplayId({
  placeCode,
  sequenceNumber,
}: {
  placeCode: string;
  sequenceNumber: number;
}) {
  return `SOTI-${placeCode}-${MEMBERSHIP_CREDENTIAL_YEAR}-${String(sequenceNumber).padStart(3, "0")}`;
}

export function createVerificationSlug() {
  return crypto.randomUUID().replaceAll("-", "");
}

export async function getPrimaryMembershipBatch(
  ctx: DatabaseCtx,
  user: Doc<"users">,
) {
  const batchIds = user.batchIds ?? [];

  if (batchIds.length === 0) {
    return null;
  }

  const batches = await Promise.all(batchIds.map((batchId) => ctx.db.get(batchId)));

  return (
    batches
      .filter((batch): batch is Doc<"batches"> => batch !== null)
      .sort((left, right) => left.sortOrder - right.sortOrder)[0] ?? null
  );
}

export async function getMembershipCardForUserYear(
  ctx: DatabaseCtx,
  user: Doc<"users">,
) {
  return await ctx.db
    .query("membershipCards")
    .withIndex("by_userId_and_credentialYear", (q) =>
      q
        .eq("userId", user._id)
        .eq("credentialYear", MEMBERSHIP_CREDENTIAL_YEAR),
    )
    .unique();
}

export async function getMembershipClaimState(
  ctx: DatabaseCtx,
  user: Doc<"users">,
) {
  const card = await getMembershipCardForUserYear(ctx, user);

  if (card !== null) {
    return {
      kind: "claimed" as const,
      card,
    };
  }

  if ((user.badgeTypes ?? []).includes("core")) {
    return {
      kind: "eligible" as const,
      source: "core" as const,
      credentialYear: MEMBERSHIP_CREDENTIAL_YEAR,
      placeCode: CORE_MEMBERSHIP_PLACE_CODE,
      placeName: CORE_MEMBERSHIP_PLACE_NAME,
      label: CORE_MEMBERSHIP_LABEL,
    };
  }

  const batch = await getPrimaryMembershipBatch(ctx, user);

  if (batch === null) {
    return {
      kind: "notEligible" as const,
    };
  }

  return {
    kind: "eligible" as const,
    source: "batch" as const,
    batch,
    credentialYear: MEMBERSHIP_CREDENTIAL_YEAR,
    placeCode: getMembershipPlaceCode(batch.cityName),
    placeName: batch.cityName,
    label: batch.label,
  };
}
