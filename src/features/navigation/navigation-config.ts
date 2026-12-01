// Opt in with EXPO_PUBLIC_NAVIGATION_ENABLED for a bounded local demo; rollout still requires source/license/cost gates.
export const NAVIGATION_ENABLED = process.env.EXPO_PUBLIC_NAVIGATION_ENABLED === "true";
// Enable only after verifying the account's Maps/offline free allowance and billing controls.
export const NAVIGATION_OFFLINE_MAPS_CONFIRMED = process.env.EXPO_PUBLIC_NAVIGATION_OFFLINE_MAPS_CONFIRMED === "true";
