import { Slider } from '@base-ui/react/slider';

interface Props {
  /** What it sets, for screen readers. */
  label: string;
  value: number;
  min?: number;
  max: number;
  step?: number;
  disabled?: boolean;
  className?: string;
  onChange: (value: number) => void;
}

/** A value to set by dragging. */
export function SliderField({ label, className = '', onChange, ...range }: Props) {
  return (
    <Slider.Root className={`slider ${className}`} onValueChange={(v) => onChange(v as number)} {...range}>
      <Slider.Control className="slider-control">
        <Slider.Track className="slider-track">
          <Slider.Indicator className="slider-fill" />
          <Slider.Thumb className="slider-thumb" aria-label={label} />
        </Slider.Track>
      </Slider.Control>
    </Slider.Root>
  );
}
