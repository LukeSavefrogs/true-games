import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import { RPS_BEATS, RPS_REVEAL_MS, type RpsSign } from '@veroplay/shared';
import { useEffect, useRef, useState } from 'react';
import { playSound } from '../../audio';
import { tr } from '../../i18n';

export const SIGN_NAMES: Record<RpsSign, MessageDescriptor> = {
  rock: msg`Sasso`,
  paper: msg`Carta`,
  scissors: msg`Forbice`,
  lizard: msg`Lucertola`,
  spock: msg`Spock`,
};

export const SIGN_EMOJI: Record<RpsSign, string> = {
  rock: '✊',
  paper: '✋',
  scissors: '✌️',
  lizard: '🦎',
  spock: '🖖',
};

export const signName = (s: RpsSign) => tr(SIGN_NAMES[s]);

/** "Sasso rompe Forbice". */
export function beatLine(winner: RpsSign, loser: RpsSign): string {
  const verb = tr(RPS_BEATS[winner][loser] ?? '');
  return t`${ph({ winner: signName(winner) })} ${ph({ verb })} ${ph({ loser: signName(loser) })}`;
}

export function SignIcon({ sign, className = '' }: { sign: RpsSign; className?: string }) {
  return (
    <span className={`rps-emoji ${className}`} role="img" aria-label={signName(sign)}>
      {SIGN_EMOJI[sign]}
    </span>
  );
}

/** Who beats whom: one line per sign, with the two signs it beats. */
export function BeatsChart({ signs }: { signs: readonly RpsSign[] }) {
  return (
    <ul className="rps-beats">
      {signs.map((s) => {
        const beaten = signs.filter((x) => RPS_BEATS[s][x]);
        return (
          <li key={s}>
            <SignIcon sign={s} />
            <span>
              <b>{signName(s)}</b>{' '}
              {beaten.map((x, i) => (
                <span key={x}>
                  {i > 0 && ` ${t`e`} `}
                  {tr(RPS_BEATS[s][x]!)} {signName(x)} <SignIcon sign={x} className="small" />
                </span>
              ))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Words of the countdown before the reveal, one at a time. */
export const CHANT: MessageDescriptor[] = [msg`Sasso…`, msg`Carta…`, msg`Forbice!`];
const CHANT_MS = 450;

/**
 * Animation of a new round: `chant` is the word being said (0–2), null once
 * the signs are shown; `busy` stays true for the whole reveal
 * (RPS_REVEAL_MS), so the next choice waits for it. Rounds already played
 * when the screen opens are not animated.
 */
export function useReveal(rounds: number) {
  const seen = useRef(rounds);
  const [chant, setChant] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (rounds <= seen.current) {
      seen.current = rounds;
      return;
    }
    const before = seen.current;
    seen.current = rounds;
    setBusy(true);
    setChant(0);
    // A knock on every word of the chant, then the swish of the hands shown.
    playSound('knock');
    const timers = [
      setTimeout(() => {
        setChant(1);
        playSound('knock');
      }, CHANT_MS),
      setTimeout(() => {
        setChant(2);
        playSound('knock');
      }, 2 * CHANT_MS),
      setTimeout(() => {
        setChant(null);
        playSound('swish');
      }, 3 * CHANT_MS),
      setTimeout(() => setBusy(false), RPS_REVEAL_MS),
    ];
    return () => {
      timers.forEach(clearTimeout);
      // Run again (e.g. by StrictMode) it animates again.
      seen.current = before;
      setChant(null);
      setBusy(false);
    };
  }, [rounds]);
  // Busy from the very first render of a new round, before the effect starts the
  // reveal: the end screen would flash, and count the game twice.
  return { chant, busy: busy || rounds > seen.current };
}
