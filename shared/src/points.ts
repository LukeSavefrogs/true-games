export type Outcome = 'win' | 'draw' | 'loss';

export const POINTS: Record<Outcome, number> = { win: 3, draw: 1, loss: 0 };
