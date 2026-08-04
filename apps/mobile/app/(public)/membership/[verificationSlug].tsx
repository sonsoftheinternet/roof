import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Easing,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { WarningCircleIcon } from "phosphor-react-native";

import { BrandLogo, BrandRoof } from "@/components/brand-assets";
import { MembershipBadgeDisplay } from "@/components/membership-badge-display";
import { api } from "@/convex/_generated/api";
import { useQuery } from "@/lib/convex";
import { colors, layout } from "@/lib/theme";

function revealStyle(
  progress: Animated.Value,
  translateY = 12,
  startScale = 0.985,
) {
  return {
    opacity: progress,
    transform: [
      {
        translateY: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [translateY, 0],
        }),
      },
      {
        scale: progress.interpolate({
          inputRange: [0, 1],
          outputRange: [startScale, 1],
        }),
      },
    ],
  };
}

export default function MembershipVerificationScreen() {
  const params = useLocalSearchParams<{ verificationSlug?: string }>();
  const verificationSlug =
    typeof params.verificationSlug === "string" ? params.verificationSlug : "";
  const card = useQuery(
    api.membershipCards.getByVerificationSlug,
    verificationSlug ? { verificationSlug } : "skip",
  );
  const brandTravelProgress = useRef(new Animated.Value(0)).current;
  const logoProgress = useRef(new Animated.Value(0)).current;
  const wordmarkProgress = useRef(new Animated.Value(0)).current;
  const cardProgress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!verificationSlug || card === undefined || card === null) {
      return;
    }

    let animation: Animated.CompositeAnimation | null = null;
    let isMounted = true;
    const values = [
      brandTravelProgress,
      logoProgress,
      wordmarkProgress,
      cardProgress,
    ];

    function finishImmediately() {
      values.forEach((value) => value.setValue(1));
    }

    function runIntro() {
      values.forEach((value) => value.setValue(0));
      animation = Animated.sequence([
        Animated.timing(logoProgress, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(wordmarkProgress, {
          toValue: 1,
          duration: 620,
          easing: Easing.bezier(0.16, 1, 0.3, 1),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.timing(brandTravelProgress, {
            toValue: -0.015,
            duration: 220,
            easing: Easing.inOut(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(brandTravelProgress, {
            toValue: 1,
            duration: 720,
            easing: Easing.bezier(0.16, 1, 0.3, 1),
            useNativeDriver: true,
          }),
        ]),
        Animated.timing(cardProgress, {
          toValue: 1,
          duration: 520,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
      animation.start();
    }

    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduceMotionEnabled) => {
        if (!isMounted) {
          return;
        }

        if (reduceMotionEnabled) {
          finishImmediately();
          return;
        }

        runIntro();
      })
      .catch(() => {
        if (isMounted) {
          runIntro();
        }
      });

    const reduceMotionSubscription = AccessibilityInfo.addEventListener(
      "reduceMotionChanged",
      (reduceMotionEnabled) => {
        animation?.stop();

        if (reduceMotionEnabled) {
          finishImmediately();
          return;
        }

        runIntro();
      },
    );

    return () => {
      isMounted = false;
      animation?.stop();
      reduceMotionSubscription.remove();
    };
  }, [
    brandTravelProgress,
    card,
    cardProgress,
    logoProgress,
    verificationSlug,
    wordmarkProgress,
  ]);

  if (!verificationSlug) {
    return (
      <View style={styles.centered}>
        <Text style={styles.title}>Membership card not found</Text>
      </View>
    );
  }

  if (card === undefined) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={colors.selected} />
      </View>
    );
  }

  if (card === null) {
    return (
      <View style={styles.centered}>
        <WarningCircleIcon color={colors.danger} size={36} weight="fill" />
        <Text style={styles.title}>Membership card not found</Text>
        <Text style={styles.copy}>This verification link is not registered with SOTI.</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Animated.View
        style={[
          styles.brandLockup,
          {
            transform: [
              {
                translateY: brandTravelProgress.interpolate({
                  inputRange: [-0.015, 0, 1],
                  outputRange: [168, 160, 0],
                }),
              },
              {
                scale: brandTravelProgress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1.08, 1],
                }),
              },
            ],
          },
        ]}
      >
        <Animated.View style={[styles.logoMark, revealStyle(logoProgress, 8, 0.97)]}>
          <BrandRoof color={colors.ink} height={37} width={60} />
        </Animated.View>
        <Animated.View
          accessible
          accessibilityLabel="Roof"
          accessibilityRole="image"
          style={[styles.wordmark, revealStyle(wordmarkProgress, 9, 0.985)]}
        >
          <BrandLogo color={colors.ink} height={34} width={96} />
        </Animated.View>
      </Animated.View>

      <Animated.View style={[styles.cardReveal, revealStyle(cardProgress, 22, 0.985)]}>
        <MembershipBadgeDisplay card={card} />
        <View style={styles.verificationStatus}>
          <View
            style={[
              styles.verificationDot,
              card.status === "revoked" ? styles.verificationDotRevoked : null,
            ]}
          />
          <Text style={styles.verificationStatusText}>
            {card.status === "active"
              ? "Verified active membership"
              : "This membership has been revoked"}
          </Text>
        </View>
      </Animated.View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    alignSelf: "center",
    gap: 20,
    justifyContent: "center",
    maxWidth: layout.readingMaxWidth,
    minHeight: "100%",
    padding: layout.pagePadding,
    width: "100%",
  },
  centered: {
    alignItems: "center",
    backgroundColor: colors.background,
    flex: 1,
    gap: 12,
    justifyContent: "center",
    padding: 24,
  },
  title: {
    color: colors.ink,
    fontSize: 26,
    fontWeight: "800",
    textAlign: "center",
  },
  copy: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 22,
    textAlign: "center",
  },
  brandLockup: {
    alignItems: "center",
    alignSelf: "center",
    gap: 8,
  },
  logoMark: {
    alignItems: "center",
    justifyContent: "center",
  },
  wordmark: {
    alignItems: "center",
    height: 34,
    justifyContent: "center",
    width: 96,
  },
  cardReveal: {
    alignSelf: "center",
    gap: 16,
    maxWidth: 720,
    width: "100%",
  },
  verificationDot: {
    backgroundColor: "#7f9d7b",
    borderRadius: 999,
    height: 8,
    width: 8,
  },
  verificationDotRevoked: {
    backgroundColor: colors.danger,
  },
  verificationStatus: {
    alignItems: "center",
    alignSelf: "center",
    flexDirection: "row",
    gap: 8,
  },
  verificationStatusText: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: "700",
  },
});
