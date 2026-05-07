export const SOTI_MEMBERSHIP_NAME = "SOTI Membership Card 2026";
export const SOTI_ISSUER_NAME = "SOTI";

type MembershipCardLinkData = {
  credentialYear: number;
  displayId: string;
  issuedAt: number;
  verificationSlug: string;
};

function getSiteBaseUrl() {
  const configuredBaseUrl = process.env.EXPO_PUBLIC_SITE_URL?.trim();

  if (configuredBaseUrl) {
    return configuredBaseUrl.replace(/\/+$/, "");
  }

  if (typeof location !== "undefined" && location.origin) {
    return location.origin;
  }

  return "https://soti.app";
}

export function getMembershipVerificationUrl(card: MembershipCardLinkData) {
  return `${getSiteBaseUrl()}/membership/${encodeURIComponent(card.verificationSlug)}`;
}

export function getLinkedInAddToProfileUrl(card: MembershipCardLinkData) {
  const issueDate = new Date(card.issuedAt);
  const issueYear = Number.isNaN(issueDate.getTime())
    ? card.credentialYear
    : issueDate.getUTCFullYear();
  const issueMonth = Number.isNaN(issueDate.getTime())
    ? 1
    : issueDate.getUTCMonth() + 1;
  const params = new URLSearchParams({
    pfCertificationName: SOTI_MEMBERSHIP_NAME,
    pfCertificationUrl: getMembershipVerificationUrl(card),
    pfLicenseNo: card.displayId,
    pfCertStartDate: `${issueYear}${String(issueMonth).padStart(2, "0")}`,
  });

  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}

