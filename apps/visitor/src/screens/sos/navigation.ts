import { router } from 'expo-router';

/** Leaves the SOS flow and returns to Home, dropping the form screens from history. */
export function backToHome(): void {
  if (router.canDismiss()) router.dismissAll();
  router.replace('/(tabs)/inicio');
}

/** Requests whose "received" confirmation (V10) was already shown in this session. */
export const shownConfirmations = new Set<string>();

/** Requests for which the communication error screen (V09) was already shown. */
export const shownErrors = new Set<string>();
