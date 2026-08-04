type FileSharingNavigator = Navigator & {
  canShare?: (data: ShareData) => boolean;
};

export async function shareMembershipImage(
  pngBytes: Uint8Array,
  cacheKey: string,
) {
  const blob = pngBlob(pngBytes);
  const fileName = membershipImageFileName(cacheKey);
  const file = new File([blob], fileName, { type: "image/png" });
  const shareData = {
    files: [file],
    title: "My SOTI membership",
  };
  const sharingNavigator = navigator as FileSharingNavigator;

  if (sharingNavigator.share && sharingNavigator.canShare?.(shareData)) {
    await sharingNavigator.share(shareData);
    return;
  }

  downloadBlob(blob, fileName);
}

export async function saveMembershipImage(
  pngBytes: Uint8Array,
  cacheKey: string,
) {
  downloadBlob(pngBlob(pngBytes), membershipImageFileName(cacheKey));
}

function pngBlob(bytes: Uint8Array) {
  const buffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;

  return new Blob([buffer], { type: "image/png" });
}

function membershipImageFileName(cacheKey: string) {
  return `soti-membership-${cacheKey.replace(/[^a-zA-Z0-9-]/g, "-")}.png`;
}

function downloadBlob(blob: Blob, fileName: string) {
  const imageUri = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.download = fileName;
  link.href = imageUri;
  link.rel = "noopener";
  link.click();
  setTimeout(() => URL.revokeObjectURL(imageUri), 0);
}
