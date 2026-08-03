import { useEffect, useMemo, useState } from "react";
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
  HourglassHighIcon,
  ShareNetworkIcon,
  WarningCircleIcon,
  XIcon,
} from "phosphor-react-native";
import {
  Canvas,
  Image as SkiaImage,
  useVideo,
} from "@shopify/react-native-skia";
import * as Clipboard from "expo-clipboard";

import { PrimaryButton } from "@/components/primary-button";
import { getMembershipShareCaption } from "@/lib/membership";
import {
  saveMembershipVideo,
  shareMembershipVideo,
} from "@/lib/membership-share-video";
import { colors } from "@/lib/theme";

type MembershipShareCard = {
  credentialYear: number;
  displayId: string;
  displayNameSnapshot: string;
  issuedAt: number;
  sequenceNumber: number;
  verificationSlug: string;
};

export type MembershipShareVideoState =
  | undefined
  | { status: "unavailable" | "not_requested" }
  | { status: "queued" | "rendering"; updatedAt: number }
  | { status: "failed"; failureMessage: string; updatedAt: number }
  | {
      status: "ready";
      renderVersion: number;
      updatedAt: number;
      url: string;
    };

type ShareAction = "copy" | "save" | "share" | null;

export function MembershipShareSheet({
  card,
  isRequestingVideo,
  onClose,
  onRequestVideo,
  videoState,
  visible,
}: {
  card: MembershipShareCard;
  isRequestingVideo: boolean;
  onClose: () => void;
  onRequestVideo: () => void;
  videoState: MembershipShareVideoState;
  visible: boolean;
}) {
  const caption = useMemo(() => getMembershipShareCaption(card), [card]);
  const [activeAction, setActiveAction] = useState<ShareAction>(null);
  const [notice, setNotice] = useState<string>();
  const readyVideo = videoState?.status === "ready" ? videoState : null;
  const videoCacheKey = readyVideo
    ? `${card.displayId}-v${readyVideo.renderVersion}`
    : "";

  useEffect(() => {
    if (visible) {
      setActiveAction(null);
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
          ? "Could not share video"
          : "Could not complete action",
        error instanceof Error ? error.message : "Try again in a moment.",
      );
    } finally {
      setActiveAction(null);
    }
  }

  function handleCopyCaption() {
    void runAction("copy", async () => {
      await Clipboard.setStringAsync(caption);
      setNotice("Caption copied");
    });
  }

  function handleSaveVideo() {
    if (!readyVideo) {
      return;
    }

    void runAction("save", async () => {
      await saveMembershipVideo(readyVideo.url, videoCacheKey);
      setNotice(
        Platform.OS === "web" ? "Download started" : "Saved to your library",
      );
    });
  }

  function handleShareVideo() {
    if (!readyVideo) {
      return;
    }

    void runAction("share", async () => {
      await Clipboard.setStringAsync(caption);
      setNotice("Caption copied — paste it into your LinkedIn post");
      await shareMembershipVideo(readyVideo.url, videoCacheKey);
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
              <Text style={styles.eyebrow}>YOUR MEMBERSHIP FILM</Text>
              <Text style={styles.title}>
                {readyVideo ? "Share the moment" : "Your personal badge"}
              </Text>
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
            {readyVideo ? (
              <>
                <MembershipShareVideoPreview videoUri={readyVideo.url} />

                <View style={styles.videoMeta}>
                  <View style={styles.liveDot} />
                  <Text style={styles.videoMetaText}>10 SEC · PERSONAL · MP4</Text>
                  <Text style={styles.videoId}>{card.displayId}</Text>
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
                        <CopyIcon
                          color={colors.accent}
                          size={16}
                          weight="bold"
                        />
                      )}
                      <Text style={styles.inlineActionText}>Copy</Text>
                    </Pressable>
                  </View>
                  <Text style={styles.caption}>{caption}</Text>
                </View>

                {notice ? (
                  <View style={styles.notice}>
                    <CheckCircleIcon
                      color={colors.accent}
                      size={17}
                      weight="fill"
                    />
                    <Text style={styles.noticeText}>{notice}</Text>
                  </View>
                ) : null}

                <View style={styles.actions}>
                  <PrimaryButton
                    disabled={activeAction !== null}
                    label={
                      activeAction === "share"
                        ? "Downloading your film..."
                        : "Copy caption & share"
                    }
                    leadingIcon={
                      activeAction === "share" ? (
                        <ActivityIndicator
                          color={colors.background}
                          size="small"
                        />
                      ) : (
                        <ShareNetworkIcon
                          color={colors.background}
                          size={19}
                          weight="bold"
                        />
                      )
                    }
                    onPress={handleShareVideo}
                  />
                  <PrimaryButton
                    disabled={activeAction !== null}
                    label={
                      activeAction === "save"
                        ? "Saving..."
                        : Platform.OS === "web"
                          ? "Download video"
                          : "Save video"
                    }
                    leadingIcon={
                      <DownloadSimpleIcon
                        color={colors.ink}
                        size={19}
                        weight="bold"
                      />
                    }
                    onPress={handleSaveVideo}
                    variant="secondary"
                  />
                </View>

                <Text style={styles.helper}>
                  The caption is copied automatically. Choose LinkedIn from the
                  share sheet, then paste and publish.
                </Text>
              </>
            ) : (
              <MembershipRenderState
                card={card}
                isRequesting={isRequestingVideo}
                onRequest={onRequestVideo}
                state={videoState}
              />
            )}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function MembershipRenderState({
  card,
  isRequesting,
  onRequest,
  state,
}: {
  card: MembershipShareCard;
  isRequesting: boolean;
  onRequest: () => void;
  state: MembershipShareVideoState;
}) {
  const failed = state?.status === "failed";
  const waiting =
    state === undefined ||
    state.status === "queued" ||
    state.status === "rendering" ||
    isRequesting;
  const title = failed
    ? "The first render missed"
    : state?.status === "rendering"
      ? "Engraving your badge"
      : state?.status === "queued" || isRequesting
        ? "Your film is in the queue"
        : "Create your personal film";
  const message = failed
    ? state.failureMessage
    : waiting
      ? "We’re rendering your name, public membership ID, and permanent member number. You can close this sheet—we’ll keep working."
      : "Your film is rendered once, stored securely, and reused every time you want to share it.";

  return (
    <View style={styles.renderState}>
      <View style={styles.renderIdentity}>
        <Text style={styles.renderName}>
          {card.displayNameSnapshot.toUpperCase()}
        </Text>
        <Text style={styles.renderNumber}>
          #{String(card.sequenceNumber).padStart(3, "0")}
        </Text>
        <Text style={styles.renderId}>{card.displayId}</Text>
      </View>

      <View style={styles.renderStatusIcon}>
        {failed ? (
          <WarningCircleIcon color={colors.danger} size={30} weight="fill" />
        ) : waiting ? (
          <ActivityIndicator color={colors.accent} size="large" />
        ) : (
          <HourglassHighIcon color={colors.accent} size={30} weight="duotone" />
        )}
      </View>

      <View style={styles.renderCopy}>
        <Text style={styles.renderTitle}>{title}</Text>
        <Text style={styles.renderMessage}>{message}</Text>
      </View>

      {!waiting ? (
        <PrimaryButton
          disabled={isRequesting || state?.status === "unavailable"}
          label={failed ? "Retry my film" : "Create my 10-second film"}
          leadingIcon={
            <ShareNetworkIcon
              color={colors.background}
              size={19}
              weight="bold"
            />
          }
          onPress={onRequest}
        />
      ) : null}
    </View>
  );
}

function MembershipShareVideoPreview({ videoUri }: { videoUri: string }) {
  const [previewWidth, setPreviewWidth] = useState(0);
  const { currentFrame } = useVideo(videoUri, {
    looping: true,
    volume: 0,
  });
  const previewHeight = previewWidth * (650 / 900);

  return (
    <View
      onLayout={(event) => {
        const width = event.nativeEvent.layout.width;

        if (width !== previewWidth) {
          setPreviewWidth(width);
        }
      }}
      style={styles.preview}
    >
      {previewWidth > 0 ? (
        <Canvas style={StyleSheet.absoluteFill}>
          <SkiaImage
            fit="cover"
            height={previewHeight}
            image={currentFrame}
            width={previewWidth}
            x={0}
            y={0}
          />
        </Canvas>
      ) : (
        <View style={styles.previewLoading}>
          <ActivityIndicator color={colors.accent} />
        </View>
      )}
    </View>
  );
}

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
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
  },
  videoMeta: {
    alignItems: "center",
    flexDirection: "row",
    gap: 7,
    marginTop: -5,
  },
  liveDot: {
    backgroundColor: colors.accent,
    borderRadius: 3,
    height: 6,
    width: 6,
  },
  videoMetaText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  videoId: {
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
  renderState: {
    gap: 18,
    paddingBottom: 8,
  },
  renderIdentity: {
    backgroundColor: "#0c0f10",
    borderColor: "#4b5052",
    borderRadius: 12,
    borderWidth: 1,
    gap: 5,
    minHeight: 188,
    padding: 22,
  },
  renderName: {
    color: "#e7ecee",
    fontSize: 30,
    fontWeight: "900",
    letterSpacing: -0.5,
  },
  renderNumber: {
    color: "#bfc7ca",
    fontSize: 22,
    fontWeight: "900",
    marginTop: "auto",
  },
  renderId: {
    color: "#7f898d",
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  renderStatusIcon: {
    alignItems: "center",
    alignSelf: "center",
    backgroundColor: colors.background,
    borderColor: colors.border,
    borderRadius: 28,
    borderWidth: 1,
    height: 56,
    justifyContent: "center",
    marginTop: -46,
    width: 56,
  },
  renderCopy: {
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 8,
  },
  renderTitle: {
    color: colors.ink,
    fontSize: 20,
    fontWeight: "900",
    textAlign: "center",
  },
  renderMessage: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  pressed: {
    opacity: 0.75,
  },
});
