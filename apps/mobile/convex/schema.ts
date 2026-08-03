import { authTables } from "@convex-dev/auth/server";
import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  ...authTables,
  users: defineTable({
    name: v.optional(v.string()),
    image: v.optional(v.string()),
    email: v.optional(v.string()),
    emailVerificationTime: v.optional(v.number()),
    phone: v.optional(v.string()),
    phoneVerificationTime: v.optional(v.number()),
    isAnonymous: v.optional(v.boolean()),
    authUserId: v.string(),
    username: v.string(),
    displayName: v.string(),
    avatarUrl: v.optional(v.string()),
    bio: v.optional(v.string()),
    batchIds: v.optional(v.array(v.id("batches"))),
    badgeTypes: v.optional(v.array(v.literal("core"))),
    cityName: v.optional(v.string()),
    countryCode: v.optional(v.string()),
    cityLat: v.optional(v.number()),
    cityLng: v.optional(v.number()),
    role: v.union(v.literal("super-admin"), v.literal("admin"), v.literal("member")),
    status: v.union(v.literal("invited"), v.literal("active"), v.literal("declined")),
    createdAt: v.number(),
  })
    .index("email", ["email"])
    .index("phone", ["phone"])
    .index("by_username", ["username"])
    .index("by_authUserId", ["authUserId"])
    .index("by_status", ["status"])
    .index("by_status_username", ["status", "username"]),
  invites: defineTable({
    githubUsername: v.string(),
    role: v.union(v.literal("super-admin"), v.literal("admin"), v.literal("member")),
    batchIds: v.optional(v.array(v.id("batches"))),
    invitedBy: v.optional(v.id("users")),
    createdAt: v.number(),
    revokedAt: v.optional(v.number()),
  }).index("by_githubUsername", ["githubUsername"]),
  batches: defineTable({
    slug: v.string(),
    label: v.string(),
    houseName: v.string(),
    cityName: v.string(),
    badgeCode: v.optional(v.string()),
    badgeColor: v.optional(v.string()),
    startsOn: v.optional(v.string()),
    endsOn: v.optional(v.string()),
    sortOrder: v.number(),
    isActive: v.boolean(),
  })
    .index("by_slug", ["slug"])
    .index("by_sortOrder", ["sortOrder"]),
  membershipCards: defineTable({
    userId: v.id("users"),
    batchId: v.optional(v.id("batches")),
    credentialYear: v.number(),
    sequenceNumber: v.number(),
    displayId: v.string(),
    verificationSlug: v.string(),
    placeCode: v.string(),
    placeNameSnapshot: v.string(),
    displayNameSnapshot: v.string(),
    batchLabelSnapshot: v.string(),
    batchHouseNameSnapshot: v.optional(v.string()),
    claimedAt: v.number(),
    issuedAt: v.number(),
    status: v.union(v.literal("active"), v.literal("revoked")),
    schemaVersion: v.number(),
    linkedinAddedAt: v.optional(v.number()),
  })
    .index("by_userId_and_credentialYear", ["userId", "credentialYear"])
    .index("by_displayId", ["displayId"])
    .index("by_verificationSlug", ["verificationSlug"])
    .index("by_credentialYear_and_sequenceNumber", [
      "credentialYear",
      "sequenceNumber",
    ]),
  membershipVideoRenders: defineTable({
    cardId: v.id("membershipCards"),
    userId: v.id("users"),
    renderVersion: v.number(),
    renderToken: v.string(),
    status: v.union(
      v.literal("queued"),
      v.literal("rendering"),
      v.literal("ready"),
      v.literal("failed"),
    ),
    storageId: v.union(v.id("_storage"), v.null()),
    failureMessage: v.union(v.string(), v.null()),
    requestedAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_cardId", ["cardId"])
    .index("by_userId", ["userId"]),
  membershipCounters: defineTable({
    scope: v.string(),
    credentialYear: v.number(),
    nextSequenceNumber: v.number(),
    updatedAt: v.number(),
  }).index("by_scope", ["scope"]),
  categories: defineTable({
    slug: v.string(),
    name: v.string(),
    description: v.string(),
    sortOrder: v.number(),
    isActive: v.boolean(),
  })
    .index("by_slug", ["slug"])
    .index("by_sortOrder", ["sortOrder"]),
  posts: defineTable({
    authorId: v.id("users"),
    categoryId: v.id("categories"),
    title: v.string(),
    body: v.string(),
    createdAt: v.number(),
    mentionedUserIds: v.array(v.id("users")),
    commentCount: v.number(),
  })
    .index("by_createdAt", ["createdAt"])
    .index("by_category_createdAt", ["categoryId", "createdAt"])
    .index("by_author_createdAt", ["authorId", "createdAt"]),
  comments: defineTable({
    postId: v.id("posts"),
    authorId: v.id("users"),
    parentCommentId: v.union(v.id("comments"), v.null()),
    body: v.string(),
    createdAt: v.number(),
    mentionedUserIds: v.array(v.id("users")),
  })
    .index("by_post_createdAt", ["postId", "createdAt"])
    .index("by_parent_createdAt", ["parentCommentId", "createdAt"]),
  notifications: defineTable({
    userId: v.id("users"),
    type: v.literal("mention"),
    actorId: v.id("users"),
    postId: v.union(v.id("posts"), v.null()),
    commentId: v.union(v.id("comments"), v.null()),
    createdAt: v.number(),
    readAt: v.optional(v.number()),
  }).index("by_user_createdAt", ["userId", "createdAt"]),
});
