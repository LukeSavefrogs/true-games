/**
 * The games this server runs for the first time, with when they went live,
 * to save in `game_releases`. On the first run (nothing saved yet) the games
 * already here were deployed by the old deploy on every push, right after
 * their merge: they keep `addedAt`. Later ones went live `now`.
 */
export function newReleases(saved: readonly string[], addedAt: Readonly<Record<string, string>>, now: string) {
  const first = saved.length === 0;
  return Object.keys(addedAt)
    .filter((g) => !saved.includes(g))
    .map((gameId) => ({ gameId, liveAt: first ? addedAt[gameId] : now }));
}
