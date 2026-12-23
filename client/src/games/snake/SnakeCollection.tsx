import { plural, t } from '@lingui/core/macro';
import type { SnakeSpeed, SnakeState } from '@veroplay/shared';
import { Check, CircleCheck, Lock, Palette, Target } from 'lucide-react';
import { useState } from 'react';
import { Dialog } from '../../components/Dialog';
import { formatMinutes } from '../../components/unlock';
import { tr } from '../../i18n';
import { SNAKE_MISSIONS, snakeProgress, unlockedSkins, type SnakeGoal, type SnakeStats } from './missions';
import { SnakeBoard } from './SnakeBoard';
import { findSnakeSkin, SNAKE_SKINS, type SnakeSkinId } from './skins';
import { Button } from '../../components/ui/Button';

/*
 * Snake's "Missioni" and "Skin" buttons, each opening its own window: the
 * game's missions with their progress, and the skins to pick from.
 */

const SPEED_NAMES: Record<SnakeSpeed, () => string> = {
  classic: () => t`Classica`,
  easy: () => t`Facile`,
  medium: () => t`Medio`,
  hard: () => t`Difficile`,
};

/** What a Snake mission asks, for players. */
export function snakeGoalText(goal: SnakeGoal): string {
  switch (goal.kind) {
    case 'games':
      return plural(goal.count, { one: 'Gioca # partita', other: 'Gioca # partite' });
    case 'fruits':
      return plural(goal.count, { one: 'Mangia # frutto in totale', other: 'Mangia # frutti in totale' });
    case 'best':
      return goal.speed
        ? t`Mangia ${goal.count} frutti in una partita a velocità ${SPEED_NAMES[goal.speed]()}`
        : plural(goal.count, { one: 'Mangia # frutto in una partita', other: 'Mangia # frutti in una partita' });
    case 'survive':
      return t`Resisti ${formatMinutes(Math.round(goal.seconds / 60))} in una partita`;
    case 'potions':
      return goal.count === 1
        ? t`Raccogli la tua prima Pozione Scudo`
        : plural(goal.count, {
            one: 'Raccogli # Pozione Scudo in una partita',
            other: 'Raccogli # Pozioni Scudo in una partita',
          });
    case 'cross':
      return t`Attraversa il tuo corpo grazie allo scudo`;
  }
}

/** "1:05" for a time in seconds, "37" for the other counts. */
const formatValue = (goal: SnakeGoal, n: number) =>
  goal.kind === 'survive' ? `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}` : String(n);

/** A small snake curled on a 4×3 grid, to show a skin. */
const SAMPLE: SnakeState = {
  cols: 4,
  rows: 3,
  body: [
    { x: 2, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 3, y: 1 },
    { x: 3, y: 2 },
  ],
  dir: 'right',
  fruits: [{ x: 3, y: 0, kind: 'strawberry' }],
  eaten: 0,
  potion: null,
  shieldMs: 0,
  potions: 0,
  crossings: 0,
  over: false,
};

export function SkinSample({ skin }: { skin: SnakeSkinId }) {
  return (
    <span className="snake-sample" aria-hidden>
      <SnakeBoard state={SAMPLE} glideMs={0} skin={skin} />
    </span>
  );
}

interface Props {
  stats: SnakeStats;
  skin: SnakeSkinId;
  onSkin: (skin: SnakeSkinId) => void;
}

/** The two buttons and their windows. */
export function SnakeCollection({ stats, skin, onSkin }: Props) {
  const [shown, setShown] = useState<'missions' | 'skins' | null>(null);
  const close = () => setShown(null);
  const done = SNAKE_MISSIONS.filter((m) => snakeProgress(stats, m.goal).done).length;
  const unlocked = unlockedSkins(stats);

  return (
    <>
      <div className="snake-collection">
        <Button className="btn" onClick={() => setShown('missions')}>
          <Target size={18} /> {t`Missioni`} <small>{`${done}/${SNAKE_MISSIONS.length}`}</small>
        </Button>
        <Button className="btn" onClick={() => setShown('skins')}>
          <Palette size={18} /> {t`Skin`} <small>{`${unlocked.size}/${SNAKE_SKINS.length}`}</small>
        </Button>
      </div>

      {shown === 'missions' && (
        <Dialog title={t`Missioni di Snake`} className="rules-modal snake-modal" onClose={close}>
          <p className="hint">{t`Sfide di Snake, salvate su questo dispositivo: non danno punti, ma ognuna sblocca una skin per il serpente.`}</p>
          <ul className="mission-list">
            {SNAKE_MISSIONS.map((m) => {
              const progress = snakeProgress(stats, m.goal);
              return (
                <li key={m.id} className={progress.done ? 'mission done' : 'mission'}>
                  <div className="mission-head">
                    <span className="mission-text">{snakeGoalText(m.goal)}</span>
                    <span className="mission-state">
                      {progress.done ? (
                        <>
                          <CircleCheck size={16} /> {t`Fatta`}
                        </>
                      ) : (
                        `${formatValue(m.goal, progress.value)}/${formatValue(m.goal, progress.target)}`
                      )}
                    </span>
                  </div>
                  <span className="mission-track">
                    <span style={{ width: `${(progress.value / progress.target) * 100}%` }} />
                  </span>
                  <div className="mission-foot snake-reward">
                    <span className="hint">{t`Premio`}</span>
                    <span className="mission-avatar">
                      <SkinSample skin={m.skin} /> {tr(findSnakeSkin(m.skin).name)}
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </Dialog>
      )}

      {shown === 'skins' && (
        <Dialog title={t`Skin del serpente`} className="rules-modal snake-modal" onClose={close}>
          <p className="hint">{t`Completa le missioni di Snake per sbloccare nuove skin.`}</p>
          <ul className="snake-skins">
            {SNAKE_SKINS.map((s) => {
              const mission = SNAKE_MISSIONS.find((m) => m.skin === s.id);
              const open = unlocked.has(s.id);
              const active = s.id === skin;
              return (
                <li key={s.id}>
                  <Button
                    className={`snake-skin${active ? ' active' : ''}${open ? '' : ' locked'}`}
                    aria-pressed={active}
                    disabled={!open}
                    onClick={() => onSkin(s.id)}
                  >
                    <SkinSample skin={s.id} />
                    <b>
                      {active && <Check size={15} aria-hidden />} {tr(s.name)}
                    </b>
                    {!open && mission && (
                      <small className="with-icon">
                        <Lock size={12} aria-hidden /> {snakeGoalText(mission.goal)}
                      </small>
                    )}
                  </Button>
                </li>
              );
            })}
          </ul>
        </Dialog>
      )}
    </>
  );
}
