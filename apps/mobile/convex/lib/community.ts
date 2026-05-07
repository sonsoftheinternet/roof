export const DEFAULT_CATEGORIES = [
  {
    slug: "learnings",
    name: "Learnings",
    description: "What we are learning while building, shipping, and reflecting.",
    sortOrder: 0,
  },
  {
    slug: "async-rhythm",
    name: "Async Rhythm",
    description: "Threaded updates that help everyone stay in sync across time zones.",
    sortOrder: 1,
  },
  {
    slug: "asks",
    name: "Asks",
    description: "Questions, feedback requests, and unblockers from the community.",
    sortOrder: 2,
  },
  {
    slug: "city-notes",
    name: "City Notes",
    description: "Local context, meetup pings, and who is around in a given city.",
    sortOrder: 3,
  },
] as const;

export const DEFAULT_BATCHES = [
  {
    slug: "dec25-barcelona",
    label: "Dec25 Barcelona",
    houseName: "Kubrick",
    cityName: "Barcelona",
    badgeCode: "k25",
    badgeColor: "#c56f42",
    startsOn: "2025-12-15",
    endsOn: "2025-12-22",
    sortOrder: 0,
  },
  {
    slug: "apr26-valencia",
    label: "Apr26 Valencia",
    houseName: "Apr26 Valencia",
    cityName: "Valencia",
    badgeCode: "v26",
    badgeColor: "#4ba68f",
    sortOrder: 1,
  },
] as const;

export function normalizeUsername(value: string) {
  return value.trim().replace(/^@+/, "").toLowerCase();
}

export function slugify(value: string, maxLength = 48) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength);
}

export function slugifyCategory(value: string) {
  return slugify(value);
}

export function normalizeBadgeCode(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 6);
}

export function normalizeBadgeColor(value: string) {
  const normalized = value.trim();

  if (!/^#[0-9a-fA-F]{6}$/.test(normalized)) {
    throw new Error("Use a 6-digit hex color like #c56f42.");
  }

  return normalized.toLowerCase();
}

export function inferBadgeCode({
  label,
  houseName,
  cityName,
  startsOn,
}: {
  label: string;
  houseName: string;
  cityName: string;
  startsOn?: string;
}) {
  const normalizedHouse = normalizeBadgeCode(houseName);
  const normalizedCity = normalizeBadgeCode(cityName);
  const houseLooksSeasonal =
    /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\d{2}/.test(
      normalizedHouse,
    ) || normalizedHouse.includes(normalizedCity);
  const source = houseLooksSeasonal ? normalizedCity : normalizedHouse;
  const firstLetter = source[0] ?? normalizedCity[0];
  const yearMatch = (startsOn ?? label).match(/(?:20)?(\d{2})/);

  return `${firstLetter ?? "b"}${yearMatch?.[1] ?? ""}`.slice(0, 6);
}

export async function findActiveInviteByUsername(ctx: any, githubUsername: string) {
  const normalized = normalizeUsername(githubUsername);
  const invites = await ctx.db
    .query("invites")
    .withIndex("by_githubUsername", (q: any) => q.eq("githubUsername", normalized))
    .collect();

  return invites.find((invite: any) => invite.revokedAt === undefined) ?? null;
}

export async function ensureDefaultCategories(ctx: any) {
  const existing = await ctx.db.query("categories").take(1);

  if (existing.length > 0) {
    return;
  }

  for (const category of DEFAULT_CATEGORIES) {
    await ctx.db.insert("categories", {
      ...category,
      isActive: true,
    });
  }
}

export async function ensureDefaultBatches(ctx: any) {
  for (const batch of DEFAULT_BATCHES) {
    const existing = await ctx.db
      .query("batches")
      .withIndex("by_slug", (q: any) => q.eq("slug", batch.slug))
      .unique();

    if (existing) {
      continue;
    }

    await ctx.db.insert("batches", {
      ...batch,
      isActive: true,
    });
  }
}
