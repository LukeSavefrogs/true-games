import { pointerDistance, type CollisionDetector } from '@dnd-kit/collision';
import { PointerActivationConstraints } from '@dnd-kit/dom';
import { DragOverlay, PointerSensor, useDraggable, useDroppable } from '@dnd-kit/react';
import { tileKey, type DominoEnd, type DominoTile } from '@veroplay/shared';
import type { ReactNode, RefObject } from 'react';
import { TileSvg } from './DominoTile';

/**
 * Pointer only (mouse, finger, pen): a press that moves 6 px drags the tile,
 * a press that doesn't is a tap. No keyboard sensor, so Enter and Space still
 * play the focused tile as a tap does.
 */
export const DRAG_SENSORS = [
  PointerSensor.configure({ activationConstraints: [new PointerActivationConstraints.Distance({ value: 6 })] }),
];

export interface TileData {
  tile: DominoTile;
  [key: string]: unknown;
}

/** Over the board, the nearest free end takes the tile; elsewhere none does. */
export function nearestEndOver(board: RefObject<HTMLElement | null>): CollisionDetector {
  return (input) => {
    const point = input.dragOperation.position.current;
    const rect = board.current?.getBoundingClientRect();
    if (!rect || point.x < rect.left || point.x > rect.right || point.y < rect.top || point.y > rect.bottom)
      return null;
    return pointerDistance(input);
  };
}

/** A tile of the hand: tap it, or drag it to an end of the line. */
export function HandTile({
  tile,
  canDrag,
  className,
  disabled,
  label,
  onClick,
}: {
  tile: DominoTile;
  canDrag: boolean;
  className: string;
  disabled: boolean;
  label: string;
  onClick: () => void;
}) {
  const { ref, isDragSource } = useDraggable<TileData>({ id: tileKey(tile), data: { tile }, disabled: !canDrag });
  return (
    <button
      ref={ref}
      className={`${className} ${canDrag ? 'draggable' : ''} ${isDragSource ? 'drag-source' : ''}`}
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
    >
      <TileSvg tile={tile} />
    </button>
  );
}

/** A free end of the line where the dragged (or picked) tile can go. */
export function EndSpot({
  end,
  detector,
  label,
  onClick,
  children,
}: {
  end: DominoEnd;
  detector: CollisionDetector;
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  const { ref, isDropTarget } = useDroppable({ id: end, collisionDetector: detector });
  return (
    <g
      ref={ref}
      className={`dm-ghost ${isDropTarget ? 'over' : ''}`}
      role="button"
      aria-label={label}
      onClick={onClick}
    >
      {children}
    </g>
  );
}

/** The tile under the pointer while it's dragged. */
export function DraggedTile({ tile }: { tile: DominoTile | null }) {
  return (
    <DragOverlay dropAnimation={null}>
      {tile && (
        <span className="dm-dragged">
          <TileSvg tile={tile} />
        </span>
      )}
    </DragOverlay>
  );
}
