import { useLocation } from "react-router";

/**
 * Where an editor should go back to when it was opened from the admin console (passed as `state.from`),
 * or null to use its own default. Only admin pages are accepted, so state can't send anyone elsewhere.
 */
export function useReturnTo(): string | null {
  const from = (useLocation().state as { from?: unknown } | null)?.from;
  return typeof from === "string" && from.startsWith("/admin") ? from : null;
}
