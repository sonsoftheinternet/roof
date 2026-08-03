import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
} from "react";
import { StyleSheet, View } from "react-native";
import {
  Blur,
  Canvas,
  Fill,
  Group,
  ImageFormat,
  Line,
  LinearGradient,
  matchFont,
  Path,
  RoundedRect,
  Shader,
  Skia,
  Text,
  useCanvasRef,
  useFonts,
  type SkFont,
} from "@shopify/react-native-skia";

import { BRAND_ROOF_PATH } from "@/components/brand-assets";
import {
  METAL_BADGE_BACKGROUND_SHADER_SOURCE,
  METAL_BADGE_SHADER_SOURCE,
} from "@/components/prototypes/skia-membership-badge-shaders";

export const MEMBERSHIP_BADGE_IMAGE_WIDTH = 900;
export const MEMBERSHIP_BADGE_IMAGE_HEIGHT = 650;

const CARD_WIDTH = 640;
const CARD_HEIGHT = CARD_WIDTH / 1.586;
const CARD_X = (MEMBERSHIP_BADGE_IMAGE_WIDTH - CARD_WIDTH) / 2;
const CARD_Y = (MEMBERSHIP_BADGE_IMAGE_HEIGHT - CARD_HEIGHT) / 2 - 10;
const STILL_PROGRESS = 0.31;
const METAL_SHADER = Skia.RuntimeEffect.Make(METAL_BADGE_SHADER_SOURCE);
const BACKGROUND_SHADER = Skia.RuntimeEffect.Make(
  METAL_BADGE_BACKGROUND_SHADER_SOURCE,
);

type MembershipBadgeCard = {
  credentialYear: number;
  displayId: string;
  displayNameSnapshot: string;
  placeNameSnapshot: string;
  sequenceNumber: number;
};

type BadgeFonts = {
  id: SkFont;
  label: SkFont;
  name: SkFont;
  small: SkFont;
};

export type MembershipBadgeArtworkHandle = {
  capturePng: () => Promise<Uint8Array>;
};

export const MembershipBadgeArtwork = forwardRef<
  MembershipBadgeArtworkHandle,
  {
    card: MembershipBadgeCard;
    onReadyChange?: (ready: boolean) => void;
    previewWidth: number;
  }
>(function MembershipBadgeArtwork(
  { card, onReadyChange, previewWidth },
  forwardedRef,
) {
  const canvasRef = useCanvasRef();
  const fontManager = useFonts({
    "Barlow Condensed": [
      require("../assets/fonts/prototype/BarlowCondensed-Regular.ttf"),
      require("../assets/fonts/prototype/BarlowCondensed-SemiBold.ttf"),
    ],
  });
  const fonts = useMemo<BadgeFonts | null>(() => {
    if (!fontManager) {
      return null;
    }

    const nameLength = card.displayNameSnapshot.trim().length;
    const nameSize =
      nameLength <= 16
        ? 46
        : nameLength <= 22
          ? 40
          : nameLength <= 28
            ? 34
            : 30;

    return {
      id: matchFont(
        {
          fontFamily: "Barlow Condensed",
          fontSize: 29,
          fontWeight: "600",
        },
        fontManager,
      ),
      label: matchFont(
        {
          fontFamily: "Barlow Condensed",
          fontSize: 14,
          fontWeight: "600",
        },
        fontManager,
      ),
      name: matchFont(
        {
          fontFamily: "Barlow Condensed",
          fontSize: nameSize,
          fontWeight: "600",
        },
        fontManager,
      ),
      small: matchFont(
        {
          fontFamily: "Barlow Condensed",
          fontSize: 18,
          fontWeight: "400",
        },
        fontManager,
      ),
    };
  }, [card.displayNameSnapshot, fontManager]);

  useEffect(() => {
    onReadyChange?.(fonts !== null);
  }, [fonts, onReadyChange]);

  useImperativeHandle(
    forwardedRef,
    () => ({
      async capturePng() {
        if (!fonts || !canvasRef.current) {
          throw new Error("Your membership image is still loading.");
        }

        await nextFrame();
        const image = await canvasRef.current.makeImageSnapshotAsync();

        try {
          return image.encodeToBytes(ImageFormat.PNG, 100);
        } finally {
          image.dispose();
        }
      },
    }),
    [canvasRef, fonts],
  );

  const scale = previewWidth / MEMBERSHIP_BADGE_IMAGE_WIDTH;

  return (
    <View
      style={[
        styles.viewport,
        {
          height: previewWidth *
            (MEMBERSHIP_BADGE_IMAGE_HEIGHT / MEMBERSHIP_BADGE_IMAGE_WIDTH),
          width: previewWidth,
        },
      ]}
    >
      <Canvas
        colorSpace="srgb"
        opaque
        ref={canvasRef}
        style={[
          styles.canvas,
          {
            transform: [{ scale }],
            transformOrigin: "top left",
          },
        ]}
      >
        {fonts ? <MembershipBadgeScene card={card} fonts={fonts} /> : null}
      </Canvas>
    </View>
  );
});

function MembershipBadgeScene({
  card,
  fonts,
}: {
  card: MembershipBadgeCard;
  fonts: BadgeFonts;
}) {
  const phase = STILL_PROGRESS * Math.PI * 2;
  const cardTransform = [
    {
      translate: [
        MEMBERSHIP_BADGE_IMAGE_WIDTH / 2,
        MEMBERSHIP_BADGE_IMAGE_HEIGHT / 2,
      ] as [number, number],
    },
    { perspective: 1050 },
    { rotateX: Math.sin(phase + 0.3) * 0.085 * 0.9 },
    { rotateY: Math.sin(phase * 2 - 0.7) * 0.11 * 0.9 },
    { rotateZ: Math.sin(phase) * 0.008 * 0.9 },
    {
      translate: [
        -MEMBERSHIP_BADGE_IMAGE_WIDTH / 2,
        -MEMBERSHIP_BADGE_IMAGE_HEIGHT / 2,
      ] as [number, number],
    },
  ];
  const serial = `#${String(card.sequenceNumber).padStart(3, "0")}`;

  return (
    <Group>
      <Fill color="#07090a">
        {BACKGROUND_SHADER ? (
          <Shader
            source={BACKGROUND_SHADER}
            uniforms={{
              u_progress: STILL_PROGRESS,
              u_resolution: {
                x: MEMBERSHIP_BADGE_IMAGE_WIDTH,
                y: MEMBERSHIP_BADGE_IMAGE_HEIGHT,
              },
              u_touch: { x: 0, y: 0 },
              u_variant: 0,
            }}
          />
        ) : null}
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
            color="rgba(69,74,78,0.98)"
            height={CARD_HEIGHT}
            key={offset}
            r={21}
            width={CARD_WIDTH}
            x={CARD_X}
            y={CARD_Y + offset}
          />
        ))}

        <RoundedRect
          color="#aeb4b7"
          height={CARD_HEIGHT}
          r={21}
          width={CARD_WIDTH}
          x={CARD_X}
          y={CARD_Y}
        >
          {METAL_SHADER ? (
            <Shader
              source={METAL_SHADER}
              uniforms={{
                u_origin: { x: CARD_X, y: CARD_Y },
                u_progress: STILL_PROGRESS,
                u_size: { x: CARD_WIDTH, y: CARD_HEIGHT },
                u_touch: { x: 0, y: 0 },
                u_variant: 0,
              }}
            />
          ) : null}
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

        <RoofMark
          color="rgba(25,29,32,0.84)"
          scale={0.28}
          x={CARD_X + 31}
          y={CARD_Y + 27}
        />
        <EngravedText
          color="rgba(24,28,31,0.64)"
          font={fonts.label}
          text="SOTI HOUSE · MEMBER"
          x={CARD_X + CARD_WIDTH - 168}
          y={CARD_Y + 50}
        />
        <EngravedText
          color="rgba(20,24,27,0.90)"
          font={fonts.name}
          text={card.displayNameSnapshot.trim().toUpperCase().slice(0, 36)}
          x={CARD_X + 34}
          y={CARD_Y + 159}
        />
        <EngravedText
          color="rgba(25,29,32,0.66)"
          font={fonts.small}
          text={`${card.placeNameSnapshot} · ${card.credentialYear}`
            .trim()
            .toUpperCase()
            .slice(0, 38)}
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
        <EngravedText
          color="rgba(25,29,32,0.64)"
          font={fonts.label}
          text={card.displayId.toUpperCase().slice(0, 34)}
          x={CARD_X + 36}
          y={CARD_Y + CARD_HEIGHT - 32}
        />
        <EngravedText
          color="rgba(18,22,25,0.88)"
          font={fonts.id}
          text={serial}
          x={CARD_X + CARD_WIDTH - 91}
          y={CARD_Y + CARD_HEIGHT - 28}
        />
      </Group>
    </Group>
  );
}

function EngravedText({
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

function nextFrame() {
  return new Promise<void>((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}

const styles = StyleSheet.create({
  viewport: {
    backgroundColor: "#07090a",
    overflow: "hidden",
  },
  canvas: {
    height: MEMBERSHIP_BADGE_IMAGE_HEIGHT,
    left: 0,
    position: "absolute",
    top: 0,
    width: MEMBERSHIP_BADGE_IMAGE_WIDTH,
  },
});
