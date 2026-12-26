import { ph, plural, t } from '@lingui/core/macro';
import {
  GOOSE_BOARDS,
  GOOSE_DESERT_TURNS,
  GOOSE_GOAL,
  GOOSE_TRAP_TRIES,
  type GooseBoardId,
  type GooseEffect,
  type GooseKind,
  type GooseSpecial,
} from '@veroplay/shared';

type ClassicKind = 'goose' | 'bridge' | 'ladder' | 'forward' | 'back' | 'maze' | 'skeleton' | 'inn' | 'prison' | 'well';
export type ThemedKind = Exclude<GooseKind, ClassicKind>;

/** Name and rule of a square of the themed boards. */
export function gooseKindText(kind: ThemedKind): { name: string; rule: string } {
  const again = t`Move again by the same number.`;
  const protect = t`It protects you from the next penalty.`;
  const miss = t`You miss a turn.`;
  switch (kind) {
    case 'flock':
      return { name: t`Flock`, rule: again };
    case 'wind':
      return { name: t`Tailwind`, rule: t`You fly to the square shown.` };
    case 'slipstream':
      return { name: t`Slipstream`, rule: t`You catch up with the nearest player ahead of you.` };
    case 'nest':
      return { name: t`Nest`, rule: protect };
    case 'ice':
      return {
        name: t`Ice`,
        rule: t`You're stuck until you roll an even total, ${ph({ n: GOOSE_TRAP_TRIES })} turns at most.`,
      };
    case 'fog':
      return { name: t`Fog`, rule: t`On your next turn you roll a single die.` };
    case 'storm':
      return { name: t`Storm`, rule: t`The wind blows you back to the square shown.` };
    case 'fox':
      return { name: t`Fox`, rule: miss };
    case 'compass':
      return { name: t`Broken compass`, rule: t`You lose your way and go back to the square shown.` };
    case 'parrot':
      return { name: t`Parrot`, rule: t`You roll again.` };
    case 'sails':
      return { name: t`Full sail`, rule: again };
    case 'boarding':
      return { name: t`Boarding`, rule: t`You swap places with the nearest player ahead of you.` };
    case 'cannon':
      return { name: t`Cannon`, rule: t`The opponent furthest ahead goes back 5 squares.` };
    case 'map':
      return { name: t`Map`, rule: t`You keep it until the end of the game.` };
    case 'kraken':
      return { name: t`Kraken`, rule: t`You and whoever is within 3 squares go back 4.` };
    case 'whirlpool':
      return { name: t`Whirlpool`, rule: t`It drags you back to the square shown.` };
    case 'desert':
      return {
        name: t`Desert island`,
        rule: t`You're stuck for ${ph({ n: GOOSE_DESERT_TURNS })} turns, or until someone else arrives.`,
      };
    case 'mutiny':
      return { name: t`Mutiny`, rule: t`Your next roll takes you backwards.` };
    case 'siren':
      return { name: t`Mermaid`, rule: miss };
    case 'flag':
      return { name: t`Black flag`, rule: t`You flee to the square shown.` };
    case 'rocket':
      return { name: t`Rocket`, rule: again };
    case 'booster':
      return { name: t`Booster`, rule: t`On your next turn you roll 3 dice.` };
    case 'star':
      return { name: t`Shooting star`, rule: t`On your next turn you roll twice and keep the best roll.` };
    case 'shield':
      return { name: t({ message: 'Shield', context: 'goose' }), rule: protect };
    case 'wormhole':
      return { name: t`Wormhole`, rule: t`You come out at the other end, forwards or backwards.` };
    case 'blackhole':
      return { name: t`Black hole`, rule: t`It pulls you back to the player in last place.` };
    case 'asteroids':
      return { name: t`Asteroids`, rule: t`You roll a die and go back that many squares.` };
    case 'gravity':
      return {
        name: t`Zero gravity`,
        rule: t`On your next turn you move by the difference between the dice, at least 1.`,
      };
    case 'oxygen':
      return { name: t`Oxygen`, rule: miss };
    case 'alien':
      return { name: t`Alien beam`, rule: t`You go back to where you started the move.` };
    case 'passage':
      return { name: t`Secret passage`, rule: t`You climb to the room above.` };
    case 'cat':
      return { name: t`Black cat`, rule: t`Here it brings good luck and you roll again.` };
    case 'candle':
      return { name: t`Candle`, rule: t`It protects you from the next penalty, or from the ghost.` };
    case 'potion':
      return { name: t`Potion`, rule: t`Your next roll counts double.` };
    case 'trapdoor':
      return { name: t`Trapdoor`, rule: t`You fall into the room below.` };
    case 'web':
      return {
        name: t`Cobweb`,
        rule: t`You're stuck until you roll a double, ${ph({ n: GOOSE_TRAP_TRIES })} turns at most.`,
      };
    case 'mirror':
      return { name: t`Mirror`, rule: t`You swap places with the nearest player.` };
    case 'armor':
      return { name: t`Suit of armor`, rule: miss };
  }
}

/** Name and text of the rule of a whole board. */
export function gooseSpecialText(special: GooseSpecial): { name: string; rule: string } {
  switch (special) {
    case 'formation':
      return {
        name: t`In formation`,
        rule: t`If you stop where another player is, you fly on together by 2 squares.`,
      };
    case 'map':
      return {
        name: t`The treasure map`,
        rule: t`Whoever has the map reaches the finish even with too high a roll. The others need the exact number.`,
      };
    case 'hyperspace':
      return { name: t`Hyperspace`, rule: t`With a double you roll again, once per turn.` };
    case 'ghost':
      return {
        name: t`The ghost`,
        rule: t`At the end of each round it goes down 3 rooms from the tower. Whoever it meets, or lands on it, misses a turn. Once at the bottom, it starts again.`,
      };
  }
}

/** Long name of a special square (tooltip and rules). */
export function gooseSquareLabel(square: number, board: GooseBoardId = 'classic'): string {
  const sq = GOOSE_BOARDS[board].squares[square];
  if (square === 0) return t({ message: 'Start', context: 'square' });
  if (square === GOOSE_GOAL) return t({ message: 'Finish', context: 'square' });
  if (!sq) return String(square);
  switch (sq.kind) {
    case 'goose':
      return t`Goose: double your roll`;
    case 'bridge':
      return t`Bridge: go to square ${ph({ to: sq.to })}`;
    case 'ladder':
      return sq.to > square
        ? t`Ladder: climb to square ${ph({ to: sq.to })}`
        : t`Ladder: slide down to square ${ph({ to: sq.to })}`;
    case 'forward':
      return t`Forward to square ${ph({ to: sq.to })}`;
    case 'back':
      return t`Back to square ${ph({ to: sq.to })}`;
    case 'maze':
      return t`Maze: back to square ${ph({ to: sq.to })}`;
    case 'skeleton':
      return t`Skeleton: back to square ${ph({ to: sq.to })}`;
    case 'inn':
      return t`Inn: miss 1 turn`;
    case 'prison':
      return t`Prison: miss ${ph({ n: sq.turns })} turns`;
    case 'well':
      return t`Well: stuck until another player arrives`;
  }
  const { name, rule } = gooseKindText(sq.kind);
  return 'to' in sq ? t`${name}: go to square ${ph({ to: sq.to })}` : `${name}: ${rule}`;
}

/** One step of a move, told in a few words. */
export function gooseEffectText(e: GooseEffect, board: GooseBoardId, name: (player: number) => string): string {
  switch (e.kind) {
    case 'bounce':
      return t`Too far: bounces back off the finish`;
    case 'finish':
      return t`Finish!`;
    case 'formation':
      return t`In formation: 2 squares further on, together`;
    case 'hyperspace':
      return t`Hyperspace: roll again`;
    case 'ghost':
      return t`The ghost: miss a turn`;
  }
  const label = gooseSquareLabel(e.square, board);
  if (e.freed !== undefined) return t`${ph({ square: label })}: ${ph({ name: name(e.freed) })} is free`;
  const square = label.split(':')[0];
  if (e.blocked) return t`${square}: protected, nothing happens`;
  if (e.escaped !== undefined) return e.escaped ? t`${square}: free at last` : t`${square}: still stuck`;
  if (e.steps !== undefined) {
    return plural(e.steps, { one: `${square}: back # square`, other: `${square}: back # squares` });
  }
  switch (e.kind) {
    case 'slipstream':
    case 'boarding':
      if (e.other === undefined) return t`${square}: nobody ahead`;
      return e.kind === 'boarding'
        ? t`${square}: places swapped with ${ph({ name: name(e.other) })}`
        : t`${square}: up to ${ph({ name: name(e.other) })}`;
    case 'mirror':
      return t`${square}: places swapped with ${ph({ name: name(e.other!) })}`;
    case 'cannon':
      return t`${square}: ${ph({ name: name(e.other!) })} goes back`;
  }
  return label;
}
