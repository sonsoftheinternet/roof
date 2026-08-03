import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
} from "react";
import { Platform, StyleSheet, View, type ViewStyle } from "react-native";
import {
  Blur,
  Canvas,
  Fill,
  Group,
  ImageFormat,
  Line,
  LinearGradient,
  Path,
  RoundedRect,
  Shader,
  Skia,
  Text,
  useCanvasRef,
  useFont,
  type SkFont,
  type Transforms3d,
  type Uniforms,
} from "@shopify/react-native-skia";
import {
  useDerivedValue,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";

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
const STILL_PHASE = STILL_PROGRESS * Math.PI * 2;
const BASE_ROTATE_X = Math.sin(STILL_PHASE + 0.3) * 0.085 * 0.9;
const BASE_ROTATE_Y = Math.sin(STILL_PHASE * 2 - 0.7) * 0.11 * 0.9;
const BASE_ROTATE_Z = Math.sin(STILL_PHASE) * 0.008 * 0.9;
const METAL_SHADER = Skia.RuntimeEffect.Make(METAL_BADGE_SHADER_SOURCE);
const BACKGROUND_SHADER = Skia.RuntimeEffect.Make(
  METAL_BADGE_BACKGROUND_SHADER_SOURCE,
);
const BARLOW_SEMIBOLD = require("../assets/fonts/prototype/BarlowCondensed-SemiBold.ttf");
const BARLOW_SEMIBOLD_SOURCE =
  Platform.OS === "web" ? asWebFontAsset(BARLOW_SEMIBOLD) : BARLOW_SEMIBOLD;

type MembershipBadgeCard = {
  credentialYear: number;
  displayId: string;
  displayNameSnapshot: string;
  placeNameSnapshot: string;
  sequenceNumber: number;
};

export type MembershipBadgeInteraction = {
  engagement: SharedValue<number>;
  lightX: SharedValue<number>;
  lightY: SharedValue<number>;
  pointerX: SharedValue<number>;
  pointerY: SharedValue<number>;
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
    interaction?: MembershipBadgeInteraction;
    onReadyChange?: (ready: boolean) => void;
    previewWidth: number;
  }
>(function MembershipBadgeArtwork(
  { card, interaction, onReadyChange, previewWidth },
  forwardedRef,
) {
  const canvasRef = useCanvasRef();
  const nameSize = useMemo(() => {
    const nameLength = card.displayNameSnapshot.trim().length;

    return nameLength <= 16
      ? 60
      : nameLength <= 22
        ? 53
        : nameLength <= 28
          ? 46
          : 40;
  }, [card.displayNameSnapshot]);
  const idFont = useFont(BARLOW_SEMIBOLD_SOURCE, 29);
  const labelFont = useFont(BARLOW_SEMIBOLD_SOURCE, 14);
  const nameFont = useFont(BARLOW_SEMIBOLD_SOURCE, nameSize);
  const smallFont = useFont(BARLOW_SEMIBOLD_SOURCE, 22);
  const idleEngagement = useSharedValue(0);
  const idleLightX = useSharedValue(0);
  const idleLightY = useSharedValue(0);
  const idlePointerX = useSharedValue(0);
  const idlePointerY = useSharedValue(0);
  const engagement = interaction?.engagement ?? idleEngagement;
  const lightX = interaction?.lightX ?? idleLightX;
  const lightY = interaction?.lightY ?? idleLightY;
  const pointerX = interaction?.pointerX ?? idlePointerX;
  const pointerY = interaction?.pointerY ?? idlePointerY;
  const fonts = useMemo<BadgeFonts | null>(() => {
    if (!idFont || !labelFont || !nameFont || !smallFont) {
      return null;
    }

    return {
      id: idFont,
      label: labelFont,
      name: nameFont,
      small: smallFont,
    };
  }, [idFont, labelFont, nameFont, smallFont]);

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
  const canvasStyle = {
    ...StyleSheet.flatten(styles.canvas),
    transform: Platform.OS === "web" ? `scale(${scale})` : [{ scale }],
    transformOrigin: "top left",
  } as unknown as ViewStyle;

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
        style={canvasStyle}
      >
        {fonts ? (
          <MembershipBadgeScene
            card={card}
            engagement={engagement}
            fonts={fonts}
            lightX={lightX}
            lightY={lightY}
            pointerX={pointerX}
            pointerY={pointerY}
          />
        ) : null}
      </Canvas>
    </View>
  );
});

function MembershipBadgeScene({
  card,
  engagement,
  fonts,
  lightX,
  lightY,
  pointerX,
  pointerY,
}: {
  card: MembershipBadgeCard;
  engagement: SharedValue<number>;
  fonts: BadgeFonts;
  lightX: SharedValue<number>;
  lightY: SharedValue<number>;
  pointerX: SharedValue<number>;
  pointerY: SharedValue<number>;
}) {
  const cardTransform = useDerivedValue<Transforms3d>(() => {
    const motion = engagement.get();
    const x = pointerX.get() * motion;
    const y = pointerY.get() * motion;

    return [
      {
        translate: [
          MEMBERSHIP_BADGE_IMAGE_WIDTH / 2,
          MEMBERSHIP_BADGE_IMAGE_HEIGHT / 2 - motion * 3,
        ],
      },
      { perspective: 1050 },
      { rotateX: BASE_ROTATE_X - y * 0.105 },
      { rotateY: BASE_ROTATE_Y + x * 0.125 },
      { rotateZ: BASE_ROTATE_Z + x * 0.004 },
      { scale: 1 + motion * 0.01 },
      {
        translate: [
          -MEMBERSHIP_BADGE_IMAGE_WIDTH / 2,
          -MEMBERSHIP_BADGE_IMAGE_HEIGHT / 2,
        ],
      },
    ];
  });
  const backgroundUniforms = useDerivedValue<Uniforms>(() => {
    const motion = engagement.get();
    const x = lightX.get() * motion;
    const y = lightY.get() * motion;

    return {
      u_motion: motion,
      u_progress: STILL_PROGRESS + x * 0.035,
      u_resolution: {
        x: MEMBERSHIP_BADGE_IMAGE_WIDTH,
        y: MEMBERSHIP_BADGE_IMAGE_HEIGHT,
      },
      u_touch: { x, y },
      u_variant: 0,
    };
  });
  const metalUniforms = useDerivedValue<Uniforms>(() => {
    const motion = engagement.get();
    const x = lightX.get() * motion;
    const y = lightY.get() * motion;

    return {
      u_motion: motion,
      u_origin: { x: CARD_X, y: CARD_Y },
      u_progress: STILL_PROGRESS + x * 0.035,
      u_size: { x: CARD_WIDTH, y: CARD_HEIGHT },
      u_touch: { x, y },
      u_variant: 0,
    };
  });
  const parsedSequenceNumber = Number.parseInt(
    card.displayId.match(/(\d+)$/)?.[1] ?? "",
    10,
  );
  const sequenceNumber = Number.isFinite(card.sequenceNumber)
    ? card.sequenceNumber
    : parsedSequenceNumber;
  const serial = Number.isFinite(sequenceNumber)
    ? `#${String(sequenceNumber).padStart(3, "0")}`
    : "#—";

  return (
    <Group>
      <Fill color="#07090a">
        {BACKGROUND_SHADER ? (
          <Shader
            source={BACKGROUND_SHADER}
            uniforms={backgroundUniforms}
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
              uniforms={metalUniforms}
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
          scale={0.44}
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
          y={CARD_Y + 166}
        />
        <EngravedText
          color="rgba(20,24,27,0.78)"
          font={fonts.small}
          text={`${card.placeNameSnapshot} · ${card.credentialYear}`
            .trim()
            .toUpperCase()
            .slice(0, 38)}
          x={CARD_X + 36}
          y={CARD_Y + 202}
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

function asWebFontAsset(uri: string) {
  return {
    __esModule: true as const,
    default: uri,
  };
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
