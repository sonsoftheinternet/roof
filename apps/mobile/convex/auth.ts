import Google from "@auth/core/providers/google";
import GitHub from "@auth/core/providers/github";
import { convexAuth } from "@convex-dev/auth/server";

import {
  ensureDefaultBatches,
  ensureDefaultCategories,
  findActiveInviteByUsername,
  normalizeUsername,
} from "./lib/community";
import { isAdminRole, resolveManagedRole } from "./lib/auth";

type AppProfile = {
  id: string;
  name: string;
  email?: string;
  image?: string;
  username: string;
};

function firstString(
  profile: Record<string, unknown>,
  keys: string[],
): string | undefined {
  for (const key of keys) {
    const value = profile[key];

    if (typeof value === "string" && value.trim()) {
      return value;
    }

    if (typeof value === "number") {
      return String(value);
    }
  }

  return undefined;
}

function requireOAuthId(
  provider: string,
  profile: Record<string, unknown>,
  keys: string[],
) {
  const id = firstString(profile, keys);

  if (!id) {
    throw new Error(`${provider} did not return an account id.`);
  }

  return id;
}

function googleProfile(profile: Record<string, unknown>) {
  const email = firstString(profile, ["email"]);
  const fallbackUsername = email?.split("@")[0];

  return {
    id: firstString(profile, ["sub", "id"]) ?? "",
    name: firstString(profile, ["name", "given_name", "username"]) ?? "",
    email,
    image: firstString(profile, ["picture", "image"]),
    username: normalizeUsername(
      firstString(profile, ["username", "given_name", "name"]) ??
        fallbackUsername ??
        "",
    ),
  };
}

function githubProfile(profile: Record<string, unknown>) {
  return {
    id: firstString(profile, ["id"]) ?? "",
    name: firstString(profile, ["name", "login", "username"]) ?? "",
    email: firstString(profile, ["email"]),
    image: firstString(profile, ["avatar_url", "image"]),
    username: normalizeUsername(
      firstString(profile, ["login", "username", "name"]) ?? "",
    ),
  };
}

function appProfile(
  provider: string,
  profile: Record<string, unknown>,
) {
  if (provider === "github") {
    return githubProfile(profile);
  }

  return googleProfile(profile);
}

function normalizeEmail(email: string | undefined) {
  return email?.trim().toLowerCase();
}

async function findPreferredUserByEmail(
  ctx: any,
  email: string,
  currentUserId?: string,
) {
  const users = await ctx.db
    .query("users")
    .withIndex("email", (q: any) => q.eq("email", email))
    .take(20);

  if (users.length === 0) {
    return null;
  }

  return (
    users.find((user: any) => user.status === "active") ??
    users.find(
      (user: any) => currentUserId !== undefined && user._id === currentUserId,
    ) ??
    users.find((user: any) => user.status === "invited") ??
    users[0]
  );
}

async function updateUserFromProfile(
  ctx: any,
  user: any,
  profile: AppProfile,
  invite: any,
) {
  const role = resolveManagedRole(
    user.username,
    invite?.role ?? user.role ?? "member",
  );

  await ctx.db.patch(user._id, {
    name: profile.name || user.name,
    image: profile.image ?? user.image,
    email: normalizeEmail(profile.email) ?? user.email,
    displayName: user.displayName || profile.name || user.username,
    avatarUrl: profile.image ?? user.avatarUrl,
    batchIds: invite?.batchIds ?? user.batchIds,
    role,
  });

  if (isAdminRole(role)) {
    await ensureDefaultCategories(ctx);
  }

  await ensureDefaultBatches(ctx);

  return user._id;
}

export const { auth, signIn, signOut, store, isAuthenticated } = convexAuth({
  providers: [
    GitHub({
      profile(profile) {
        return {
          ...githubProfile(profile as Record<string, unknown>),
          id: requireOAuthId("GitHub", profile as Record<string, unknown>, ["id"]),
        };
      },
    }),
    Google({
      profile(profile) {
        return {
          ...googleProfile(profile as Record<string, unknown>),
          id: requireOAuthId("Google", profile as Record<string, unknown>, [
            "sub",
            "id",
          ]),
        };
      },
    }),
  ],
  callbacks: {
    async redirect({ redirectTo }) {
      return redirectTo;
    },
    async createOrUpdateUser(ctx, args) {
      const profile = appProfile(args.provider.id, args.profile);
      const normalizedEmail = normalizeEmail(profile.email);
      const invite = await findActiveInviteByUsername(ctx, profile.username);
      const now = Date.now();

      if (args.existingUserId !== null) {
        const existingUser = await ctx.db.get(args.existingUserId);

        if (existingUser === null) {
          throw new Error("Expected existing user to be present.");
        }

        if (normalizedEmail && existingUser.status !== "active") {
          const preferredUser = await findPreferredUserByEmail(
            ctx,
            normalizedEmail,
            args.existingUserId,
          );

          if (
            preferredUser !== null &&
            preferredUser._id !== args.existingUserId &&
            preferredUser.status === "active"
          ) {
            return await updateUserFromProfile(ctx, preferredUser, profile, invite);
          }
        }

        return await updateUserFromProfile(ctx, existingUser, profile, invite);
      }

      if (normalizedEmail) {
        const userWithSameEmail = await findPreferredUserByEmail(ctx, normalizedEmail);

        if (userWithSameEmail !== null) {
          return await updateUserFromProfile(ctx, userWithSameEmail, profile, invite);
        }
      }

      const role = resolveManagedRole(profile.username, invite?.role ?? "member");

      const userId = await ctx.db.insert("users", {
        authUserId: profile.id || profile.username,
        username: profile.username,
        name: profile.name || profile.username,
        image: profile.image,
        email: normalizedEmail,
        displayName: profile.name || profile.username,
        avatarUrl: profile.image,
        batchIds: invite?.batchIds,
        role,
        status: "invited",
        createdAt: now,
      });

      if (isAdminRole(role)) {
        await ensureDefaultCategories(ctx);
      }

      await ensureDefaultBatches(ctx);

      return userId;
    },
  },
});
