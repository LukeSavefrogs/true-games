import { request } from './socket';

/** Path of an account's public page. */
export const profilePath = (username: string) => `/user/${encodeURIComponent(username)}`;

/** An account's public page: `profile` is null if nobody has that username, or if it is `hidden`. */
export const loadProfile = (username: string) => request((s) => s.emitWithAck('profile:get', { username }));
