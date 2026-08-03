// PROTOTYPE: Three Skia membership badge directions, switchable via ?variant=.
// Delete the losing directions once the material and composition are validated.
import { useEffect, useMemo, useState } from "react";
import {
  AccessibilityInfo,
  Platform,
  Pressable,
  StyleSheet,
  Text as NativeText,
  useWindowDimensions,
  View,
} from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import {
  Blur,
  Canvas,
  Circle,
  Fill,
  Group,
  Line,
  LinearGradient,
  matchFont,
  Path,
  processTransform3d,
  RoundedRect,
  Shader,
  Skia,
  Text,
  useClock,
  useFonts,
  vec,
  type SkFont,
  type Uniforms,
} from "@shopify/react-native-skia";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import {
  useDerivedValue,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  PauseIcon,
  PlayIcon,
  XIcon,
} from "phosphor-react-native";

import { BRAND_ROOF_PATH } from "@/components/brand-assets";
import {
  METAL_BADGE_BACKGROUND_SHADER_SOURCE,
  METAL_BADGE_SHADER_SOURCE,
} from "@/components/prototypes/skia-membership-badge-shaders";
import { colors } from "@/lib/theme";

const LOOP_DURATION_MS = 10_000;
const TAU = Math.PI * 2;

const VARIANTS = {
  a: {
    index: 0,
    name: "Satin stainless",
    note: "Brushed 316L · broad softboxes · quiet engraving",
  },
  b: {
    index: 1,
    name: "Black chrome",
    note: "Mirror smoke · narrow strip lights · gallery contrast",
  },
  c: {
    index: 2,
    name: "Machined plate",
    note: "Bead-blasted steel · edge light · industrial registration",
  },
} as const;

type VariantKey = keyof typeof VARIANTS;

type BadgeGeometry = {
  cardHeight: number;
  cardWidth: number;
  cardX: number;
  cardY: number;
  height: number;
  scale: number;
  width: number;
};

type BadgeFonts = {
  display: SkFont;
  id: SkFont;
  label: SkFont;
  name: SkFont;
  small: SkFont;
};

const METAL_SHADER = Skia.RuntimeEffect.Make(METAL_BADGE_SHADER_SOURCE);

const BACKGROUND_SHADER = Skia.RuntimeEffect.Make(
  METAL_BADGE_BACKGROUND_SHADER_SOURCE,
);

function EngravedText({
  color,
  font,
  highlight = "rgba(255,255,255,0.22)",
  text,
  x,
  y,
}: {
  color: string;
  font: SkFont;
  highlight?: string;
  text: string;
  x: number;
  y: number;
}) {
  return (
    <Group>
      <Text color={highlight} font={font} text={text} x={x} y={y + 1.1} />
      <Text color={color} font={font} text={text} x={x} y={y} />
    </Group>
  );
}

function RoofMark({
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
      <Path color={color} path={BRAND_ROOF_PATH} />
    </Group>
  );
}

function SatinStainlessFace({
  fonts,
  geometry,
}: {
  fonts: BadgeFonts;
  geometry: BadgeGeometry;
}) {
  const { cardHeight: h, cardWidth: w, cardX: x, cardY: y, scale } = geometry;
  const ink = "rgba(23,27,30,0.88)";
  const softInk = "rgba(28,32,35,0.66)";

  return (
    <Group>
      <RoofMark
        color="rgba(28,32,35,0.82)"
        scale={0.25 * scale}
        x={x + 25 * scale}
        y={y + 22 * scale}
      />
      <EngravedText
        color={softInk}
        font={fonts.label}
        text="SOTI HOUSE · MEMBER"
        x={x + w - 145 * scale}
        y={y + 43 * scale}
      />

      <EngravedText
        color={ink}
        font={fonts.name}
        text="MARCOS VALERA"
        x={x + 27 * scale}
        y={y + 132 * scale}
      />
      <EngravedText
        color={softInk}
        font={fonts.small}
        text="BARCELONA · 2026"
        x={x + 29 * scale}
        y={y + 159 * scale}
      />

      <Line
        color="rgba(22,26,29,0.28)"
        p1={vec(x + 28 * scale, y + h - 52 * scale)}
        p2={vec(x + w - 28 * scale, y + h - 52 * scale)}
        strokeWidth={0.8}
      />
      <EngravedText
        color={softInk}
        font={fonts.label}
        text="GLOBAL MEMBERSHIP"
        x={x + 29 * scale}
        y={y + h - 25 * scale}
      />
      <EngravedText
        color={ink}
        font={fonts.id}
        text="#027"
        x={x + w - 78 * scale}
        y={y + h - 22 * scale}
      />
    </Group>
  );
}

function BlackChromeFace({
  fonts,
  geometry,
}: {
  fonts: BadgeFonts;
  geometry: BadgeGeometry;
}) {
  const { cardHeight: h, cardWidth: w, cardX: x, cardY: y, scale } = geometry;
  const center = x + w / 2;
  const label = "SOTI / 2026";
  const name = "MARCOS VALERA";
  const memberId = "MEMBER 0027";

  return (
    <Group>
      <RoofMark
        color="rgba(238,244,248,0.82)"
        scale={0.21 * scale}
        x={center - 15.5 * scale}
        y={y + 25 * scale}
      />
      <Text
        color="rgba(231,238,244,0.66)"
        font={fonts.label}
        text={label}
        x={center - 28 * scale}
        y={y + 79 * scale}
      />
      <Text
        color="rgba(246,249,251,0.96)"
        font={fonts.display}
        text={name}
        x={center - 112 * scale}
        y={y + 142 * scale}
      />
      <Line
        color="rgba(235,241,246,0.38)"
        p1={vec(center - 44 * scale, y + 162 * scale)}
        p2={vec(center + 44 * scale, y + 162 * scale)}
        strokeWidth={0.7}
      />
      <Text
        color="rgba(228,235,240,0.58)"
        font={fonts.small}
        text={memberId}
        x={center - 43 * scale}
        y={y + 190 * scale}
      />
      <Circle
        color="rgba(238,244,248,0.74)"
        cx={center - 54 * scale}
        cy={y + h - 24 * scale}
        r={2.2 * scale}
      />
      <Text
        color="rgba(228,235,240,0.52)"
        font={fonts.label}
        text="ACTIVE · VERIFIED"
        x={center - 46 * scale}
        y={y + h - 20 * scale}
      />
    </Group>
  );
}

function MachinedPlateFace({
  fonts,
  geometry,
}: {
  fonts: BadgeFonts;
  geometry: BadgeGeometry;
}) {
  const { cardHeight: h, cardWidth: w, cardX: x, cardY: y, scale } = geometry;
  const ink = "rgba(25,27,28,0.82)";
  const railX = x + 62 * scale;
  const rivets = [
    [x + 17 * scale, y + 17 * scale],
    [x + w - 17 * scale, y + 17 * scale],
    [x + 17 * scale, y + h - 17 * scale],
    [x + w - 17 * scale, y + h - 17 * scale],
  ] as const;

  return (
    <Group>
      {rivets.map(([cx, cy]) => (
        <Group key={`${cx}-${cy}`}>
          <Circle color="rgba(20,22,23,0.38)" cx={cx} cy={cy} r={5 * scale} />
          <Circle
            color="rgba(235,239,240,0.42)"
            cx={cx - 0.7 * scale}
            cy={cy - 0.7 * scale}
            r={2.7 * scale}
          />
        </Group>
      ))}

      <Line
        color="rgba(24,27,29,0.35)"
        p1={vec(railX, y + 24 * scale)}
        p2={vec(railX, y + h - 24 * scale)}
        strokeWidth={1}
      />
      <Group
        origin={vec(x + 33 * scale, y + h / 2)}
        transform={[{ rotate: -Math.PI / 2 }]}
      >
        <EngravedText
          color={ink}
          font={fonts.label}
          text="SOTI · GLOBAL · 0027"
          x={x - 43 * scale}
          y={y + h / 2 + 4 * scale}
        />
      </Group>

      <RoofMark
        color={ink}
        scale={0.23 * scale}
        x={x + 84 * scale}
        y={y + 28 * scale}
      />
      <EngravedText
        color={ink}
        font={fonts.label}
        text="MEMBERSHIP / SERIES 01"
        x={x + 136 * scale}
        y={y + 47 * scale}
      />
      <EngravedText
        color="rgba(18,20,21,0.90)"
        font={fonts.display}
        text="MARCOS"
        x={x + 84 * scale}
        y={y + 126 * scale}
      />
      <EngravedText
        color="rgba(18,20,21,0.90)"
        font={fonts.display}
        text="VALERA"
        x={x + 84 * scale}
        y={y + 166 * scale}
      />
      <EngravedText
        color={ink}
        font={fonts.small}
        text="BCN 41.3874° N / 2.1686° E"
        x={x + 86 * scale}
        y={y + h - 28 * scale}
      />
      <EngravedText
        color={ink}
        font={fonts.id}
        text="027"
        x={x + w - 76 * scale}
        y={y + h - 27 * scale}
      />
    </Group>
  );
}

function MetalBadgeStage({ variant }: { variant: VariantKey }) {
  const dimensions = useWindowDimensions();
  const width = Math.min(Math.max(dimensions.width - 24, 320), 880);
  const height = Math.min(Math.max(width * 0.7, 430), 570);
  const cardWidth = Math.min(width * 0.82, 570);
  const cardHeight = cardWidth / 1.586;
  const cardX = (width - cardWidth) / 2;
  const cardY = (height - cardHeight) / 2 - 4;
  const scale = cardWidth / 570;
  const geometry = useMemo<BadgeGeometry>(
    () => ({
      cardHeight,
      cardWidth,
      cardX,
      cardY,
      height,
      scale,
      width,
    }),
    [cardHeight, cardWidth, cardX, cardY, height, scale, width],
  );

  const customFontManager = useFonts({
    "Barlow Condensed": [
      require("../../assets/fonts/prototype/BarlowCondensed-Regular.ttf"),
      require("../../assets/fonts/prototype/BarlowCondensed-SemiBold.ttf"),
    ],
  });
  const fonts = useMemo<BadgeFonts | null>(() => {
    if (!customFontManager) {
      return null;
    }

    return {
      display: matchFont(
        {
          fontFamily: "Barlow Condensed",
          fontSize: 42 * scale,
          fontWeight: "600",
        },
        customFontManager,
      ),
      id: matchFont(
        {
          fontFamily: "Barlow Condensed",
          fontSize: 25 * scale,
          fontWeight: "600",
        },
        customFontManager,
      ),
      label: matchFont(
        {
          fontFamily: "Barlow Condensed",
          fontSize: 12 * scale,
          fontWeight: "600",
        },
        customFontManager,
      ),
      name: matchFont(
        {
          fontFamily: "Barlow Condensed",
          fontSize: 40 * scale,
          fontWeight: "600",
        },
        customFontManager,
      ),
      small: matchFont(
        {
          fontFamily: "Barlow Condensed",
          fontSize: 15 * scale,
          fontWeight: "400",
        },
        customFontManager,
      ),
    };
  }, [customFontManager, scale]);

  const clock = useClock();
  const dragX = useSharedValue(0);
  const dragY = useSharedValue(0);
  const pausedAt = useSharedValue<number | null>(null);
  const pausedDuration = useSharedValue(0);
  const reduceMotion = useSharedValue(false);
  const [isPaused, setIsPaused] = useState(false);
  const variantIndex = VARIANTS[variant].index;

  useEffect(() => {
    let mounted = true;

    void AccessibilityInfo.isReduceMotionEnabled().then((enabled) => {
      if (mounted) {
        reduceMotion.set(enabled);
      }
    });

    const subscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (enabled) => reduceMotion.set(enabled),
    );

    return () => {
      mounted = false;
      subscription.remove();
    };
  }, [reduceMotion]);

  const progress = useDerivedValue(() => {
    const heldTime = pausedAt.get();
    const currentTime = (heldTime ?? clock.get()) - pausedDuration.get();

    if (reduceMotion.get()) {
      return 0.16;
    }

    return (currentTime % LOOP_DURATION_MS) / LOOP_DURATION_MS;
  });

  const touch = useDerivedValue(() => ({
    x: dragX.get(),
    y: dragY.get(),
  }));

  const backgroundUniforms = useDerivedValue<Uniforms>(() => ({
    u_progress: progress.get(),
    u_resolution: { x: width, y: height },
    u_touch: touch.get(),
    u_variant: variantIndex,
  }));

  const surfaceUniforms = useDerivedValue<Uniforms>(() => ({
    u_origin: { x: cardX, y: cardY },
    u_progress: progress.get(),
    u_size: { x: cardWidth, y: cardHeight },
    u_touch: touch.get(),
    u_variant: variantIndex,
  }));

  const cardMatrix = useDerivedValue(() => {
    const phase = progress.get() * TAU;
    const ambition = variantIndex === 1 ? 1.18 : variantIndex === 2 ? 0.72 : 0.9;
    const rotateX =
      (Math.sin(phase + 0.3) * 0.085 + dragY.get() * -0.12) * ambition;
    const rotateY =
      (Math.sin(phase * 2 - 0.7) * 0.11 + dragX.get() * 0.16) * ambition;
    const rotateZ = Math.sin(phase) * 0.008 * ambition;

    return processTransform3d([
      { translateX: width / 2 },
      { translateY: height / 2 },
      { perspective: 920 },
      { rotateX },
      { rotateY },
      { rotateZ },
      { translateX: -width / 2 },
      { translateY: -height / 2 },
    ]);
  });

  const gesture = useMemo(
    () =>
      Gesture.Pan()
        .onUpdate((event) => {
          dragX.set(Math.max(-1, Math.min(1, event.translationX / 120)));
          dragY.set(Math.max(-1, Math.min(1, event.translationY / 100)));
        })
        .onEnd(() => {
          dragX.set(
            withSpring(0, {
              damping: 18,
              mass: 0.8,
              stiffness: 130,
            }),
          );
          dragY.set(
            withSpring(0, {
              damping: 18,
              mass: 0.8,
              stiffness: 130,
            }),
          );
        }),
    [dragX, dragY],
  );

  function togglePlayback() {
    if (pausedAt.get() === null) {
      pausedAt.set(clock.get());
      setIsPaused(true);
      return;
    }

    pausedDuration.set(
      pausedDuration.get() + clock.get() - (pausedAt.get() ?? clock.get()),
    );
    pausedAt.set(null);
    setIsPaused(false);
  }

  const edgeColor =
    variant === "b"
      ? "rgba(8,11,16,0.98)"
      : variant === "c"
        ? "rgba(83,84,82,0.98)"
        : "rgba(76,80,83,0.98)";

  return (
    <View style={[styles.stageFrame, { height, width }]}>
      <GestureDetector gesture={gesture}>
        <Canvas style={{ height, width }}>
          <Fill>
            {BACKGROUND_SHADER ? (
              <Shader
                source={BACKGROUND_SHADER}
                uniforms={backgroundUniforms}
              />
            ) : null}
          </Fill>

          <Group matrix={cardMatrix}>
            <RoundedRect
              color="rgba(0,0,0,0.72)"
              height={cardHeight}
              r={23 * scale}
              width={cardWidth}
              x={cardX}
              y={cardY + 23 * scale}
            >
              <Blur blur={23 * scale} />
            </RoundedRect>

            {[9, 7, 5, 3].map((offset) => (
              <RoundedRect
                color={edgeColor}
                height={cardHeight}
                key={offset}
                r={18 * scale}
                width={cardWidth}
                x={cardX}
                y={cardY + offset * scale}
              />
            ))}

            <RoundedRect
              height={cardHeight}
              r={18 * scale}
              width={cardWidth}
              x={cardX}
              y={cardY}
            >
              {METAL_SHADER ? (
                <Shader source={METAL_SHADER} uniforms={surfaceUniforms} />
              ) : null}
            </RoundedRect>

            <RoundedRect
              height={cardHeight}
              r={18 * scale}
              style="stroke"
              strokeWidth={2.2 * scale}
              width={cardWidth}
              x={cardX}
              y={cardY}
            >
              <LinearGradient
                colors={[
                  "rgba(255,255,255,0.64)",
                  "rgba(255,255,255,0.08)",
                  "rgba(0,0,0,0.42)",
                ]}
                end={vec(cardX + cardWidth, cardY + cardHeight)}
                start={vec(cardX, cardY)}
              />
            </RoundedRect>
            <RoundedRect
              color="rgba(0,0,0,0.24)"
              height={cardHeight - 7 * scale}
              r={15 * scale}
              style="stroke"
              strokeWidth={1}
              width={cardWidth - 7 * scale}
              x={cardX + 3.5 * scale}
              y={cardY + 3.5 * scale}
            />

            {fonts && variant === "a" ? (
              <SatinStainlessFace fonts={fonts} geometry={geometry} />
            ) : null}
            {fonts && variant === "b" ? (
              <BlackChromeFace fonts={fonts} geometry={geometry} />
            ) : null}
            {fonts && variant === "c" ? (
              <MachinedPlateFace fonts={fonts} geometry={geometry} />
            ) : null}
          </Group>
        </Canvas>
      </GestureDetector>

      <Pressable
        accessibilityLabel="Pause or resume the badge animation"
        accessibilityRole="button"
        onPress={togglePlayback}
        style={({ pressed }) => [
          styles.playbackButton,
          pressed ? styles.controlPressed : null,
        ]}
      >
        {isPaused ? (
          <PlayIcon color="#e8edf1" size={14} weight="fill" />
        ) : (
          <PauseIcon color="#e8edf1" size={14} weight="fill" />
        )}
        <NativeText style={styles.playbackText}>
          {isPaused ? "Resume" : "10s loop"}
        </NativeText>
      </Pressable>
    </View>
  );
}

export function VariantA() {
  return <MetalBadgeStage variant="a" />;
}

export function VariantB() {
  return <MetalBadgeStage variant="b" />;
}

export function VariantC() {
  return <MetalBadgeStage variant="c" />;
}

function isVariant(value: string | string[] | undefined): value is VariantKey {
  return typeof value === "string" && value in VARIANTS;
}

export function SkiaMembershipBadgeLab() {
  const params = useLocalSearchParams<{ variant?: string | string[] }>();
  const variant = isVariant(params.variant) ? params.variant : "a";
  const keys = Object.keys(VARIANTS) as VariantKey[];
  const currentIndex = keys.indexOf(variant);
  const current = VARIANTS[variant];

  function selectVariant(next: VariantKey) {
    router.replace({
      pathname: "/(public)/membership-badge-prototype",
      params: { variant: next },
    } as never);
  }

  function cycleVariant(direction: -1 | 1) {
    const nextIndex = (currentIndex + direction + keys.length) % keys.length;
    selectVariant(keys[nextIndex]);
  }

  useEffect(() => {
    if (Platform.OS !== "web") {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;

      if (
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable
      ) {
        return;
      }

      if (event.key === "ArrowLeft") {
        cycleVariant(-1);
      }

      if (event.key === "ArrowRight") {
        cycleVariant(1);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <Pressable
          accessibilityLabel="Close badge prototype"
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => [
            styles.closeButton,
            pressed ? styles.controlPressed : null,
          ]}
        >
          <XIcon color={colors.ink} size={20} weight="bold" />
        </Pressable>
        <View style={styles.headingCopy}>
          <NativeText style={styles.title}>Membership badge lab</NativeText>
          <NativeText style={styles.subtitle}>
            Drag the badge. Watch how the metal holds light.
          </NativeText>
        </View>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.stageArea}>
        {variant === "a" ? <VariantA /> : null}
        {variant === "b" ? <VariantB /> : null}
        {variant === "c" ? <VariantC /> : null}

        <View style={styles.variantCopy}>
          <NativeText style={styles.variantName}>
            {variant.toUpperCase()} · {current.name}
          </NativeText>
          <NativeText style={styles.variantNote}>{current.note}</NativeText>
        </View>
      </View>

      <View style={styles.switcher}>
        <Pressable
          accessibilityLabel="Previous badge direction"
          accessibilityRole="button"
          onPress={() => cycleVariant(-1)}
          style={({ pressed }) => [
            styles.switcherArrow,
            pressed ? styles.switcherPressed : null,
          ]}
        >
          <ArrowLeftIcon color="#0f1215" size={18} weight="bold" />
        </Pressable>
        <View style={styles.switcherLabel}>
          <NativeText style={styles.switcherKicker}>
            PROTOTYPE {currentIndex + 1} / {keys.length}
          </NativeText>
          <NativeText numberOfLines={1} style={styles.switcherName}>
            {current.name}
          </NativeText>
        </View>
        <Pressable
          accessibilityLabel="Next badge direction"
          accessibilityRole="button"
          onPress={() => cycleVariant(1)}
          style={({ pressed }) => [
            styles.switcherArrow,
            pressed ? styles.switcherPressed : null,
          ]}
        >
          <ArrowRightIcon color="#0f1215" size={18} weight="bold" />
        </Pressable>
      </View>
    </View>
  );
}

export default SkiaMembershipBadgeLab;

const styles = StyleSheet.create({
  screen: {
    alignItems: "center",
    backgroundColor: "#080a0d",
    flex: 1,
    paddingHorizontal: 12,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: 12,
    maxWidth: 880,
    paddingBottom: 12,
    paddingTop: Platform.OS === "web" ? 18 : 54,
    width: "100%",
  },
  closeButton: {
    alignItems: "center",
    borderColor: "rgba(235,240,244,0.14)",
    borderRadius: 20,
    borderWidth: 1,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  controlPressed: {
    opacity: 0.62,
    transform: [{ scale: 0.97 }],
  },
  headingCopy: {
    alignItems: "center",
    flex: 1,
    gap: 2,
  },
  title: {
    color: "#f1f4f6",
    fontSize: 18,
    fontWeight: "800",
  },
  subtitle: {
    color: "#89929a",
    fontSize: 12,
    lineHeight: 17,
  },
  headerSpacer: {
    width: 40,
  },
  stageArea: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    maxWidth: 880,
    paddingBottom: 92,
    width: "100%",
  },
  stageFrame: {
    borderColor: "rgba(235,240,244,0.09)",
    borderRadius: 22,
    borderWidth: 1,
    overflow: "hidden",
  },
  playbackButton: {
    alignItems: "center",
    backgroundColor: "rgba(8,10,13,0.72)",
    borderColor: "rgba(235,240,244,0.14)",
    borderRadius: 16,
    borderWidth: 1,
    bottom: 14,
    flexDirection: "row",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 7,
    position: "absolute",
    right: 14,
  },
  playbackText: {
    color: "#dce2e6",
    fontSize: 11,
    fontWeight: "700",
  },
  variantCopy: {
    gap: 3,
    marginTop: 14,
    paddingHorizontal: 8,
    width: "100%",
  },
  variantName: {
    color: "#e8edf1",
    fontSize: 14,
    fontWeight: "800",
  },
  variantNote: {
    color: "#79838b",
    fontSize: 12,
    lineHeight: 17,
  },
  switcher: {
    alignItems: "center",
    backgroundColor: "#edf0f2",
    borderColor: "rgba(255,255,255,0.68)",
    borderRadius: 28,
    borderWidth: 1,
    bottom: Platform.OS === "web" ? 22 : 28,
    flexDirection: "row",
    gap: 6,
    left: "50%",
    padding: 5,
    position: "absolute",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.36,
    shadowRadius: 24,
    transform: [{ translateX: -126 }],
    width: 252,
  },
  switcherArrow: {
    alignItems: "center",
    borderRadius: 20,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  switcherPressed: {
    backgroundColor: "rgba(15,18,21,0.08)",
  },
  switcherLabel: {
    alignItems: "center",
    flex: 1,
    gap: 1,
  },
  switcherKicker: {
    color: "#656c72",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.4,
  },
  switcherName: {
    color: "#0f1215",
    fontSize: 13,
    fontWeight: "800",
  },
});
