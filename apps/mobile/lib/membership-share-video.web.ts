type FileSharingNavigator = Navigator & {
  canShare?: (data: ShareData) => boolean;
};

export async function getMembershipShareVideoUri(
  remoteUrl: string,
  _cacheKey: string,
) {
  return remoteUrl;
}

export async function shareMembershipVideo(
  remoteUrl: string,
  cacheKey: string,
) {
  const response = await fetch(remoteUrl);

  if (!response.ok) {
    throw new Error("The personalized membership video could not be downloaded.");
  }

  const blob = await response.blob();
  const fileName = `soti-membership-${safeCacheKey(cacheKey)}.mp4`;
  const file = new File([blob], fileName, {
    type: "video/mp4",
  });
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

export async function saveMembershipVideo(
  remoteUrl: string,
  cacheKey: string,
) {
  const response = await fetch(remoteUrl);

  if (!response.ok) {
    throw new Error("The personalized membership video could not be downloaded.");
  }

  downloadBlob(
    await response.blob(),
    `soti-membership-${safeCacheKey(cacheKey)}.mp4`,
  );
}

function downloadBlob(blob: Blob, fileName: string) {
  const videoUri = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.download = fileName;
  link.href = videoUri;
  link.rel = "noopener";
  link.click();
  setTimeout(() => URL.revokeObjectURL(videoUri), 0);
}

function safeCacheKey(cacheKey: string) {
  return cacheKey.replace(/[^a-zA-Z0-9-]/g, "-");
}
