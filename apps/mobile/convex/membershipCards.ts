import { v } from "convex/values";

import type { MutationCtx } from "./_generated/server";
import { mutation, query } from "./_generated/server";
import { requireActiveUser } from "./lib/auth";
import {
  createVerificationSlug,
  CORE_MEMBERSHIP_LABEL,
  CORE_MEMBERSHIP_PLACE_CODE,
  CORE_MEMBERSHIP_PLACE_NAME,
  formatMembershipDisplayId,
  getMembershipCardForUserYear,
  getMembershipClaimState,
  getMembershipPlaceCode,
  getPrimaryMembershipBatch,
  MEMBERSHIP_COUNTER_SCOPE,
  MEMBERSHIP_CREDENTIAL_YEAR,
} from "./lib/membership";

async function reserveNextMembershipSequence(ctx: MutationCtx) {
  const now = Date.now();
  const counter = await ctx.db
    .query("membershipCounters")
    .withIndex("by_scope", (q) => q.eq("scope", MEMBERSHIP_COUNTER_SCOPE))
    .unique();

  if (counter === null) {
    await ctx.db.insert("membershipCounters", {
      scope: MEMBERSHIP_COUNTER_SCOPE,
      credentialYear: MEMBERSHIP_CREDENTIAL_YEAR,
      nextSequenceNumber: 2,
      updatedAt: now,
    });
    return 1;
  }

  const sequenceNumber = Math.max(1, counter.nextSequenceNumber);

  await ctx.db.patch(counter._id, {
    nextSequenceNumber: sequenceNumber + 1,
    updatedAt: now,
  });

  return sequenceNumber;
}

async function createUniqueVerificationSlug(ctx: MutationCtx) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const verificationSlug = createVerificationSlug();
    const existing = await ctx.db
      .query("membershipCards")
      .withIndex("by_verificationSlug", (q) =>
        q.eq("verificationSlug", verificationSlug),
      )
      .unique();

    if (existing === null) {
      return verificationSlug;
    }
  }

  throw new Error("Could not create a unique verification link. Try again.");
}

export const getMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireActiveUser(ctx);

    return await getMembershipClaimState(ctx, user);
  },
});

export const claimMine = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireActiveUser(ctx);
    const existingCard = await getMembershipCardForUserYear(ctx, user);

    if (existingCard !== null) {
      return existingCard;
    }

    const isCoreMember = (user.badgeTypes ?? []).includes("core");
    const batch = isCoreMember ? null : await getPrimaryMembershipBatch(ctx, user);

    if (!isCoreMember && batch === null) {
      throw new Error("You need to be assigned to a batch before claiming your card.");
    }

    const sequenceNumber = await reserveNextMembershipSequence(ctx);
    const placeCode =
      batch === null
        ? CORE_MEMBERSHIP_PLACE_CODE
        : getMembershipPlaceCode(batch.cityName);
    const displayId = formatMembershipDisplayId({
      placeCode,
      sequenceNumber,
    });
    const duplicateDisplayId = await ctx.db
      .query("membershipCards")
      .withIndex("by_displayId", (q) => q.eq("displayId", displayId))
      .unique();

    if (duplicateDisplayId !== null) {
      throw new Error("That membership number has already been issued. Try again.");
    }

    const now = Date.now();
    const cardId = await ctx.db.insert("membershipCards", {
      userId: user._id,
      batchId: batch?._id,
      credentialYear: MEMBERSHIP_CREDENTIAL_YEAR,
      sequenceNumber,
      displayId,
      verificationSlug: await createUniqueVerificationSlug(ctx),
      placeCode,
      placeNameSnapshot: batch?.cityName ?? CORE_MEMBERSHIP_PLACE_NAME,
      displayNameSnapshot: user.displayName,
      batchLabelSnapshot: batch?.label ?? CORE_MEMBERSHIP_LABEL,
      batchHouseNameSnapshot: batch?.houseName,
      claimedAt: now,
      issuedAt: now,
      status: "active",
      schemaVersion: 1,
    });

    const card = await ctx.db.get(cardId);

    if (card === null) {
      throw new Error("Could not load the claimed card.");
    }

    return card;
  },
});

export const markLinkedInAdded = mutation({
  args: {
    cardId: v.id("membershipCards"),
  },
  handler: async (ctx, args) => {
    const user = await requireActiveUser(ctx);
    const card = await ctx.db.get(args.cardId);

    if (card === null || card.userId !== user._id) {
      throw new Error("That membership card does not belong to you.");
    }

    await ctx.db.patch(args.cardId, {
      linkedinAddedAt: Date.now(),
    });
  },
});

export const getByVerificationSlug = query({
  args: {
    verificationSlug: v.string(),
  },
  handler: async (ctx, args) => {
    const card = await ctx.db
      .query("membershipCards")
      .withIndex("by_verificationSlug", (q) =>
        q.eq("verificationSlug", args.verificationSlug.trim()),
      )
      .unique();

    if (card === null) {
      return null;
    }

    return {
      credentialYear: card.credentialYear,
      displayId: card.displayId,
      sequenceNumber: card.sequenceNumber,
      placeNameSnapshot: card.placeNameSnapshot,
      displayNameSnapshot: card.displayNameSnapshot,
      batchLabelSnapshot: card.batchLabelSnapshot,
      batchHouseNameSnapshot: card.batchHouseNameSnapshot,
      issuedAt: card.issuedAt,
      status: card.status,
      schemaVersion: card.schemaVersion,
    };
  },
});
