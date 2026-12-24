import type { Account } from '@veroplay/shared';
import { useSyncExternalStore } from 'react';
import { env } from '../env';
import { useAccount } from './account';

/*
 * Invite to set up a new account and take the tour (OnboardingBanner.tsx), shown
 * on the device where it signed up until the player answers.
 */

/** Sign-up time of the account to invite, so others on this device don't get it. */
const KEY = 'veroplay:onboarding';

/** `answered`: just now, so the other suggestions wait for the next visit. */
type Onboarding = 'none' | 'invited' | 'answered';

function saved() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // storage blocked
  }
}

let invited = saved();
let answered: string | null = null;
const listeners = new Set<() => void>();

function set(next: string | null) {
  invited = next;
  try {
    if (next) localStorage.setItem(KEY, next);
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: for this visit only.
  }
  for (const l of listeners) l();
}

/** Invites an account that has just signed up. */
export function inviteOnboarding(account: Account) {
  if (env.VITE_ONBOARDING_ENABLED) set(account.createdAt);
}

/** The player went through it or said no: never again. */
export function answerOnboarding() {
  answered = invited;
  set(null);
}

export function useOnboarding(): Onboarding {
  const account = useAccount();
  const pending = useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => invited,
  );
  if (!account || !env.VITE_ONBOARDING_ENABLED) return 'none';
  if (account.createdAt === pending) return 'invited';
  return account.createdAt === answered ? 'answered' : 'none';
}
