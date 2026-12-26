import type { GooseKind, GooseSpecial } from '@veroplay/shared';
import type { ComponentType } from 'react';
import * as migration from './MigrationArt';
import * as pirates from './PiratesArt';
import * as space from './SpaceArt';
import * as castle from './CastleArt';
import type { DrawingProps } from './drawing';
import type { ThemedBoardId } from './layouts';

/** The drawing of each square of the themed boards, and of their special rules. */
export const DRAWINGS: Partial<Record<GooseKind | GooseSpecial, ComponentType<DrawingProps>>> = {
  flock: migration.Flock,
  wind: migration.Wind,
  slipstream: migration.Slipstream,
  nest: migration.Nest,
  ice: migration.Ice,
  fog: migration.Fog,
  storm: migration.Storm,
  fox: migration.Fox,
  compass: migration.Compass,
  formation: migration.Formation,
  parrot: pirates.Parrot,
  sails: pirates.Sails,
  boarding: pirates.Boarding,
  cannon: pirates.Cannon,
  map: pirates.TreasureMap,
  kraken: pirates.Kraken,
  whirlpool: pirates.Whirlpool,
  desert: pirates.Desert,
  mutiny: pirates.Mutiny,
  siren: pirates.Siren,
  flag: pirates.Flag,
  rocket: space.Rocket,
  booster: space.Booster,
  star: space.Star,
  shield: space.Shield,
  wormhole: space.Wormhole,
  blackhole: space.Blackhole,
  asteroids: space.Asteroids,
  gravity: space.Gravity,
  oxygen: space.Oxygen,
  alien: space.Alien,
  hyperspace: space.Hyperspace,
  passage: castle.Passage,
  cat: castle.Cat,
  candle: castle.Candle,
  potion: castle.Potion,
  trapdoor: castle.Trapdoor,
  web: castle.Web,
  mirror: castle.Mirror,
  armor: castle.Armor,
  ghost: castle.Ghost,
};

/** What is around the path of each board, and at its end. */
export const SCENES: Record<ThemedBoardId, { Scene: ComponentType; Goal: ComponentType }> = {
  migration: { Scene: migration.MigrationScene, Goal: migration.MigrationGoal },
  pirates: { Scene: pirates.PiratesScene, Goal: pirates.PiratesGoal },
  space: { Scene: space.SpaceScene, Goal: space.SpaceGoal },
  castle: { Scene: castle.CastleScene, Goal: castle.CastleGoal },
};
