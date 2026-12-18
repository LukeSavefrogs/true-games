/**
 * Until this time (#134, the last deploy made by a push to main) every game
 * went live right after its merge; later ones only with a release.
 */
export const PUSH_DEPLOYS_UNTIL = '2026-12-14T22:18:14+01:00';

/**
 * The games this server runs for the first time, with when they went live,
 * to save in `game_releases`. On the first run (nothing saved yet) the games
 * merged while every push was deployed keep `addedAt`; any other game went
 * live `now`.
 */
export function newReleases(saved: readonly string[], addedAt: Readonly<Record<string, string>>, now: string) {
  const first = saved.length === 0;
  const pushed = (g: string) => Date.parse(addedAt[g]) <= Date.parse(PUSH_DEPLOYS_UNTIL);
  return Object.keys(addedAt)
    .filter((g) => !saved.includes(g))
    .map((gameId) => ({ gameId, liveAt: first && pushed(gameId) ? addedAt[gameId] : now }));
}

/**
 * Release that came out before new games were announced (v0.8.2): games
 * added later are still announced on the first run.
 */
export const ANNOUNCED_UNTIL = '2026-12-18T11:03:15+01:00';

/**
 * The games to record as announced (every game not saved yet) and the ones to
 * announce among them, oldest first. On the first run (nothing saved yet) the
 * games already released before ANNOUNCED_UNTIL are recorded only.
 */
export function newGames(saved: readonly string[], addedAt: Readonly<Record<string, string>>) {
  const first = saved.length === 0;
  const record = Object.keys(addedAt)
    .filter((g) => !saved.includes(g))
    .sort((a, b) => Date.parse(addedAt[a]) - Date.parse(addedAt[b]));
  const announce = first ? record.filter((g) => Date.parse(addedAt[g]) > Date.parse(ANNOUNCED_UNTIL)) : record;
  return { record, announce };
}
