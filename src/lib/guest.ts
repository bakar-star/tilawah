import type { User } from "@firebase/auth";

/** A guest is a Firebase anonymous account: it has a uid and a workspace, but no email or provider. */
export function isGuestUser(user: User | null | undefined): boolean {
  return Boolean(user?.isAnonymous);
}

/** Dispatched after a guest upgrades to a full account, so mounted screens can re-check. */
export const ACCOUNT_UPGRADED_EVENT = "tilawah:account-upgraded";
