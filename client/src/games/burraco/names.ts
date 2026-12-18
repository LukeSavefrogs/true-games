import { t, ph } from '@lingui/core/macro';
import { burracoTeamOf, type BurracoView, type PlayerId } from '@veroplay/shared';

/** Name of a computer player: "Compagno" next to you in 2 against 2, otherwise numbered. */
export function cpuName(v: Pick<BurracoView, 'seats' | 'sides' | 'cpu' | 'me'>, id: PlayerId): string {
  const seat = v.seats.indexOf(id);
  const bots = v.seats.filter((_, i) => v.cpu[i]);
  if (v.seats.length === 4 && v.me >= 0 && burracoTeamOf(v, seat) === burracoTeamOf(v, v.me))
    return t`Compagno (computer)`;
  return bots.length === 1 ? t`Computer` : t`Computer ${ph({ n: bots.indexOf(id) + 1 })}`;
}
