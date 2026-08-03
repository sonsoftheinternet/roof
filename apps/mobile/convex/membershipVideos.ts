import { v } from "convex/values";

import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import {
  internalAction,
  internalMutation,
  mutation,
  query,
} from "./_generated/server";
import { requireActiveUser } from "./lib/auth";
import { getMembershipCardForUserYear } from "./lib/membership";

const MEMBERSHIP_VIDEO_RENDER_VERSION = 1;
const RENDER_STALE_AFTER_MS = 5 * 60 * 1000;

function fitBadgeLine(value: string, maximumLength: number) {
  return value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase()
    .slice(0, maximumLength);
}

type PreparedRender =
  | {
      kind: "render";
      cardId: Id<"membershipCards">;
      copy: {
        house: string;
        location: string;
        membershipLabel: string;
        name: string;
        serial: string;
      };
      renderVersion: number;
      uploadUrl: string;
    }
  | {
      kind: "skip";
    };

export const getMine = query({
  args: {},
  handler: async (ctx) => {
    const user = await requireActiveUser(ctx);
    const card = await getMembershipCardForUserYear(ctx, user);

    if (card === null || card.status !== "active") {
      return {
        status: "unavailable" as const,
      };
    }

    const render = await ctx.db
      .query("membershipVideoRenders")
      .withIndex("by_cardId", (q) => q.eq("cardId", card._id))
      .unique();

    if (render === null) {
      return {
        status: "not_requested" as const,
      };
    }

    if (render.status === "ready" && render.storageId !== null) {
      const url = await ctx.storage.getUrl(render.storageId);

      if (url !== null) {
        return {
          renderVersion: render.renderVersion,
          status: "ready" as const,
          updatedAt: render.updatedAt,
          url,
        };
      }
    }

    if (render.status === "failed") {
      return {
        failureMessage:
          render.failureMessage ?? "Your membership film could not be created.",
        status: "failed" as const,
        updatedAt: render.updatedAt,
      };
    }

    if (render.status === "queued" || render.status === "rendering") {
      return {
        status: render.status,
        updatedAt: render.updatedAt,
      };
    }

    return {
      failureMessage: "Your membership film is no longer available.",
      status: "failed" as const,
      updatedAt: render.updatedAt,
    };
  },
});

export const requestMine = mutation({
  args: {},
  handler: async (ctx) => {
    const user = await requireActiveUser(ctx);
    const card = await getMembershipCardForUserYear(ctx, user);

    if (card === null || card.status !== "active") {
      throw new Error("Claim an active membership card before creating your film.");
    }

    const now = Date.now();
    const existing = await ctx.db
      .query("membershipVideoRenders")
      .withIndex("by_cardId", (q) => q.eq("cardId", card._id))
      .unique();

    if (
      existing?.renderVersion === MEMBERSHIP_VIDEO_RENDER_VERSION &&
      existing.status === "ready" &&
      existing.storageId !== null
    ) {
      return {
        status: "ready" as const,
      };
    }

    if (
      existing?.renderVersion === MEMBERSHIP_VIDEO_RENDER_VERSION &&
      (existing.status === "queued" || existing.status === "rendering") &&
      existing.updatedAt > now - RENDER_STALE_AFTER_MS
    ) {
      return {
        status: existing.status,
      };
    }

    const renderToken = crypto.randomUUID();

    if (existing === null) {
      await ctx.db.insert("membershipVideoRenders", {
        cardId: card._id,
        failureMessage: null,
        renderToken,
        renderVersion: MEMBERSHIP_VIDEO_RENDER_VERSION,
        requestedAt: now,
        status: "queued",
        storageId: null,
        updatedAt: now,
        userId: user._id,
      });
    } else {
      await ctx.db.patch(existing._id, {
        failureMessage: null,
        renderToken,
        renderVersion: MEMBERSHIP_VIDEO_RENDER_VERSION,
        requestedAt: now,
        status: "queued",
        updatedAt: now,
        userId: user._id,
      });
    }

    await ctx.scheduler.runAfter(0, internal.membershipVideos.dispatch, {
      cardId: card._id,
      renderToken,
    });

    return {
      status: "queued" as const,
    };
  },
});

export const prepareRender = internalMutation({
  args: {
    cardId: v.id("membershipCards"),
    renderToken: v.string(),
  },
  handler: async (ctx, args): Promise<PreparedRender> => {
    const render = await ctx.db
      .query("membershipVideoRenders")
      .withIndex("by_cardId", (q) => q.eq("cardId", args.cardId))
      .unique();

    if (
      render === null ||
      render.renderToken !== args.renderToken ||
      render.status !== "queued"
    ) {
      return { kind: "skip" };
    }

    const card = await ctx.db.get(args.cardId);

    if (card === null || card.status !== "active") {
      await ctx.db.patch(render._id, {
        failureMessage: "This membership card is no longer active.",
        status: "failed",
        updatedAt: Date.now(),
      });
      return { kind: "skip" };
    }

    await ctx.db.patch(render._id, {
      failureMessage: null,
      status: "rendering",
      updatedAt: Date.now(),
    });

    return {
      cardId: card._id,
      copy: {
        house: "SOTI HOUSE · MEMBER",
        location: fitBadgeLine(
          `${card.placeNameSnapshot} · ${card.credentialYear}`,
          38,
        ),
        membershipLabel: fitBadgeLine(card.displayId, 34),
        name: fitBadgeLine(card.displayNameSnapshot, 36),
        serial: `#${String(card.sequenceNumber).padStart(3, "0")}`,
      },
      kind: "render",
      renderVersion: render.renderVersion,
      uploadUrl: await ctx.storage.generateUploadUrl(),
    };
  },
});

export const dispatch = internalAction({
  args: {
    cardId: v.id("membershipCards"),
    renderToken: v.string(),
  },
  handler: async (ctx, args) => {
    const prepared: PreparedRender = await ctx.runMutation(
      internal.membershipVideos.prepareRender,
      args,
    );

    if (prepared.kind === "skip") {
      return null;
    }

    try {
      const rendererUrl = process.env.MEMBERSHIP_RENDERER_URL?.trim().replace(
        /\/+$/,
        "",
      );
      const rendererSecret =
        process.env.MEMBERSHIP_RENDERER_SECRET?.trim();

      if (!rendererUrl || !rendererSecret) {
        throw new Error("Personalized video renderer is not configured.");
      }

      const response = await fetch(`${rendererUrl}/render`, {
        body: JSON.stringify(prepared),
        headers: {
          Authorization: `Bearer ${rendererSecret}`,
          "Content-Type": "application/json",
        },
        method: "POST",
      });

      if (!response.ok) {
        throw new Error(`Renderer returned HTTP ${response.status}.`);
      }

      const payload = (await response.json()) as {
        storageId?: unknown;
      };

      if (typeof payload.storageId !== "string" || !payload.storageId) {
        throw new Error("Renderer did not return a storage id.");
      }

      await ctx.runMutation(internal.membershipVideos.completeRender, {
        cardId: args.cardId,
        renderToken: args.renderToken,
        storageId: payload.storageId as Id<"_storage">,
      });
    } catch (error) {
      console.error("Personalized membership render failed", {
        cardId: args.cardId,
        error: error instanceof Error ? error.message : String(error),
      });

      await ctx.runMutation(internal.membershipVideos.failRender, {
        cardId: args.cardId,
        failureMessage: userFacingFailure(error),
        renderToken: args.renderToken,
      });
    }

    return null;
  },
});

export const completeRender = internalMutation({
  args: {
    cardId: v.id("membershipCards"),
    renderToken: v.string(),
    storageId: v.id("_storage"),
  },
  handler: async (ctx, args) => {
    const uploadedFile = await ctx.db.system.get("_storage", args.storageId);
    const render = await ctx.db
      .query("membershipVideoRenders")
      .withIndex("by_cardId", (q) => q.eq("cardId", args.cardId))
      .unique();

    if (
      uploadedFile === null ||
      render === null ||
      render.renderToken !== args.renderToken ||
      render.status !== "rendering"
    ) {
      if (uploadedFile !== null) {
        await ctx.storage.delete(args.storageId);
      }
      return false;
    }

    const previousStorageId = render.storageId;

    await ctx.db.patch(render._id, {
      failureMessage: null,
      status: "ready",
      storageId: args.storageId,
      updatedAt: Date.now(),
    });

    if (
      previousStorageId !== null &&
      previousStorageId !== args.storageId
    ) {
      await ctx.storage.delete(previousStorageId);
    }

    return true;
  },
});

export const failRender = internalMutation({
  args: {
    cardId: v.id("membershipCards"),
    failureMessage: v.string(),
    renderToken: v.string(),
  },
  handler: async (ctx, args) => {
    const render = await ctx.db
      .query("membershipVideoRenders")
      .withIndex("by_cardId", (q) => q.eq("cardId", args.cardId))
      .unique();

    if (render === null || render.renderToken !== args.renderToken) {
      return false;
    }

    await ctx.db.patch(render._id, {
      failureMessage: args.failureMessage.slice(0, 180),
      status: "failed",
      updatedAt: Date.now(),
    });
    return true;
  },
});

function userFacingFailure(error: unknown) {
  if (
    error instanceof Error &&
    error.message === "Personalized video renderer is not configured."
  ) {
    return error.message;
  }

  return "Your membership film could not be created. Please try again.";
}
