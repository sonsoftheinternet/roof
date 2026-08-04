export const SOTI_MEMBERSHIP_NAME = "SOTI Membership Card 2026";
export const SOTI_ISSUER_NAME = "SOTI";
export const SOTI_LINKEDIN_ORGANIZATION_ID = "109682917";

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
  const params = new URLSearchParams();

  params.set("startTask", "CERTIFICATION_NAME");
  params.set("name", SOTI_MEMBERSHIP_NAME);
  params.set("organizationId", SOTI_LINKEDIN_ORGANIZATION_ID);
  params.set("issueYear", String(issueYear));
  params.set("issueMonth", String(issueMonth));
  params.set("certId", card.displayId);
  params.set("certUrl", getMembershipVerificationUrl(card));

  return `https://www.linkedin.com/profile/add?${params.toString()}`;
}

export function getMembershipShareCaption(card: MembershipCardLinkData) {
  return [
    "I’m now a verified member of SOTI — a global community for construction innovators.",
    `View my membership: ${getMembershipVerificationUrl(card)}`,
    "#SOTI #ConstructionInnovation",
  ].join("\n\n");
}
