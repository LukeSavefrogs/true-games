import { t } from '@lingui/core/macro';
import { BookOpen } from 'lucide-react';
import { useState, type ComponentType } from 'react';
import { Dialog } from './Dialog';
import { Button } from './ui/Button';

interface Props {
  Rules: ComponentType;
  title: string;
  /** During a game: a small text link instead of the "Regole" button, so it doesn't take space. */
  discreet?: boolean;
}

/** "Regole" button (or link) that opens the game's rules in a dialog. */
export function RulesButton({ Rules, title, discreet = false }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {discreet ? (
        <Button className="rules-link" onClick={() => setOpen(true)} title={t`Regole: ${title}`}>
          <BookOpen size={13} /> <span className="rules-label">{t`Regole`}</span>
        </Button>
      ) : (
        <Button className="rules-btn" onClick={() => setOpen(true)}>
          <BookOpen size={16} /> <span className="rules-label">{t`Regole`}</span>
        </Button>
      )}
      {open && (
        <Dialog title={t`Regole: ${title}`} className="rules-modal" onClose={() => setOpen(false)}>
          <Rules />
        </Dialog>
      )}
    </>
  );
}
