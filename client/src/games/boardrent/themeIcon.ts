import { createLucideIcon, type IconNode } from 'lucide-react';
import type { ComponentType } from 'react';

/** What an icon of the game takes: any of Lucide's fits. */
export type GameIcon = ComponentType<{ className?: string; size?: number | string; 'aria-hidden'?: boolean }>;

/** An icon for what Lucide doesn't have, drawn in the same way. */
export const icon = (name: string, ...node: IconNode) =>
  createLucideIcon(
    name,
    node.map(([tag, attrs], i) => [tag, { ...attrs, key: String(i) }]),
  );
export const path = (d: string): IconNode[number] => ['path', { d }];
