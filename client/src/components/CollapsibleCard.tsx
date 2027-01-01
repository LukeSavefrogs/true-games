import { Collapsible } from '@base-ui/react/collapsible';
import { ChevronDown } from 'lucide-react';
import { useState, type ReactNode } from 'react';

const KEY = 'veroplay:collapsed:';

interface Props {
  /** Remembers whether the card is collapsed across visits. */
  id: string;
  title: ReactNode;
  className?: string;
  /** Unfolds the card each time it changes (e.g. to show something in it). */
  reveal?: string;
  children: ReactNode;
}

/** Card whose content folds under its title, so long sections don't get in the way. */
export function CollapsibleCard({ id, title, className = '', reveal, children }: Props) {
  const [open, setOpen] = useState(() => localStorage.getItem(KEY + id) === null);
  const [revealed, setRevealed] = useState<string>();
  if (reveal !== revealed) {
    setRevealed(reveal);
    if (reveal) setOpen(true);
  }

  function toggle(next: boolean) {
    setOpen(next);
    if (next) localStorage.removeItem(KEY + id);
    else localStorage.setItem(KEY + id, '1');
  }

  return (
    <Collapsible.Root
      render={<section />}
      className={`card stack collapsible ${open ? '' : 'collapsed'} ${className}`}
      open={open}
      onOpenChange={toggle}
    >
      <h2>
        <Collapsible.Trigger className="collapse-toggle">
          <span className="collapse-title">{title}</span>
          <ChevronDown size={20} className="collapse-chevron" aria-hidden />
        </Collapsible.Trigger>
      </h2>
      <Collapsible.Panel keepMounted className="stack collapsible-body">
        {children}
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}
