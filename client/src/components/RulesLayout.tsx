import { t } from '@lingui/core/macro';
import { Gamepad2, Target, Trophy, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

function Section({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section className="rules-section">
      <h3 className="with-icon">
        <Icon size={18} /> {title}
      </h3>
      {children}
    </section>
  );
}

/** Every game's rules share the same three sections: goal, how to play, how to win. */
export function RulesSections({ goal, play, win }: { goal: ReactNode; play: ReactNode; win: ReactNode }) {
  return (
    <div className="rules-body">
      <Section icon={Target} title={t`Obiettivo`}>
        {goal}
      </Section>
      <Section icon={Gamepad2} title={t`Come si gioca`}>
        {play}
      </Section>
      <Section icon={Trophy} title={t`Come si vince`}>
        {win}
      </Section>
    </div>
  );
}

/** Small illustrated example: a picture (cards, board, icons) with its caption. */
export function RulesExample({
  children,
  caption,
  className = '',
}: {
  children: ReactNode;
  caption: ReactNode;
  className?: string;
}) {
  return (
    <figure className="rules-example">
      <div className={`rules-cards ${className}`}>{children}</div>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** Arrow between the pieces of an example ("7 → takes 3 + 4"). */
export const RulesArrow = () => (
  <span className="rules-arrow" aria-hidden>
    →
  </span>
);
