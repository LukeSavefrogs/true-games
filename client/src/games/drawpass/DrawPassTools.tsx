import { Menu } from '@base-ui/react/menu';
import { Popover } from '@base-ui/react/popover';
import type { MessageDescriptor } from '@lingui/core';
import { msg, ph, t } from '@lingui/core/macro';
import { DRAWPASS_COLORS, DRAWPASS_ERASER, DRAWPASS_WIDTHS } from '@veroplay/shared';
import { Ellipsis, Eraser, Palette, Redo2, Trash2, Undo2 } from 'lucide-react';
import { type ReactNode, useState, useSyncExternalStore } from 'react';
import { Button } from '../../components/ui/Button';
import { tr } from '../../i18n';

/** Names of DRAWPASS_COLORS, for screen readers. */
const COLOR_NAMES: MessageDescriptor[] = [
  msg`Bianco`,
  msg`Inchiostro`,
  msg`Grigio`,
  msg`Marrone`,
  msg`Rosso`,
  msg`Arancione`,
  msg`Giallo`,
  msg`Beige`,
  msg`Verde`,
  msg`Turchese`,
  msg`Azzurro`,
  msg`Viola`,
  msg`Rosa`,
];
const WIDTH_NAMES: MessageDescriptor[] = [msg`Tratto sottile`, msg`Tratto medio`, msg`Tratto spesso`];

/** Upright phones: fewer and larger buttons, the others open from them. */
const PHONE = '(max-width: 559px)';
const isPhone = () => matchMedia(PHONE).matches;
const onPhoneChange = (notify: () => void) => {
  const query = matchMedia(PHONE);
  query.addEventListener('change', notify);
  return () => query.removeEventListener('change', notify);
};

interface Props {
  color: number;
  width: number;
  erasing: boolean;
  onColor: (color: number) => void;
  onWidth: (width: number) => void;
  onErasing: (erasing: boolean) => void;
  /** Without it there is nothing to undo, redo or clear. */
  onUndo?: () => void;
  onRedo?: () => void;
  onClear?: () => void;
}

export function DrawPassTools(props: Props) {
  const { color, width, erasing, onColor, onWidth, onErasing, onUndo, onRedo, onClear } = props;
  const phone = useSyncExternalStore(onPhoneChange, isPhone);

  const widths = (pick: (width: number) => void) =>
    DRAWPASS_WIDTHS.map((w, i) => (
      <Button
        key={w}
        className="dp-tool"
        aria-label={tr(WIDTH_NAMES[i])}
        aria-pressed={i === width}
        onClick={() => pick(i)}
      >
        <Dot color={color} width={i} />
      </Button>
    ));

  return (
    <div className="dp-tools">
      <ToolPopover
        label={t`Colore: ${ph({ color: tr(COLOR_NAMES[color]) })}`}
        title={t`Colori`}
        icon={<Palette size={20} />}
        className="dp-colors"
      >
        {(close) =>
          DRAWPASS_COLORS.map(
            (hex, i) =>
              i !== DRAWPASS_ERASER && (
                <Button
                  key={hex}
                  className="dp-color"
                  style={{ background: hex }}
                  aria-label={tr(COLOR_NAMES[i])}
                  aria-pressed={i === color}
                  onClick={() => {
                    onColor(i);
                    close();
                  }}
                />
              ),
          )
        }
      </ToolPopover>
      {phone ? (
        <ToolPopover
          label={t`Pennarello: ${ph({ width: tr(WIDTH_NAMES[width]) })}`}
          title={t`Spessore del tratto`}
          icon={<Dot color={color} width={width} />}
          className="dp-widths"
          active={!erasing}
          onOpen={() => onErasing(false)}
        >
          {(close) =>
            widths((w) => {
              onWidth(w);
              close();
            })
          }
        </ToolPopover>
      ) : (
        widths(onWidth)
      )}
      <Button
        className="dp-tool"
        aria-label={t`Gomma`}
        title={t`Gomma`}
        aria-pressed={erasing}
        onClick={() => onErasing(!erasing)}
      >
        <Eraser size={20} />
      </Button>
      <Button
        className="dp-tool"
        aria-label={t`Annulla l'ultima modifica`}
        title={t`Annulla l'ultima modifica`}
        disabled={!onUndo}
        onClick={onUndo}
      >
        <Undo2 size={20} />
      </Button>
      {phone ? (
        <Menu.Root modal={false}>
          <Menu.Trigger className="dp-tool" aria-label={t`Altri strumenti`} title={t`Altri strumenti`}>
            <Ellipsis size={20} />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner side="top" align="end" sideOffset={8} collisionPadding={8} className="dp-pop-place">
              <Menu.Popup className="dp-pop dp-more" aria-label={t`Altri strumenti`}>
                <Menu.Item disabled={!onRedo} onClick={onRedo}>
                  <Redo2 size={20} /> {t`Ripeti la modifica annullata`}
                </Menu.Item>
                <Menu.Item disabled={!onClear} onClick={onClear}>
                  <Trash2 size={20} /> {t`Pulisci il foglio`}
                </Menu.Item>
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      ) : (
        <>
          <Button
            className="dp-tool"
            aria-label={t`Ripeti la modifica annullata`}
            title={t`Ripeti la modifica annullata`}
            disabled={!onRedo}
            onClick={onRedo}
          >
            <Redo2 size={20} />
          </Button>
          <Button
            className="dp-tool"
            aria-label={t`Pulisci il foglio`}
            title={t`Pulisci il foglio`}
            disabled={!onClear}
            onClick={onClear}
          >
            <Trash2 size={20} />
          </Button>
        </>
      )}
    </div>
  );
}

/** A brush, as large as its stroke and with its color. */
function Dot({ color, width }: { color: number; width: number }) {
  const size = 6 + width * 7;
  return <span className="dp-dot" style={{ width: size, height: size, background: DRAWPASS_COLORS[color] }} />;
}

/** A tool that opens its choices above it, until one is taken. */
function ToolPopover({
  label,
  title,
  icon,
  className,
  active,
  onOpen,
  children,
}: {
  label: string;
  title: string;
  icon: ReactNode;
  className: string;
  active?: boolean;
  onOpen?: () => void;
  children: (close: () => void) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) onOpen?.();
      }}
    >
      <Popover.Trigger className={`dp-tool${active ? ' on' : ''}`} aria-label={label} title={title}>
        {icon}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" align="start" sideOffset={8} collisionPadding={8} className="dp-pop-place">
          <Popover.Popup className={`dp-pop ${className}`} aria-label={title}>
            {children(() => setOpen(false))}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
