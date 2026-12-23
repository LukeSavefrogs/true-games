import { Progress } from '@base-ui/react/progress';

interface Props {
  /** What is in progress, for screen readers. */
  label: string;
  value: number;
  max: number;
  /** Class of the track. */
  className: string;
}

/** How much of something is done. */
export function ProgressBar({ label, value, max, className }: Props) {
  return (
    <Progress.Root value={value} max={max} aria-label={label} getAriaValueText={() => `${value}/${max}`}>
      <Progress.Track className={className}>
        <Progress.Indicator className="progress-fill" />
      </Progress.Track>
    </Progress.Root>
  );
}
