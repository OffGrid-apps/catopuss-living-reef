/**
 * Monetization is intentionally disabled in this release.
 * Never add secret keys, payment fulfillment, or live ad tags to this client-only module.
 */
export const MONETIZATION = Object.freeze({
  enabled: false,
  purchases: false,
  rewardedAds: false,
  reason: "Publisher identity, hosted policies, consent design, server-side entitlement verification, and live provider accounts are not configured."
});

export async function requestPurchase() {
  return { available: false, reason: MONETIZATION.reason };
}

export async function requestRewardedAd() {
  return { available: false, rewarded: false, reason: MONETIZATION.reason };
}
