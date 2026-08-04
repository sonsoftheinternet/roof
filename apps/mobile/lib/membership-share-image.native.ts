import { File, Paths } from "expo-file-system";
import * as MediaLibrary from "expo-media-library";
import * as Sharing from "expo-sharing";

export async function shareMembershipImage(
  pngBytes: Uint8Array,
  cacheKey: string,
) {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error("Sharing is not available on this device.");
  }

  const imageUri = writeMembershipImage(pngBytes, cacheKey);

  await Sharing.shareAsync(imageUri, {
    dialogTitle: "Share your SOTI membership",
    mimeType: "image/png",
    UTI: "public.png",
  });
}

export async function saveMembershipImage(
  pngBytes: Uint8Array,
  cacheKey: string,
) {
  const permission = await MediaLibrary.requestPermissionsAsync(true, [
    "photo",
  ]);

  if (!permission.granted) {
    throw new Error(
      permission.canAskAgain
        ? "Allow photo access to save your membership image."
        : "Enable photo-library access in Settings to save the image.",
    );
  }

  await MediaLibrary.saveToLibraryAsync(
    writeMembershipImage(pngBytes, cacheKey),
  );
}

function writeMembershipImage(pngBytes: Uint8Array, cacheKey: string) {
  const safeCacheKey = cacheKey.replace(/[^a-zA-Z0-9-]/g, "-");
  const image = new File(
    Paths.cache,
    `soti-membership-${safeCacheKey}.png`,
  );

  image.write(pngBytes);
  return image.uri;
}
