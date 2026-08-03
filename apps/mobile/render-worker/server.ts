import { Buffer } from "node:buffer";
import { timingSafeEqual } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

type BadgeCopy = {
  house: string;
  location: string;
  membershipLabel: string;
  name: string;
  serial: string;
};

type RenderRequest = {
  cardId: string;
  copy: BadgeCopy;
  renderVersion: number;
  uploadUrl: string;
};

const APP_ROOT = resolve(import.meta.dir, "..");
const PORT = parseInteger(Bun.env.PORT, 3000);
const MAX_CONCURRENT_RENDERS = parseInteger(
  Bun.env.MAX_CONCURRENT_RENDERS,
  1,
);
const RENDER_TIMEOUT_MS = parseInteger(Bun.env.RENDER_TIMEOUT_MS, 180_000);
const RENDERER_SECRET = Bun.env.RENDERER_SECRET?.trim();

if (!RENDERER_SECRET) {
  throw new Error("RENDERER_SECRET must be configured.");
}

let activeRenders = 0;

const server = Bun.serve({
  hostname: "0.0.0.0",
  port: PORT,
  async fetch(request) {
    const url = new URL(request.url);

    if (request.method === "GET" && url.pathname === "/health") {
      return Response.json({
        activeRenders,
        renderVersion: 1,
        status: "ok",
      });
    }

    if (request.method !== "POST" || url.pathname !== "/render") {
      return new Response("Not found", { status: 404 });
    }

    if (!isAuthorized(request.headers.get("authorization"))) {
      return new Response("Unauthorized", { status: 401 });
    }

    if (activeRenders >= MAX_CONCURRENT_RENDERS) {
      return Response.json(
        { error: "The renderer is busy. Retry shortly." },
        {
          headers: { "Retry-After": "20" },
          status: 503,
        },
      );
    }

    let renderRequest: RenderRequest;

    try {
      renderRequest = validateRenderRequest(await request.json());
    } catch (error) {
      return Response.json(
        {
          error:
            error instanceof Error ? error.message : "Invalid render request.",
        },
        { status: 400 },
      );
    }

    activeRenders += 1;

    try {
      const storageId = await renderAndUpload(renderRequest);

      return Response.json({
        cardId: renderRequest.cardId,
        renderVersion: renderRequest.renderVersion,
        storageId,
      });
    } catch (error) {
      console.error("Membership render failed", {
        cardId: renderRequest.cardId,
        error: error instanceof Error ? error.message : String(error),
      });

      return Response.json(
        { error: "The personalized membership film could not be rendered." },
        { status: 500 },
      );
    } finally {
      activeRenders -= 1;
    }
  },
});

console.log(`SOTI membership renderer listening on ${server.url}`);

async function renderAndUpload(request: RenderRequest) {
  const temporaryDirectory = await mkdtemp(
    join(tmpdir(), "soti-membership-render-"),
  );
  const outputPath = join(temporaryDirectory, "membership-10s.mp4");
  const encodedCopy = Buffer.from(
    JSON.stringify(request.copy),
    "utf8",
  ).toString("base64url");

  try {
    const renderProcess = Bun.spawn(
      [
        "bun",
        "scripts/render-membership-badge-prototype.tsx",
        "--skip-stills",
        "--video=a",
        `--copy-base64=${encodedCopy}`,
        `--output=${outputPath}`,
      ],
      {
        cwd: APP_ROOT,
        env: Bun.env,
        stderr: "pipe",
        stdout: "pipe",
      },
    );
    const stdoutPromise = new Response(renderProcess.stdout).text();
    const stderrPromise = new Response(renderProcess.stderr).text();
    let timeout: ReturnType<typeof setTimeout> | undefined;

    const exitCode = await Promise.race([
      renderProcess.exited,
      new Promise<number>((_, reject) => {
        timeout = setTimeout(() => {
          renderProcess.kill();
          reject(new Error("The renderer exceeded its time limit."));
        }, RENDER_TIMEOUT_MS);
      }),
    ]).finally(() => {
      if (timeout) {
        clearTimeout(timeout);
      }
    });
    const [stdout, stderr] = await Promise.all([
      stdoutPromise,
      stderrPromise,
    ]);

    if (exitCode !== 0) {
      throw new Error(
        `Renderer exited with code ${exitCode}: ${tail(stderr || stdout, 1200)}`,
      );
    }

    const uploadResponse = await fetch(request.uploadUrl, {
      body: Bun.file(outputPath),
      headers: {
        "Content-Type": "video/mp4",
      },
      method: "POST",
    });

    if (!uploadResponse.ok) {
      throw new Error(
        `Convex upload failed with ${uploadResponse.status}: ${tail(
          await uploadResponse.text(),
          500,
        )}`,
      );
    }

    const uploadPayload = (await uploadResponse.json()) as {
      storageId?: unknown;
    };

    if (
      typeof uploadPayload.storageId !== "string" ||
      !uploadPayload.storageId
    ) {
      throw new Error("Convex did not return a storage id.");
    }

    return uploadPayload.storageId;
  } finally {
    await rm(temporaryDirectory, { force: true, recursive: true });
  }
}

function validateRenderRequest(value: unknown): RenderRequest {
  if (typeof value !== "object" || value === null) {
    throw new Error("The request body must be an object.");
  }

  const request = value as Record<string, unknown>;
  const uploadUrl = requireString(request.uploadUrl, "uploadUrl", 2000);
  const parsedUploadUrl = new URL(uploadUrl);

  if (
    parsedUploadUrl.protocol !== "https:" ||
    !(
      parsedUploadUrl.hostname.endsWith(".convex.cloud") ||
      parsedUploadUrl.hostname.endsWith(".convex.site")
    )
  ) {
    throw new Error("The upload URL must point to Convex storage.");
  }

  if (typeof request.renderVersion !== "number" || request.renderVersion !== 1) {
    throw new Error("Unsupported render version.");
  }

  if (typeof request.copy !== "object" || request.copy === null) {
    throw new Error("The badge copy must be an object.");
  }

  const copy = request.copy as Record<string, unknown>;

  return {
    cardId: requireString(request.cardId, "cardId", 80),
    copy: {
      house: requireString(copy.house, "copy.house", 32),
      location: requireString(copy.location, "copy.location", 38),
      membershipLabel: requireString(
        copy.membershipLabel,
        "copy.membershipLabel",
        34,
      ),
      name: requireString(copy.name, "copy.name", 36),
      serial: requireString(copy.serial, "copy.serial", 12),
    },
    renderVersion: request.renderVersion,
    uploadUrl,
  };
}

function requireString(
  value: unknown,
  field: string,
  maximumLength: number,
) {
  if (typeof value !== "string") {
    throw new Error(`${field} must be a string.`);
  }

  const cleaned = value.trim();

  if (!cleaned || cleaned.length > maximumLength) {
    throw new Error(`${field} must be 1-${maximumLength} characters.`);
  }

  return cleaned;
}

function isAuthorized(authorization: string | null) {
  if (!authorization?.startsWith("Bearer ")) {
    return false;
  }

  const received = Buffer.from(authorization.slice("Bearer ".length));
  const expected = Buffer.from(RENDERER_SECRET!);

  return (
    received.length === expected.length && timingSafeEqual(received, expected)
  );
}

function parseInteger(value: string | undefined, fallback: number) {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function tail(value: string, maximumLength: number) {
  return value.length > maximumLength ? value.slice(-maximumLength) : value;
}
