import { t } from '@lingui/core/macro';
import { DRAWPASS_COLORS, DRAWPASS_ERASER, type DrawPassStroke } from '@veroplay/shared';
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { ReactSketchCanvas, type CanvasPath, type ReactSketchCanvasRef } from 'react-sketch-canvas';
import { Paper, strokeWidth, toPath } from './DrawPassPaper';
import { DrawPassTools } from './DrawPassTools';

interface Props {
  /** What was on the sheet before a reload: only its first value counts. */
  restored?: DrawPassStroke[];
  /** Called at every movement of the finger. */
  onChange: (paths: CanvasPath[]) => void;
  /** What to copy: above the sheet, or beside it with the tools. */
  model?: ReactNode;
  /** Below the tools, or beside the sheet with them. */
  children?: ReactNode;
}

/** The sheet to draw on, with its tools. */
export function DrawPassSheet({ restored: saved, onChange, model, children }: Props) {
  const [restored] = useState(saved);
  const canvas = useRef<ReactSketchCanvasRef>(null);
  const [empty, setEmpty] = useState(true);
  // What undo can take back: strokes and clearings.
  const [steps, setSteps] = useState(restored?.length ?? 0);
  // What redo can bring back: a new stroke or clearing forgets it.
  const [undone, setUndone] = useState(0);
  const [color, setColor] = useState(1);
  const [erasing, setErasing] = useState(false);
  const [width, setWidth] = useState(1);
  const pen = erasing ? DRAWPASS_ERASER : color;

  // One at a time, so undo still takes back a stroke at a time.
  useEffect(() => {
    if (!restored) return;
    canvas.current!.resetCanvas();
    for (const stroke of restored) canvas.current!.loadPaths([toPath(stroke)]);
  }, [restored]);

  // The finger on the sheet: the library's history breaks if it changes during a stroke.
  const drawing = useRef<number | null>(null);
  const liftFinger = (e: PointerEvent) => {
    if (e.pointerId === drawing.current) drawing.current = null;
  };
  const afterStroke = (change: () => void) => () => {
    if (drawing.current === null) change();
  };

  const addStep = () => {
    setSteps((n) => n + 1);
    setUndone(0);
  };

  return (
    <div className="dp-work">
      <Paper
        label={t`Drawing sheet`}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || e.button === 0) drawing.current = e.pointerId;
        }}
        onPointerUp={liftFinger}
        onPointerCancel={liftFinger}
      >
        <ReactSketchCanvas
          ref={canvas}
          width="100%"
          height="100%"
          style={{ cursor: 'crosshair' }}
          canvasColor={DRAWPASS_COLORS[DRAWPASS_ERASER]}
          strokeColor={DRAWPASS_COLORS[pen]}
          strokeWidth={strokeWidth(pen, width)}
          onChange={(paths) => {
            setEmpty(paths.length === 0);
            onChange(paths);
          }}
          onStroke={() => {
            drawing.current = null;
            addStep();
          }}
        />
      </Paper>
      <div className="dp-side">
        {model}
        <DrawPassTools
          color={color}
          width={width}
          erasing={erasing}
          onColor={(c) => {
            setColor(c);
            setErasing(false);
          }}
          onWidth={setWidth}
          onErasing={setErasing}
          onUndo={
            steps > 0
              ? afterStroke(() => {
                  canvas.current?.undo();
                  setSteps(steps - 1);
                  setUndone(undone + 1);
                })
              : undefined
          }
          onRedo={
            undone > 0
              ? afterStroke(() => {
                  canvas.current?.redo();
                  setSteps(steps + 1);
                  setUndone(undone - 1);
                })
              : undefined
          }
          onClear={
            empty
              ? undefined
              : afterStroke(() => {
                  canvas.current?.clearCanvas();
                  addStep();
                })
          }
        />
        {children}
      </div>
    </div>
  );
}
