import { generateVAPIDKeys, sendNotification, setVapidDetails, WebPushError } from 'web-push';
import { GAME_NAMES, msg, type GameId, type PushMessage } from '@veroplay/shared';
import { dropPushSubscription, pushTargets } from './db';
import { isPreview } from './env';
import { translate } from './translate';

/*
 * Push notifications (Web Push with VAPID keys, through the browsers' own push
 * services): they reach a device even when the app is closed. Every push env
 * var starts with PUSH_:
 * - PUSH_PUBLIC_KEY, PUSH_PRIVATE_KEY: the VAPID key pair, made once with
 *   `npx web-push generate-vapid-keys` (changing it drops every subscription);
 * - PUSH_SUBJECT: contact for the push services, `mailto:` or `https:` URL.
 * Without keys, development and previews make a temporary pair at start;
 * production sends nothing and the client hides the switch.
 */

function vapidKeys(): { publicKey: string; privateKey: string } | null {
  const publicKey = process.env.PUSH_PUBLIC_KEY;
  const privateKey = process.env.PUSH_PRIVATE_KEY;
  if (publicKey && privateKey) return { publicKey, privateKey };
  if (process.env.NODE_ENV !== 'production' || isPreview) {
    console.log('Push: no PUSH_PUBLIC_KEY/PUSH_PRIVATE_KEY, using temporary keys');
    return generateVAPIDKeys();
  }
  console.warn('Push: no PUSH_PUBLIC_KEY/PUSH_PRIVATE_KEY, notifications are off');
  return null;
}

const keys = vapidKeys();
if (keys) setVapidDetails(process.env.PUSH_SUBJECT || process.env.MAIL_APP_URL || 'mailto:admin@localhost', keys.publicKey, keys.privateKey);

/** Public key the browsers subscribe with, null if notifications are off. */
export const pushPublicKey = keys?.publicKey ?? null;

/** What happened, for the notification's text. */
export type PushEvent =
  | { kind: 'friend-request'; name: string }
  | { kind: 'friend-accepted'; name: string }
  | { kind: 'invite'; name: string; gameId: GameId; code: string; marathon: boolean; team: boolean };

/** The notification for an event, in the player's language. */
export async function pushMessage(event: PushEvent, lang: Parameters<typeof translate>[0]): Promise<PushMessage> {
  const { name } = event;
  switch (event.kind) {
    case 'friend-request':
      return {
        title: await translate(lang, msg('Nuova richiesta di amicizia')),
        body: await translate(lang, msg('{name} vuole aggiungerti agli amici'), { name }),
        url: '/friends',
        tag: 'friends',
      };
    case 'friend-accepted':
      return {
        title: await translate(lang, msg('Nuovo amico')),
        body: await translate(lang, msg('{name} ha accettato la tua richiesta di amicizia'), { name }),
        url: '/friends',
        tag: 'friends',
      };
    case 'invite': {
      const game = await translate(lang, GAME_NAMES[event.gameId]);
      const body = event.marathon
        ? msg('{name} ti invita a giocare una maratona')
        : event.team
          ? msg('{name} ti invita a giocare in coppia a {game}')
          : msg('{name} ti invita a giocare a {game}');
      return {
        title: await translate(lang, msg('Invito a giocare')),
        body: await translate(lang, body, { name, game }),
        url: `/room/${event.code}`,
        tag: `invite-${event.code}`,
      };
    }
  }
}

/** Seconds a push service keeps trying to deliver: an invite is no use later. */
const TTL: Record<PushEvent['kind'], number> = { 'friend-request': 24 * 3600, 'friend-accepted': 24 * 3600, invite: 10 * 60 };

/**
 * Notifies every device of an account where notifications are on; returns
 * how many got it. Devices the push service no longer knows are dropped.
 * Never throws: a failed notification must not break what caused it.
 */
export async function notify(userId: string, event: PushEvent): Promise<number> {
  if (!keys) return 0;
  try {
    const { lang, targets } = await pushTargets(userId);
    if (targets.length === 0) return 0;
    const payload = JSON.stringify(await pushMessage(event, lang));
    const sent = await Promise.all(
      targets.map(async (t) => {
        try {
          await sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, payload, {
            TTL: TTL[event.kind],
            urgency: event.kind === 'invite' ? 'high' : 'normal',
          });
          return true;
        } catch (e) {
          // 404/410: the subscription expired or the player turned notifications off.
          if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410)) await dropPushSubscription(t.endpoint);
          else console.error('Push notification failed', e);
          return false;
        }
      }),
    );
    return sent.filter(Boolean).length;
  } catch (e) {
    console.error('Push notification failed', e);
    return 0;
  }
}
