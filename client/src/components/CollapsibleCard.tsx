import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';

const KEY = 'veroplay:collapsed:';

interface Props {
  /** Remembers whether the card is collapsed across visits. */
  id: string;
  title: ReactNode;
  className?: string;
  children: ReactNode;
}

/** Card whose content folds under its title, so long sections don't get in the way. */
export function CollapsibleCard({ id, title, className = '', children }: Props) {
  const [open, setOpen] = useState(() => localStorage.getItem(KEY + id) === null);
  const bodyId = useId();

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) localStorage.removeItem(KEY + id);
    else localStorage.setItem(KEY + id, '1');
  }

  return (
    <section className={`card stack collapsible ${open ? '' : 'collapsed'} ${className}`}>
      <h2>
        <button type="button" className="collapse-toggle" aria-expanded={open} aria-controls={bodyId} onClick={toggle}>
          <span className="collapse-title">{title}</span>
          <ChevronDown size={20} className="collapse-chevron" aria-hidden />
        </button>
      </h2>
      <div id={bodyId} className="stack collapsible-body" hidden={!open}>
        {children}
      </div>
    </section>
  );
}
