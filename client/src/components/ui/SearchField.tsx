import { Input } from '@base-ui/react/input';
import { Search } from 'lucide-react';

interface Props {
  /** What it searches: shown inside while empty, and read by screen readers. */
  label: string;
  value: string;
  onValueChange: (value: string) => void;
}

/** A search over a list already on the page. */
export function SearchField({ label, value, onValueChange }: Props) {
  return (
    <label className="search-field">
      <Search size={18} aria-hidden />
      <Input
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        aria-label={label}
        placeholder={label}
        value={value}
        onValueChange={onValueChange}
      />
    </label>
  );
}
