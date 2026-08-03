import { File, Paths } from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import * as Sharing from "expo-sharing";

const preparedVideos = new Map<string, Promise<string>>();

export function getMembershipShareVideoUri(
  remoteUrl: string,
  cacheKey: string,
) {
  const safeCacheKey = cacheKey.replace(/[^a-zA-Z0-9-]/g, "-");
  const key = `${safeCacheKey}:${remoteUrl}`;
  const prepared = preparedVideos.get(key);

  if (prepared) {
    return prepared;
  }

  const preparation = prepareMembershipShareVideo(remoteUrl, safeCacheKey).catch(
    (error) => {
      preparedVideos.delete(key);
      throw error;
    },
  );
  preparedVideos.set(key, preparation);
  return preparation;
}

export async function shareMembershipVideo(
  remoteUrl: string,
  cacheKey: string,
) {
  const canShare = await Sharing.isAvailableAsync();

  if (!canShare) {
    throw new Error("Sharing is not available on this device.");
  }

  const videoUri = await getMembershipShareVideoUri(remoteUrl, cacheKey);

  await Sharing.shareAsync(videoUri, {
    dialogTitle: "Share your SOTI membership",
    mimeType: "video/mp4",
    UTI: "public.mpeg-4",
  });
}

export async function saveMembershipVideo(
  remoteUrl: string,
  cacheKey: string,
) {
  const permission = await MediaLibrary.requestPermissionsAsync(true, ["video"]);

  if (!permission.granted) {
    throw new Error(
      permission.canAskAgain
        ? "Allow video access to save your membership clip."
        : "Enable photo-library access in Settings to save the video.",
    );
  }

  const videoUri = await getMembershipShareVideoUri(remoteUrl, cacheKey);
  await MediaLibrary.saveToLibraryAsync(videoUri);
}

async function prepareMembershipShareVideo(
  remoteUrl: string,
  safeCacheKey: string,
) {
  const destination = new File(
    Paths.cache,
    `soti-membership-${safeCacheKey}.mp4`,
  );

  if (destination.exists && (destination.size ?? 0) > 0) {
    return destination.uri;
  }

  const downloaded = await File.downloadFileAsync(remoteUrl, destination, {
    idempotent: true,
  });

  if (!downloaded.exists || (downloaded.size ?? 0) === 0) {
    throw new Error("The personalized membership video could not be downloaded.");
  }

  return downloaded.uri;
}
