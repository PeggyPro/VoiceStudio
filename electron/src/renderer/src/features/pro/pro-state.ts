/**
 * Local Pro entitlement for this build.
 *
 * The open-source tree ships no licence client, so Pro is a build-time
 * constant: activated unless a build opts back into the purchase flow with
 * VITE_PRO_ACTIVE=0.
 */
export const PRO_ACTIVE = import.meta.env.VITE_PRO_ACTIVE !== '0';
