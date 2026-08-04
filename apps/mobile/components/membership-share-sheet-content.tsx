import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  CheckCircleIcon,
  CopyIcon,
  DownloadSimpleIcon,
  ImageSquareIcon,
  ShareNetworkIcon,
  XIcon,
} from "phosphor-react-native";
import * as Clipboard from "expo-clipboard";

import {
  MembershipBadgeArtwork,
  type MembershipBadgeArtworkHandle,
} from "@/components/membership-badge-artwork";
import { PrimaryButton } from "@/components/primary-button";
import { getMembershipShareCaption } from "@/lib/membership";
import {
  saveMembershipImage,
  shareMembershipImage,
} from "@/lib/membership-share-image";
import { colors } from "@/lib/theme";

type MembershipShareCard = {
  credentialYear: number;
  displayId: string;
  displayNameSnapshot: string;
  issuedAt: number;
  placeNameSnapshot: string;
  sequenceNumber: number;
  verificationSlug: string;
};

export type MembershipShareSheetProps = {
  card: MembershipShareCard;
  onClose: () => void;
  visible: boolean;
};

type ShareAction = "copy" | "save" | "share" | null;

export function MembershipShareSheet({
  card,
  onClose,
  visible,
}: MembershipShareSheetProps) {
  const artworkRef = useRef<MembershipBadgeArtworkHandle>(null);
  const caption = useMemo(() => getMembershipShareCaption(card), [card]);
  const [activeAction, setActiveAction] = useState<ShareAction>(null);
  const [artworkReady, setArtworkReady] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [previewWidth, setPreviewWidth] = useState(0);

  useEffect(() => {
    if (visible) {
      setActiveAction(null);
      setArtworkReady(false);
      setNotice(undefined);
    }
  }, [visible]);

  if (!visible) {
    return null;
  }

  async function runAction(
    action: Exclude<ShareAction, null>,
    task: () => Promise<void>,
  ) {
    try {
      setActiveAction(action);
      setNotice(undefined);
      await task();
    } catch (error) {
      Alert.alert(
        action === "share"
          ? "Could not share image"
          : "Could not complete action",
        error instanceof Error ? error.message : "Try again in a moment.",
      );
    } finally {
      setActiveAction(null);
    }
  }

  function capturePng() {
    if (!artworkRef.current) {
      throw new Error("Your membership image is still loading.");
    }

    return artworkRef.current.capturePng();
  }

  function handleCopyCaption() {
    void runAction("copy", async () => {
      await Clipboard.setStringAsync(caption);
      setNotice("Caption copied");
    });
  }

  function handleSaveImage() {
    void runAction("save", async () => {
      await saveMembershipImage(await capturePng(), card.displayId);
      setNotice(
        Platform.OS === "web" ? "Download started" : "Saved to your library",
      );
    });
  }

  function handleShareImage() {
    void runAction("share", async () => {
      await Clipboard.setStringAsync(caption);
      await shareMembershipImage(await capturePng(), card.displayId);
      setNotice("Caption copied — paste it into your LinkedIn post");
    });
  }

  return (
    <Modal
      animationType="slide"
      onRequestClose={onClose}
      presentationStyle="overFullScreen"
      transparent
      visible={visible}
    >
      <View style={styles.modalRoot}>
        <Pressable
          accessibilityLabel="Close membership sharing"
          onPress={onClose}
          style={styles.backdrop}
        />
        <SafeAreaView edges={["bottom"]} style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={styles.headerCopy}>
              <Text style={styles.eyebrow}>YOUR MEMBERSHIP IMAGE</Text>
              <Text style={styles.title}>Share your badge</Text>
            </View>
            <Pressable
              accessibilityLabel="Close"
              accessibilityRole="button"
              hitSlop={12}
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeButton,
                pressed ? styles.pressed : null,
              ]}
            >
              <XIcon color={colors.ink} size={20} weight="bold" />
            </Pressable>
          </View>

          <ScrollView
            bounces={false}
            contentContainerStyle={styles.content}
            showsVerticalScrollIndicator={false}
          >
            <View
              onLayout={(event) => {
                const width = Math.round(event.nativeEvent.layout.width);

                if (width !== previewWidth) {
                  setPreviewWidth(width);
                }
              }}
              style={styles.preview}
            >
              {previewWidth > 0 ? (
                <MembershipBadgeArtwork
                  card={card}
                  onReadyChange={setArtworkReady}
                  previewWidth={previewWidth}
                  ref={artworkRef}
                />
              ) : null}
              {!artworkReady ? (
                <View style={styles.previewLoading}>
                  <ActivityIndicator color={colors.accent} />
                </View>
              ) : null}
            </View>

            <View style={styles.imageMeta}>
              <ImageSquareIcon color={colors.accent} size={15} weight="fill" />
              <Text style={styles.imageMetaText}>
                PERSONAL · HIGH-RES PNG
              </Text>
              <Text style={styles.imageId}>{card.displayId}</Text>
            </View>

            <View style={styles.captionCard}>
              <View style={styles.captionHeader}>
                <Text style={styles.captionLabel}>POST CAPTION</Text>
                <Pressable
                  accessibilityRole="button"
                  disabled={activeAction !== null}
                  onPress={handleCopyCaption}
                  style={({ pressed }) => [
                    styles.inlineAction,
                    pressed ? styles.pressed : null,
                  ]}
                >
                  {notice === "Caption copied" ? (
                    <CheckCircleIcon
                      color={colors.accent}
                      size={16}
                      weight="fill"
                    />
                  ) : (
                    <CopyIcon color={colors.accent} size={16} weight="bold" />
                  )}
                  <Text style={styles.inlineActionText}>Copy</Text>
                </Pressable>
              </View>
              <Text style={styles.caption}>{caption}</Text>
            </View>

            {notice ? (
              <View style={styles.notice}>
                <CheckCircleIcon color={colors.accent} size={17} weight="fill" />
                <Text style={styles.noticeText}>{notice}</Text>
              </View>
            ) : null}

            <View style={styles.actions}>
              <PrimaryButton
                disabled={!artworkReady || activeAction !== null}
                label={
                  activeAction === "share"
                    ? "Preparing your image..."
                    : "Copy caption & share"
                }
                leadingIcon={
                  activeAction === "share" ? (
                    <ActivityIndicator color={colors.background} size="small" />
                  ) : (
                    <ShareNetworkIcon
                      color={colors.background}
                      size={19}
                      weight="bold"
                    />
                  )
                }
                onPress={handleShareImage}
              />
              <PrimaryButton
                disabled={!artworkReady || activeAction !== null}
                label={
                  activeAction === "save"
                    ? "Saving..."
                    : Platform.OS === "web"
                      ? "Download image"
                      : "Save image"
                }
                leadingIcon={
                  <DownloadSimpleIcon
                    color={colors.ink}
                    size={19}
                    weight="bold"
                  />
                }
                onPress={handleSaveImage}
                variant="secondary"
              />
            </View>

            <Text style={styles.helper}>
              The caption is copied automatically. Choose LinkedIn, paste, and
              publish.
            </Text>
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

export default MembershipShareSheet;

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.74)",
  },
  sheet: {
    alignSelf: "center",
    backgroundColor: colors.paper,
    borderColor: colors.border,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    maxHeight: "94%",
    maxWidth: 680,
    overflow: "hidden",
    width: "100%",
  },
  handle: {
    alignSelf: "center",
    backgroundColor: colors.border,
    borderRadius: 3,
    height: 4,
    marginTop: 10,
    width: 42,
  },
  header: {
    alignItems: "center",
    flexDirection: "row",
    gap: 16,
    justifyContent: "space-between",
    paddingBottom: 14,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  headerCopy: {
    flex: 1,
    gap: 3,
  },
  eyebrow: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1.2,
  },
  title: {
    color: colors.ink,
    fontSize: 26,
    fontWeight: "900",
    letterSpacing: -0.7,
  },
  closeButton: {
    alignItems: "center",
    backgroundColor: colors.selectedSoft,
    borderColor: colors.border,
    borderRadius: 18,
    borderWidth: 1,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  content: {
    gap: 14,
    paddingBottom: 20,
    paddingHorizontal: 20,
  },
  preview: {
    aspectRatio: 900 / 650,
    backgroundColor: "#07090a",
    borderColor: "#3a3d3e",
    borderRadius: 12,
    borderWidth: 1,
    overflow: "hidden",
    width: "100%",
  },
  previewLoading: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    backgroundColor: "#07090a",
    justifyContent: "center",
  },
  imageMeta: {
    alignItems: "center",
    flexDirection: "row",
    gap: 7,
    marginTop: -5,
  },
  imageMetaText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  imageId: {
    color: colors.accent,
    fontSize: 11,
    fontWeight: "900",
    marginLeft: "auto",
  },
  captionCard: {
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderRadius: 10,
    borderWidth: 1,
    gap: 10,
    padding: 14,
  },
  captionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  captionLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 1,
  },
  inlineAction: {
    alignItems: "center",
    flexDirection: "row",
    gap: 5,
    paddingVertical: 2,
  },
  inlineActionText: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: "800",
  },
  caption: {
    color: colors.ink,
    fontSize: 14,
    lineHeight: 20,
  },
  notice: {
    alignItems: "center",
    backgroundColor: colors.accentSoft,
    borderRadius: 8,
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  noticeText: {
    color: colors.accent,
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
  },
  actions: {
    gap: 10,
  },
  helper: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.75,
  },
});
