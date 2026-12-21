import { generateVAPIDKeys, sendNotification, setVapidDetails, WebPushError } from 'web-push';
import { DEFAULT_LANG, GAME_NAMES, msg, type GameId, type PushMessage, type SoloGameId } from '@veroplay/shared';
import {
  ANNOUNCE_STALE_MS,
  claimNewGames,
  dropPushSubscription,
  markAnnounced,
  pushAudience,
  pushTargets,
  renewClaim,
} from './db';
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

/** Contact for the push services: PUSH_SUBJECT, else the site if it's https (web-push accepts only https: and mailto:). */
function subject() {
  if (process.env.PUSH_SUBJECT) return process.env.PUSH_SUBJECT;
  const site = process.env.MAIL_APP_URL;
  return site?.startsWith('https://') ? site : 'mailto:admin@localhost';
}

/** Sets up the keys; a wrong setting turns notifications off instead of stopping the server. */
function setup() {
  const keys = vapidKeys();
  if (!keys) return null;
  try {
    setVapidDetails(subject(), keys.publicKey, keys.privateKey);
    return keys;
  } catch (e) {
    console.error('Push: wrong settings, notifications are off', e);
    return null;
  }
}

const keys = setup();

/** Public key the browsers subscribe with, null if notifications are off. */
export const pushPublicKey = keys?.publicKey ?? null;

/**
 * Push services of the browsers (Chrome, Firefox, Safari, Edge): the server
 * sends only there, so a subscription can't make it call any other address.
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/,
  /(^|\.)push\.services\.mozilla\.com$/,
  /(^|\.)push\.apple\.com$/,
  /(^|\.)notify\.windows\.com$/,
];

/** The endpoint if it's an https address of a known push service, else null. */
export function pushEndpoint(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 1000) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.port && PUSH_HOSTS.some((h) => h.test(url.hostname)) ? value : null;
  } catch {
    return null;
  }
}

/** What happened, for the notification's text. */
export type PushEvent =
  | { kind: 'friend-request'; name: string }
  | { kind: 'friend-accepted'; name: string }
  | {
      kind: 'invite';
      name: string;
      gameId: GameId;
      code: string;
      marathon: boolean;
      tournament?: boolean;
      team: boolean;
    }
  | { kind: 'new-game'; games: readonly (GameId | SoloGameId)[] };

/** The notification for an event, in the player's language. */
export async function pushMessage(event: PushEvent, lang: Parameters<typeof translate>[0]): Promise<PushMessage> {
  switch (event.kind) {
    case 'friend-request': {
      const { name } = event;
      return {
        title: await translate(lang, msg('Nuova richiesta di amicizia')),
        body: await translate(lang, msg('{name} vuole aggiungerti agli amici'), { name }),
        url: '/friends',
        tag: `friend-request-${name}`,
      };
    }
    case 'friend-accepted': {
      const { name } = event;
      return {
        title: await translate(lang, msg('Nuovo amico')),
        body: await translate(lang, msg('{name} ha accettato la tua richiesta di amicizia'), { name }),
        url: '/friends',
        tag: `friend-accepted-${name}`,
      };
    }
    case 'invite': {
      const { name } = event;
      const game = await translate(lang, GAME_NAMES[event.gameId]);
      const body = event.marathon
        ? msg('{name} ti invita a giocare una maratona')
        : event.tournament
          ? msg('{name} ti invita a un torneo di {game}')
          : event.team
            ? msg('{name} ti invita a giocare in coppia a {game}')
            : msg('{name} ti invita a giocare a {game}');
      return {
        title: await translate(lang, msg('Invito a giocare')),
        body: await translate(lang, body, { name, game }),
        url: `/room/${event.code}`,
        tag: `invite-${event.code}`,
        // Invited again: the player may have missed the first one.
        renotify: true,
      };
    }
    case 'new-game': {
      // Quoted, so names like "Gioco del 15" read as names in the sentence.
      const names = await Promise.all(event.games.map(async (g) => `“${await translate(lang, GAME_NAMES[g])}”`));
      const games = new Intl.ListFormat(lang ?? DEFAULT_LANG, { type: 'conjunction' }).format(names);
      const one = names.length === 1;
      return {
        title: await translate(lang, one ? msg('Nuovo gioco su TRUESAVE') : msg('Nuovi giochi su TRUESAVE')),
        body: await translate(lang, msg('Ora puoi giocare a {games}'), { games }),
        url: one ? `/game/${event.games[0]}` : '/games',
        tag: 'new-game',
      };
    }
  }
}

/** Seconds a push service keeps trying to deliver: an invite is no use later. */
const TTL: Record<PushEvent['kind'], number> = {
  'friend-request': 24 * 3600,
  'friend-accepted': 24 * 3600,
  invite: 10 * 60,
  'new-game': 3 * 24 * 3600,
};

/**
 * Notifies every device of an account where notifications are on; returns
 * how many got it. Devices the push service no longer knows are dropped.
 * Never throws: a failed notification must not break what caused it.
 */
export async function notify(userId: string, event: PushEvent): Promise<number> {
  if (!keys) return 0;
  try {
    const { lang, targets } = await pushTargets(userId, event.kind);
    if (targets.length === 0) return 0;
    const payload = JSON.stringify(await pushMessage(event, lang));
    const sent = await Promise.all(
      targets.map(async (t) => {
        // Saved before only push services were accepted.
        if (!pushEndpoint(t.endpoint)) {
          await dropPushSubscription(t.endpoint);
          return false;
        }
        try {
          await sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, payload, {
            TTL: TTL[event.kind],
            // A push service that doesn't answer must not hold the server's connections.
            timeout: 10_000,
            urgency: event.kind === 'invite' ? 'high' : 'normal',
          });
          return true;
        } catch (e) {
          // 404/410: the subscription expired or the player turned notifications off.
          if (e instanceof WebPushError && (e.statusCode === 404 || e.statusCode === 410))
            await dropPushSubscription(t.endpoint);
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

/** Accounts notified at the same time when announcing new games. */
const ANNOUNCE_BATCH = 10;

/**
 * Tells every account with notifications on about the games new in this
 * release (run at start), or about those a stopped server didn't finish
 * sending; returns how many devices got it. Never throws.
 */
export async function announceNewGames(): Promise<number> {
  try {
    const { games, retryIn } = await claimNewGames();
    // Another server is sending some games: if it stops halfway, send them here.
    if (retryIn !== null) setTimeout(() => void announceNewGames(), retryIn + 1000).unref();
    if (games.length === 0) return 0;
    let sent = 0;
    if (keys) {
      const accounts = await pushAudience('new-game');
      for (let i = 0; i < accounts.length; i += ANNOUNCE_BATCH) {
        const batch = accounts.slice(i, i + ANNOUNCE_BATCH);
        const counts = await Promise.all(batch.map((id) => notify(id, { kind: 'new-game', games })));
        sent += counts.reduce((a, b) => a + b, 0);
        await renewClaim(games);
      }
      console.log(`Push: new games announced (${games.join(', ')}) to ${sent} devices`);
    }
    // Marked even without keys: turning notifications on later must not announce old games.
    await markAnnounced(games);
    return sent;
  } catch (e) {
    // Claimed but not sent (e.g. the database dropped the connection): try again once the claim is stale.
    console.error('Push: new games not announced, trying again later', e);
    setTimeout(() => void announceNewGames(), ANNOUNCE_STALE_MS + 1000).unref();
    return 0;
  }
}
