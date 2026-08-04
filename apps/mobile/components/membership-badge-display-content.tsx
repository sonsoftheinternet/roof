import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  View,
  type PointerEvent as NativePointerEvent,
} from "react-native";
import {
  Easing,
  useFrameCallback,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import {
  MEMBERSHIP_BADGE_IMAGE_HEIGHT,
  MEMBERSHIP_BADGE_IMAGE_WIDTH,
  MembershipBadgeArtwork,
} from "@/components/membership-badge-artwork";
import { colors } from "@/lib/theme";

const POINTER_RESPONSE_MS = 72;
const LIGHT_RESPONSE_MS = 190;
const MAX_FRAME_DELTA_MS = 32;

type MembershipBadgeDisplayCard = {
  credentialYear: number;
  displayId: string;
  displayNameSnapshot: string;
  placeNameSnapshot: string;
  sequenceNumber: number;
};

export type MembershipBadgeDisplayProps = {
  card: MembershipBadgeDisplayCard;
};

export function MembershipBadgeDisplay({
  card,
}: MembershipBadgeDisplayProps) {
  const [artworkReady, setArtworkReady] = useState(false);
  const [previewWidth, setPreviewWidth] = useState(0);
  const reducedMotion = useReducedMotion();
  const engagement = useSharedValue(0);
  const lightX = useSharedValue(0);
  const lightY = useSharedValue(0);
  const pointerX = useSharedValue(0);
  const pointerY = useSharedValue(0);
  const targetX = useSharedValue(0);
  const targetY = useSharedValue(0);
  const frameRef = useRef<View>(null);
  const isEngagedRef = useRef(false);

  useFrameCallback((frameInfo) => {
    if (reducedMotion) {
      return;
    }

    const elapsed = Math.min(
      frameInfo.timeSincePreviousFrame ?? 16.67,
      MAX_FRAME_DELTA_MS,
    );
    const pointerBlend = 1 - Math.exp(-elapsed / POINTER_RESPONSE_MS);
    const lightBlend = 1 - Math.exp(-elapsed / LIGHT_RESPONSE_MS);
    const nextTargetX = targetX.get();
    const nextTargetY = targetY.get();

    pointerX.set(
      pointerX.get() + (nextTargetX - pointerX.get()) * pointerBlend,
    );
    pointerY.set(
      pointerY.get() + (nextTargetY - pointerY.get()) * pointerBlend,
    );
    lightX.set(lightX.get() + (nextTargetX - lightX.get()) * lightBlend);
    lightY.set(lightY.get() + (nextTargetY - lightY.get()) * lightBlend);
  });

  useEffect(() => {
    if (!reducedMotion) {
      return;
    }

    isEngagedRef.current = false;
    engagement.set(0);
    lightX.set(0);
    lightY.set(0);
    pointerX.set(0);
    pointerY.set(0);
    targetX.set(0);
    targetY.set(0);
  }, [
    engagement,
    lightX,
    lightY,
    pointerX,
    pointerY,
    reducedMotion,
    targetX,
    targetY,
  ]);

  const settleBadge = useCallback(() => {
    if (reducedMotion) {
      engagement.set(0);
      lightX.set(0);
      lightY.set(0);
      pointerX.set(0);
      pointerY.set(0);
      targetX.set(0);
      targetY.set(0);
      return;
    }

    isEngagedRef.current = false;
    targetX.set(0);
    targetY.set(0);
    engagement.set(
      withTiming(0, {
        duration: 320,
        easing: Easing.out(Easing.quad),
      }),
    );
  }, [
    engagement,
    lightX,
    lightY,
    pointerX,
    pointerY,
    reducedMotion,
    targetX,
    targetY,
  ]);

  useEffect(() => {
    if (Platform.OS !== "web" || reducedMotion) {
      return;
    }

    function handleGlobalPointerMove(event: PointerEvent) {
      if (!isEngagedRef.current) {
        return;
      }

      const frame = frameRef.current as unknown as {
        getBoundingClientRect?: () => {
          bottom: number;
          left: number;
          right: number;
          top: number;
        };
      };
      const bounds = frame.getBoundingClientRect?.();

      if (
        !bounds ||
        event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom
      ) {
        settleBadge();
      }
    }

    window.addEventListener("pointermove", handleGlobalPointerMove);
    window.addEventListener("blur", settleBadge);

    return () => {
      window.removeEventListener("pointermove", handleGlobalPointerMove);
      window.removeEventListener("blur", settleBadge);
    };
  }, [reducedMotion, settleBadge]);

  function handleHoverIn(event: NativePointerEvent) {
    if (reducedMotion || event.nativeEvent.pointerType === "touch") {
      return;
    }

    isEngagedRef.current = true;
    engagement.set(
      withTiming(1, {
        duration: 180,
        easing: Easing.out(Easing.quad),
      }),
    );
  }

  function handlePointerMove(event: NativePointerEvent) {
    if (reducedMotion || event.nativeEvent.pointerType === "touch") {
      return;
    }

    const target = event.currentTarget as unknown as {
      getBoundingClientRect?: () => {
        height: number;
        left: number;
        top: number;
        width: number;
      };
    };
    const bounds = target.getBoundingClientRect?.();

    if (!bounds || bounds.width === 0 || bounds.height === 0) {
      return;
    }

    const x = (event.nativeEvent.clientX - bounds.left) / bounds.width;
    const y = (event.nativeEvent.clientY - bounds.top) / bounds.height;
    const nextX = Math.max(-1, Math.min(1, x * 2 - 1));
    const nextY = Math.max(-1, Math.min(1, y * 2 - 1));

    if (!isEngagedRef.current) {
      isEngagedRef.current = true;
      engagement.set(
        withTiming(1, {
          duration: 180,
          easing: Easing.out(Easing.quad),
        }),
      );
    }

    targetX.set(nextX);
    targetY.set(nextY);
  }

  function handleHoverOut() {
    settleBadge();
  }

  return (
    <View
      accessibilityLabel={`SOTI membership badge ${card.displayId}`}
      accessible
      ref={frameRef}
      onLayout={(event) => {
        const width = Math.round(event.nativeEvent.layout.width);

        if (width !== previewWidth) {
          setPreviewWidth(width);
        }
      }}
      onPointerEnter={handleHoverIn}
      onPointerLeave={handleHoverOut}
      onPointerMove={handlePointerMove}
      style={styles.frame}
    >
      {previewWidth > 0 ? (
        <MembershipBadgeArtwork
          card={card}
          interaction={{ engagement, lightX, lightY, pointerX, pointerY }}
          onReadyChange={setArtworkReady}
          previewWidth={previewWidth}
        />
      ) : null}
      {!artworkReady ? (
        <View style={styles.loading}>
          <ActivityIndicator color={colors.accent} />
          <Text style={styles.loadingText}>Engraving your badge...</Text>
        </View>
      ) : null}
    </View>
  );
}

export default MembershipBadgeDisplay;

const styles = StyleSheet.create({
  frame: {
    aspectRatio:
      MEMBERSHIP_BADGE_IMAGE_WIDTH / MEMBERSHIP_BADGE_IMAGE_HEIGHT,
    backgroundColor: "#07090a",
    borderRadius: 12,
    overflow: "hidden",
    width: "100%",
  },
  loading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    backgroundColor: "#07090a",
    gap: 10,
    justifyContent: "center",
  },
  loadingText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "700",
  },
});
