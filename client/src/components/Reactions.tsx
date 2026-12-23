import { Popover } from '@base-ui/react/popover';
import { Toggle } from '@base-ui/react/toggle';
import { t } from '@lingui/core/macro';
import {
  REACTION_COOLDOWN_MS,
  REACTION_EMOJI,
  REACTION_GROUPS,
  REACTION_PHRASES,
  type Reaction,
} from '@veroplay/shared';
import { Bell, BellOff, MessageCircle } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ComponentType, type SVGProps } from 'react';
import { tr } from '../i18n';
import { Button } from './ui/Button';

// Noto Emoji by Google, Apache License 2.0: https://github.com/googlefonts/noto-emoji
import ClappingHands from '~icons/noto/clapping-hands';
import FaceScreaming from '~icons/noto/face-screaming-in-fear';
import Fire from '~icons/noto/fire';
import GrinningSmilingEyes from '~icons/noto/grinning-face-with-smiling-eyes';
import GrinningSweat from '~icons/noto/grinning-face-with-sweat';
import PartyPopper from '~icons/noto/party-popper';
import ThinkingFace from '~icons/noto/thinking-face';
import ThumbsUp from '~icons/noto/thumbs-up';

type Emoji = (typeof REACTION_EMOJI)[number];

const DRAWINGS: Record<Emoji, ComponentType<SVGProps<SVGSVGElement>>> = {
  '👍': ThumbsUp,
  '👏': ClappingHands,
  '😄': GrinningSmilingEyes,
  '😱': FaceScreaming,
  '🤔': ThinkingFace,
  '🔥': Fire,
  '😅': GrinningSweat,
  '🎉': PartyPopper,
};

const isEmoji = (r: Reaction): r is Emoji => Object.hasOwn(DRAWINGS, r);

/** A reaction inside a line of text. */
export function ReactionContent({ reaction }: { reaction: Reaction }) {
  if (!isEmoji(reaction)) return tr(REACTION_PHRASES[reaction]);
  const Drawing = DRAWINGS[reaction];
  return <Drawing width="1.6em" height="1.6em" role="img" aria-label={reaction} />;
}

/** Speech bubble with a reaction, shown next to the player who sent it. */
export function ReactionBubble({ reaction }: { reaction: Reaction }) {
  const ref = useRef<HTMLSpanElement>(null);

  // A bubble over a player at the edge of the screen moves inward (the tail stays on the player).
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.removeProperty('--shift');
    // Measured from the centre and the layout width: the pop-in animation scales the box.
    const rect = el.getBoundingClientRect();
    const centre = (rect.left + rect.right) / 2;
    const left = centre - el.offsetWidth / 2;
    const right = centre + el.offsetWidth / 2;
    const margin = 8;
    const shift = left < margin ? margin - left : right > innerWidth - margin ? innerWidth - margin - right : 0;
    if (shift) el.style.setProperty('--shift', `${shift}px`);
  }, [reaction]);

  if (isEmoji(reaction)) {
    const Drawing = DRAWINGS[reaction];
    return (
      <span ref={ref} className="reaction-bubble emoji" role="status" aria-label={reaction}>
        <Drawing width="1.6em" height="1.6em" aria-hidden />
      </span>
    );
  }
  return (
    <span ref={ref} className="reaction-bubble" role="status">
      {tr(REACTION_PHRASES[reaction])}
    </span>
  );
}

/**
 * Chat button in the corner of online games: opens a compact box with the
 * preset emoji and phrases (no free text) and the switch to mute the others.
 */
export function ReactionPicker({
  onSend,
  muted,
  onMute,
}: {
  onSend: (reaction: Reaction) => void;
  muted: boolean;
  onMute: (muted: boolean) => void;
}) {
  const [open, setOpen] = useState(false);
  const [cooling, setCooling] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!cooling) return;
    const timer = setTimeout(() => setCooling(false), REACTION_COOLDOWN_MS);
    return () => clearTimeout(timer);
  }, [cooling]);

  function send(reaction: Reaction) {
    if (cooling) return;
    onSend(reaction);
    setCooling(true);
    setOpen(false);
  }

  return (
    <div className="reactions" ref={ref}>
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger className="reaction-toggle" aria-label={t`Reazioni`} title={t`Reazioni`}>
          <MessageCircle size={22} />
        </Popover.Trigger>
        <Popover.Portal container={ref} className="reaction-place">
          {/* Its place is in the styles: beside the button or beside the bar of the game. */}
          <Popover.Positioner className="reaction-place">
            <Popover.Popup className="reaction-box" aria-label={t`Reazioni`}>
              <div className="reaction-emoji">
                {REACTION_EMOJI.map((e) => {
                  const Drawing = DRAWINGS[e];
                  return (
                    <Button key={e} onClick={() => send(e)} disabled={cooling} aria-label={e}>
                      <Drawing width="1.6em" height="1.6em" aria-hidden />
                    </Button>
                  );
                })}
              </div>
              {REACTION_GROUPS.map((g) => (
                <section key={g.title} className="reaction-group">
                  <h3>{tr(g.title)}</h3>
                  <div className="reaction-phrases">
                    {g.phrases.map((id) => (
                      <Button key={id} onClick={() => send(id)} disabled={cooling}>
                        {tr(REACTION_PHRASES[id])}
                      </Button>
                    ))}
                  </div>
                </section>
              ))}
              <Toggle className="reaction-mute" pressed={muted} onPressedChange={onMute}>
                {muted ? <BellOff size={16} /> : <Bell size={16} />}
                {muted ? t`Reazioni degli altri silenziate` : t`Silenzia le reazioni degli altri`}
              </Toggle>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}
