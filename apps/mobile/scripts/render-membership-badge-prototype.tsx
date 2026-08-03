import React from "react";
import { Buffer } from "node:buffer";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import {
  Blur,
  Circle,
  drawOffscreen,
  Fill,
  getSkiaExports,
  Group,
  ImageFormat,
  Line,
  LinearGradient,
  makeOffscreenSurface,
  Path,
  RoundedRect,
  Shader,
  Text,
  type SkFont,
} from "@shopify/react-native-skia/lib/commonjs/headless";
import { LoadSkiaWeb } from "@shopify/react-native-skia/lib/commonjs/web/LoadSkiaWeb";

import {
  METAL_BADGE_BACKGROUND_SHADER_SOURCE,
  METAL_BADGE_SHADER_SOURCE,
} from "../components/prototypes/skia-membership-badge-shaders";

const WIDTH = 900;
const HEIGHT = 650;
const CARD_WIDTH = 640;
const CARD_HEIGHT = CARD_WIDTH / 1.586;
const CARD_X = (WIDTH - CARD_WIDTH) / 2;
const CARD_Y = (HEIGHT - CARD_HEIGHT) / 2 - 10;
const PROGRESS = 0.31;
const VIDEO_SOURCE_FPS = 4;
const VIDEO_OUTPUT_FPS = 30;
const VIDEO_SECONDS = 10;
const ROOF_PATH =
  "M145 22H106L133.998 71H134L134.28 71.4941L143.569 87.75H143.519L143.66 88H46L45.999 87.9932C45.8329 87.9955 45.6666 88 45.5 88C25.8939 88 10 72.1061 10 52.5C10 39.5354 16.9509 28.1961 27.3281 22H2V2H134L145 22ZM63.6719 22C73.8532 28.0791 80.734 39.1091 80.9902 51.7676L98 22H63.6719Z";

type BadgeCopy = {
  house: string;
  location: string;
  membershipLabel: string;
  name: string;
  serial: string;
};

const SAMPLE_BADGE_COPY: BadgeCopy = {
  house: "SOTI HOUSE · MEMBER",
  location: "BARCELONA · 2026",
  membershipLabel: "GLOBAL MEMBERSHIP",
  name: "MARCOS VALERA",
  serial: "#027",
};

const SHARE_BADGE_COPY: BadgeCopy = {
  house: "SOTI HOUSE · MEMBER",
  location: "GLOBAL COMMUNITY · 2026",
  membershipLabel: "MEMBERSHIP / VERIFIED",
  name: "SOTI MEMBER",
  serial: "#SOTI",
};

await LoadSkiaWeb();

const { Skia } = getSkiaExports();
const metalEffect = Skia.RuntimeEffect.Make(METAL_BADGE_SHADER_SOURCE)!;
const backgroundEffect = Skia.RuntimeEffect.Make(
  METAL_BADGE_BACKGROUND_SHADER_SOURCE,
)!;

if (!metalEffect || !backgroundEffect) {
  throw new Error("The badge shader did not compile.");
}

const projectRoot = resolve(".");
const outputDirectory = resolve(projectRoot, ".prototype-output");
const regularTypeface = await loadTypeface(
  resolve(
    projectRoot,
    "assets/fonts/prototype/BarlowCondensed-Regular.ttf",
  ),
);
const semiboldTypeface = await loadTypeface(
  resolve(
    projectRoot,
    "assets/fonts/prototype/BarlowCondensed-SemiBold.ttf",
  ),
);
type HeadlessFonts = {
  display: SkFont;
  id: SkFont;
  label: SkFont;
  name: SkFont;
  small: SkFont;
};

const fonts = createFonts(SAMPLE_BADGE_COPY);

await mkdir(outputDirectory, { recursive: true });

if (!process.argv.includes("--skip-stills")) {
  for (const variant of [0, 1, 2] as const) {
    const surface = makeOffscreenSurface(WIDTH, HEIGHT);
    const image = await drawOffscreen(
      surface,
      <BadgePreview
        copy={SAMPLE_BADGE_COPY}
        fonts={fonts}
        progress={PROGRESS}
        variant={variant}
      />,
    );
    const key = ["a-satin-stainless", "b-black-chrome", "c-machined-plate"][
      variant
    ];
    const outputPath = resolve(outputDirectory, `${key}.png`);

    await writeFile(outputPath, image.encodeToBytes(ImageFormat.PNG, 100));
    image.dispose();
    surface.dispose();
    console.log(outputPath);
  }
}

const videoArgument = process.argv.find((argument) =>
  argument.startsWith("--video="),
);

if (videoArgument) {
  const requestedKey = videoArgument.split("=")[1];
  const requestedVariant =
    requestedKey === "a" ? 0 : requestedKey === "b" ? 1 : requestedKey === "c" ? 2 : null;

  if (requestedVariant === null) {
    throw new Error("Use --video=a, --video=b, or --video=c.");
  }

  const outputArgument = process.argv.find((argument) =>
    argument.startsWith("--output="),
  );
  const outputPath = outputArgument
    ? outputArgument.slice("--output=".length)
    : undefined;
  const copyArgument = process.argv.find((argument) =>
    argument.startsWith("--copy-base64="),
  );
  const copy = copyArgument
    ? parseBadgeCopy(copyArgument.slice("--copy-base64=".length))
    : process.argv.includes("--share-template")
      ? SHARE_BADGE_COPY
      : SAMPLE_BADGE_COPY;

  await renderVideo(requestedVariant, copy, outputPath);
}

function createFonts(copy: BadgeCopy): HeadlessFonts {
  const nameSize =
    copy.name.length <= 16
      ? 46
      : copy.name.length <= 22
        ? 40
        : copy.name.length <= 28
          ? 34
          : 30;

  return {
    display: Skia.Font(semiboldTypeface, 49),
    id: Skia.Font(semiboldTypeface, 29),
    label: Skia.Font(semiboldTypeface, 14),
    name: Skia.Font(semiboldTypeface, nameSize),
    small: Skia.Font(regularTypeface, 18),
  };
}

function parseBadgeCopy(encodedCopy: string): BadgeCopy {
  let payload: unknown;

  try {
    payload = JSON.parse(Buffer.from(encodedCopy, "base64url").toString("utf8"));
  } catch {
    throw new Error("The personalized badge copy is not valid base64 JSON.");
  }

  if (typeof payload !== "object" || payload === null) {
    throw new Error("The personalized badge copy must be an object.");
  }

  const copy = payload as Record<string, unknown>;

  return {
    house: cleanBadgeLine(copy.house, "house", 32),
    location: cleanBadgeLine(copy.location, "location", 38),
    membershipLabel: cleanBadgeLine(
      copy.membershipLabel,
      "membershipLabel",
      34,
    ),
    name: cleanBadgeLine(copy.name, "name", 36),
    serial: cleanBadgeLine(copy.serial, "serial", 12),
  };
}

function cleanBadgeLine(
  value: unknown,
  field: string,
  maximumLength: number,
) {
  if (typeof value !== "string") {
    throw new Error(`The personalized badge ${field} must be a string.`);
  }

  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, " ").trim();

  if (!cleaned || cleaned.length > maximumLength) {
    throw new Error(
      `The personalized badge ${field} must be 1-${maximumLength} characters.`,
    );
  }

  return cleaned;
}

async function loadTypeface(path: string) {
  const bytes = new Uint8Array(await readFile(path));
  const data = Skia.Data.fromBytes(bytes);
  const typeface = Skia.Typeface.MakeFreeTypeFaceFromData(data);

  if (!typeface) {
    throw new Error(`Could not load typeface at ${path}`);
  }

  return typeface;
}

function Engraved({
  color,
  font,
  text,
  x,
  y,
}: {
  color: string;
  font: SkFont;
  text: string;
  x: number;
  y: number;
}) {
  return (
    <Group>
      <Text
        color="rgba(255,255,255,0.21)"
        font={font}
        text={text}
        x={x}
        y={y + 1.2}
      />
      <Text color={color} font={font} text={text} x={x} y={y} />
    </Group>
  );
}

function Roof({
  color,
  scale,
  x,
  y,
}: {
  color: string;
  scale: number;
  x: number;
  y: number;
}) {
  return (
    <Group
      transform={[
        { translateX: x },
        { translateY: y },
        { scale },
      ]}
    >
      <Path color={color} path={ROOF_PATH} />
    </Group>
  );
}

function BadgePreview({
  copy,
  fonts,
  progress,
  variant,
}: {
  copy: BadgeCopy;
  fonts: HeadlessFonts;
  progress: number;
  variant: 0 | 1 | 2;
}) {
  const edgeColor =
    variant === 1
      ? "rgba(7,10,15,0.98)"
      : variant === 2
        ? "rgba(77,79,78,0.98)"
        : "rgba(69,74,78,0.98)";
  const phase = progress * Math.PI * 2;
  const ambition = variant === 1 ? 1.18 : variant === 2 ? 0.72 : 0.9;
  const cardTransform = [
    { translate: [WIDTH / 2, HEIGHT / 2] as [number, number] },
    { perspective: 1050 },
    { rotateX: Math.sin(phase + 0.3) * 0.085 * ambition },
    { rotateY: Math.sin(phase * 2 - 0.7) * 0.11 * ambition },
    { rotateZ: Math.sin(phase) * 0.008 * ambition },
    { translate: [-WIDTH / 2, -HEIGHT / 2] as [number, number] },
  ];

  return (
    <Group>
      <Fill>
        <Shader
          source={backgroundEffect}
          uniforms={{
            u_progress: progress,
            u_resolution: { x: WIDTH, y: HEIGHT },
            u_touch: { x: 0, y: 0 },
            u_variant: variant,
          }}
        />
      </Fill>

      <Group transform={cardTransform}>
        <RoundedRect
          color="rgba(0,0,0,0.74)"
          height={CARD_HEIGHT}
          r={26}
          width={CARD_WIDTH}
          x={CARD_X}
          y={CARD_Y + 27}
        >
          <Blur blur={26} />
        </RoundedRect>

        {[10, 8, 6, 4].map((offset) => (
          <RoundedRect
            color={edgeColor}
            height={CARD_HEIGHT}
            key={offset}
            r={21}
            width={CARD_WIDTH}
            x={CARD_X}
            y={CARD_Y + offset}
          />
        ))}

        <RoundedRect
          height={CARD_HEIGHT}
          r={21}
          width={CARD_WIDTH}
          x={CARD_X}
          y={CARD_Y}
        >
          <Shader
            source={metalEffect}
            uniforms={{
              u_origin: { x: CARD_X, y: CARD_Y },
              u_progress: progress,
              u_size: { x: CARD_WIDTH, y: CARD_HEIGHT },
              u_touch: { x: 0, y: 0 },
              u_variant: variant,
            }}
          />
        </RoundedRect>

        <RoundedRect
          height={CARD_HEIGHT}
          r={21}
          style="stroke"
          strokeWidth={2.5}
          width={CARD_WIDTH}
          x={CARD_X}
          y={CARD_Y}
        >
          <LinearGradient
            colors={[
              "rgba(255,255,255,0.68)",
              "rgba(255,255,255,0.08)",
              "rgba(0,0,0,0.44)",
            ]}
            end={{ x: CARD_X + CARD_WIDTH, y: CARD_Y + CARD_HEIGHT }}
            start={{ x: CARD_X, y: CARD_Y }}
          />
        </RoundedRect>

        {variant === 0 ? <SatinFace copy={copy} fonts={fonts} /> : null}
        {variant === 1 ? <ChromeFace fonts={fonts} /> : null}
        {variant === 2 ? <MachinedFace fonts={fonts} /> : null}
      </Group>
    </Group>
  );
}

async function renderVideo(
  variant: 0 | 1 | 2,
  copy: BadgeCopy,
  requestedOutputPath?: string,
) {
  const key = ["a-satin-stainless", "b-black-chrome", "c-machined-plate"][
    variant
  ];
  const outputPath = requestedOutputPath
    ? resolve(projectRoot, requestedOutputPath)
    : resolve(outputDirectory, `${key}-${VIDEO_SECONDS}s.mp4`);
  const videoFonts = createFonts(copy);

  await mkdir(dirname(outputPath), { recursive: true });
  const encoder = spawn(
    "ffmpeg",
    [
      "-y",
      "-f",
      "image2pipe",
      "-framerate",
      String(VIDEO_SOURCE_FPS),
      "-i",
      "pipe:0",
      "-an",
      "-vf",
      `minterpolate=fps=${VIDEO_OUTPUT_FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1`,
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "-r",
      String(VIDEO_OUTPUT_FPS),
      "-t",
      String(VIDEO_SECONDS),
      outputPath,
    ],
    {
      stdio: ["pipe", "ignore", "inherit"],
    },
  );

  if (!encoder.stdin) {
    throw new Error("FFmpeg did not expose an input stream.");
  }

  const surface = makeOffscreenSurface(WIDTH, HEIGHT);
  const loopFrameCount = VIDEO_SOURCE_FPS * VIDEO_SECONDS;
  const frameCount = loopFrameCount + 3;

  for (let frame = 0; frame < frameCount; frame += 1) {
    const image = await drawOffscreen(
      surface,
      <BadgePreview
        copy={copy}
        fonts={videoFonts}
        progress={(frame % loopFrameCount) / loopFrameCount}
        variant={variant}
      />,
    );
    const encodedFrame = image.encodeToBytes(ImageFormat.PNG, 100);

    if (!encoder.stdin.write(encodedFrame)) {
      await once(encoder.stdin, "drain");
    }

    image.dispose();

    if (
      frame < loopFrameCount &&
      (frame + 1) % VIDEO_SOURCE_FPS === 0
    ) {
      console.log(
        `Rendered ${(frame + 1) / VIDEO_SOURCE_FPS}s / ${VIDEO_SECONDS}s`,
      );
    }
  }

  surface.dispose();
  encoder.stdin.end();

  const [exitCode] = (await once(encoder, "close")) as [number];

  if (exitCode !== 0) {
    throw new Error(`FFmpeg exited with code ${exitCode}.`);
  }

  console.log(outputPath);
}

function SatinFace({
  copy,
  fonts,
}: {
  copy: BadgeCopy;
  fonts: HeadlessFonts;
}) {
  return (
    <Group>
      <Roof color="rgba(25,29,32,0.84)" scale={0.28} x={CARD_X + 31} y={CARD_Y + 27} />
      <Engraved
        color="rgba(24,28,31,0.64)"
        font={fonts.label}
        text={copy.house}
        x={CARD_X + CARD_WIDTH - 168}
        y={CARD_Y + 50}
      />
      <Engraved
        color="rgba(20,24,27,0.90)"
        font={fonts.name}
        text={copy.name}
        x={CARD_X + 34}
        y={CARD_Y + 159}
      />
      <Engraved
        color="rgba(25,29,32,0.66)"
        font={fonts.small}
        text={copy.location}
        x={CARD_X + 36}
        y={CARD_Y + 190}
      />
      <Line
        color="rgba(20,24,27,0.28)"
        p1={{ x: CARD_X + 35, y: CARD_Y + CARD_HEIGHT - 66 }}
        p2={{
          x: CARD_X + CARD_WIDTH - 35,
          y: CARD_Y + CARD_HEIGHT - 66,
        }}
        strokeWidth={1}
      />
      <Engraved
        color="rgba(25,29,32,0.64)"
        font={fonts.label}
        text={copy.membershipLabel}
        x={CARD_X + 36}
        y={CARD_Y + CARD_HEIGHT - 32}
      />
      <Engraved
        color="rgba(18,22,25,0.88)"
        font={fonts.id}
        text={copy.serial}
        x={CARD_X + CARD_WIDTH - 91}
        y={CARD_Y + CARD_HEIGHT - 28}
      />
    </Group>
  );
}

function ChromeFace({ fonts }: { fonts: HeadlessFonts }) {
  const center = WIDTH / 2;
  const title = "MARCOS VALERA";
  const label = "SOTI / 2026";
  const id = "MEMBER 0027";

  return (
    <Group>
      <Roof color="rgba(239,245,249,0.82)" scale={0.24} x={center - 18} y={CARD_Y + 31} />
      <Text
        color="rgba(232,239,244,0.62)"
        font={fonts.label}
        text={label}
        x={center - 33}
        y={CARD_Y + 97}
      />
      <Text
        color="rgba(248,250,252,0.96)"
        font={fonts.display}
        text={title}
        x={center - 128}
        y={CARD_Y + 176}
      />
      <Line
        color="rgba(235,241,246,0.38)"
        p1={{ x: center - 52, y: CARD_Y + 199 }}
        p2={{ x: center + 52, y: CARD_Y + 199 }}
        strokeWidth={1}
      />
      <Text
        color="rgba(229,236,241,0.58)"
        font={fonts.small}
        text={id}
        x={center - 51}
        y={CARD_Y + 232}
      />
      <Circle
        color="rgba(238,244,248,0.74)"
        cx={center - 64}
        cy={CARD_Y + CARD_HEIGHT - 30}
        r={2.6}
      />
      <Text
        color="rgba(228,235,240,0.52)"
        font={fonts.label}
        text="ACTIVE · VERIFIED"
        x={center - 54}
        y={CARD_Y + CARD_HEIGHT - 25}
      />
    </Group>
  );
}

function MachinedFace({ fonts }: { fonts: HeadlessFonts }) {
  const rivets = [
    [CARD_X + 21, CARD_Y + 21],
    [CARD_X + CARD_WIDTH - 21, CARD_Y + 21],
    [CARD_X + 21, CARD_Y + CARD_HEIGHT - 21],
    [CARD_X + CARD_WIDTH - 21, CARD_Y + CARD_HEIGHT - 21],
  ] as const;

  return (
    <Group>
      {rivets.map(([cx, cy]) => (
        <Group key={`${cx}-${cy}`}>
          <Circle color="rgba(18,20,21,0.38)" cx={cx} cy={cy} r={6} />
          <Circle
            color="rgba(237,240,241,0.44)"
            cx={cx - 1}
            cy={cy - 1}
            r={3.2}
          />
        </Group>
      ))}
      <Line
        color="rgba(22,25,27,0.34)"
        p1={{ x: CARD_X + 76, y: CARD_Y + 30 }}
        p2={{ x: CARD_X + 76, y: CARD_Y + CARD_HEIGHT - 30 }}
        strokeWidth={1.2}
      />
      <Roof color="rgba(22,25,27,0.82)" scale={0.27} x={CARD_X + 101} y={CARD_Y + 36} />
      <Engraved
        color="rgba(22,25,27,0.78)"
        font={fonts.label}
        text="MEMBERSHIP / SERIES 01"
        x={CARD_X + 166}
        y={CARD_Y + 58}
      />
      <Engraved
        color="rgba(17,19,20,0.92)"
        font={fonts.display}
        text="MARCOS"
        x={CARD_X + 102}
        y={CARD_Y + 160}
      />
      <Engraved
        color="rgba(17,19,20,0.92)"
        font={fonts.display}
        text="VALERA"
        x={CARD_X + 102}
        y={CARD_Y + 209}
      />
      <Engraved
        color="rgba(22,25,27,0.78)"
        font={fonts.small}
        text="BCN 41.3874° N / 2.1686° E"
        x={CARD_X + 104}
        y={CARD_Y + CARD_HEIGHT - 36}
      />
      <Engraved
        color="rgba(17,19,20,0.88)"
        font={fonts.id}
        text="027"
        x={CARD_X + CARD_WIDTH - 91}
        y={CARD_Y + CARD_HEIGHT - 33}
      />
    </Group>
  );
}
