import { useEffect, useState } from 'react';
import { randomInt } from '@veroplay/shared';

/** Duration of the roll animation, the same in every dice game. */
export const DICE_ROLL_MS = 650;

const randomFaces = (count: number) => Array.from({ length: count }, () => 1 + randomInt(6));

/** true while the dice tumble after a new roll (`rolls` grows). */
export function useRolling(rolls: number) {
  const [settled, setSettled] = useState(rolls);
  useEffect(() => {
    if (settled === rolls) return;
    const id = setTimeout(() => setSettled(rolls), rolls > settled ? DICE_ROLL_MS : 0);
    return () => clearTimeout(id);
  }, [rolls, settled]);
  return rolls > settled;
}

/** Random faces changing quickly, shown while the dice roll. */
export function useTumble(rolling: boolean, count: number) {
  const [faces, setFaces] = useState(() => randomFaces(count));
  useEffect(() => {
    if (!rolling) return;
    setFaces(randomFaces(count));
    const id = setInterval(() => setFaces(randomFaces(count)), 80);
    return () => clearInterval(id);
  }, [rolling, count]);
  return faces;
}
