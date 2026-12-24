/*
 * Shapes of what players send: HTTP bodies of the account routes and
 * socket payloads. Error texts are shown to players (Italian, via msg()).
 */
import {
  currentGameId,
  currentId,
  isCatalogGameId,
  isGameId,
  LANGS,
  msg,
  PUSH_KINDS,
  RENAMED_AVATARS,
  RENAMED_FRAMES,
  RENAMED_TITLES,
  SOLO_BATCH,
  SOLO_RESULT_GAMES,
  VISIBILITIES,
  type GameId,
  type SoloGameId,
} from '@veroplay/shared';
import { z } from 'zod';
import { pushEndpoint } from './push';

type Parsed<T> = { ok: true; data: T } | { ok: false; error: string };

const asObject = (input: unknown) =>
  input !== null && typeof input === 'object' && !Array.isArray(input) ? input : {};

/**
 * Checks `input` against `schema`. Anything that isn't an object counts
 * as an empty one, as a missing body or payload. The error is the first
 * problem's message, or `fallback` where the schema sets none.
 */
export function parse<S extends z.ZodType>(schema: S, input: unknown, fallback = ''): Parsed<z.output<S>> {
  const r = schema.safeParse(asObject(input), { error: () => fallback });
  return r.success ? { ok: true, data: r.data } : { ok: false, error: r.error.issues[0].message };
}

/** The payload if it fits `schema`, else null. */
export function payload<S extends z.ZodType>(schema: S, input: unknown): z.output<S> | null {
  const r = schema.safeParse(asObject(input));
  return r.success ? r.data : null;
}

/** Reads a payload with a schema that accepts anything (each field falls back to a default). */
export const lenient = <S extends z.ZodType>(schema: S, input: unknown): z.output<S> => schema.parse(asObject(input));

/** A flag sent as anything but `true` counts as false. */
const flag = z.boolean().catch(false);

// --- Accounts ---

const USERNAME = /^[a-zA-Z0-9_]{3,20}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** Emailed tokens: 32 random bytes in base64url. */
const EMAILED_TOKEN = /^[A-Za-z0-9_-]{43}$/;

const USERNAME_ERROR = msg('Il nome utente deve avere 3-20 caratteri tra lettere, numeri e _');
const SHORT_PASSWORD = msg('La password deve avere almeno 8 caratteri');
const BAD_EMAIL = msg('Email non valida');

const username = z.string({ error: USERNAME_ERROR }).trim().regex(USERNAME, { error: USERNAME_ERROR });
const newPassword = z
  .string({ error: SHORT_PASSWORD })
  .min(8, { error: SHORT_PASSWORD })
  .max(200, { error: msg('Password troppo lunga') });
const emailedToken = z.string().regex(EMAILED_TOKEN);
/** Username or email. */
const login = z.string().trim().min(1).max(254);

export const registerBody = z.object({
  username,
  email: z
    .string({ error: BAD_EMAIL })
    .trim()
    .toLowerCase()
    .max(254, { error: BAD_EMAIL })
    .regex(EMAIL, { error: BAD_EMAIL }),
  password: newPassword,
  // An unknown language is left unset, not refused.
  lang: z.enum(LANGS).nullable().catch(null),
});

export const loginBody = z.object({ login, password: z.string().min(1).max(200) });
export const forgotBody = z.object({ login });
export const tokenBody = z.object({ token: emailedToken });
export const passwordBody = z.object({ password: newPassword });
export const usernameBody = z.object({ username });
export const langBody = z.object({ lang: z.enum(LANGS) });
export const visibilityBody = z.object({ visibility: z.enum(VISIBILITIES) });

/** An item id to equip, also with its old name, or null for none. */
const equippedItem = (renamed: Readonly<Record<string, string>>) =>
  z
    .string()
    .max(64)
    .transform((id) => currentId(renamed, id))
    .nullable();
export const equippedAvatar = equippedItem(RENAMED_AVATARS);
export const equippedTitle = equippedItem(RENAMED_TITLES);
export const equippedFrame = equippedItem(RENAMED_FRAMES);

// --- Socket payloads ---

/** A game id, also with its old name (tabs opened before a rename). */
const gameId = z.preprocess(
  currentGameId,
  z.custom<GameId | SoloGameId>((v) => isCatalogGameId(v)),
);
/** Another player's id. */
const userId = z.string().min(1).max(64);
/** An https address of a known push service. */
const endpoint = z.string().refine((v) => pushEndpoint(v) !== null);
const pushKey = z.string().min(1).max(200);

export const leaderboardPayload = z.object({
  // Anything but a game id means the overall ranking.
  gameId: z.string().transform(currentGameId).nullable().catch(null),
  friends: flag,
});
export const recordsPayload = z.object({
  gameId: z.enum(SOLO_RESULT_GAMES),
  level: z.string().nullable().default(null),
  friends: flag,
});
export const soloPayload = z.object({
  results: z.array(z.unknown()).min(1).max(SOLO_BATCH),
  name: z.unknown(),
});
export const localPayload = z.object({ results: z.array(z.unknown()).min(1).max(SOLO_BATCH) });
/** One of the games of `localPayload`. */
export const localGame = z.object({
  id: z.string().regex(/^[\w-]{8,64}$/),
  gameId: z.preprocess(
    currentGameId,
    z.custom<GameId>((v) => isGameId(v)),
  ),
  mode: z.enum(['cpu', 'local']),
});
export const favoritePayload = z.object({ gameId, favorite: z.boolean() });
export const profilePayload = z.object({ username });
export const userPayload = z.object({ userId });
export const searchPayload = z.object({
  query: z
    .string()
    .catch('')
    .transform((q) => q.slice(0, 20)),
});
export const respondPayload = z.object({ userId, accept: flag });
export const invitePayload = z.object({ userId, team: flag });
export const endpointPayload = z.object({ endpoint });
export const pushKindPayload = z.object({ kind: z.enum(PUSH_KINDS), on: z.boolean() });
export const subscribePayload = z.object({
  subscription: z.object({ endpoint, keys: z.object({ p256dh: pushKey, auth: pushKey }) }),
});
export const presencePayload = z.object({ playing: flag });
