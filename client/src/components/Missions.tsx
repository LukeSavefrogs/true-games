import { Collapsible } from '@base-ui/react/collapsible';
import { ph, plural, t } from '@lingui/core/macro';
import { AVATARS, getMission, type MissionCategory, type MissionStatus } from '@veroplay/shared';
import { CalendarCheck, ChevronDown, CircleCheck, Medal, Timer, Trophy, User, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { SwitchTabs } from './ui/SwitchTabs';
import { findGame } from '../games';
import { tr } from '../i18n';
import { Avatar } from './Avatar';
import { CollapsibleCard } from './CollapsibleCard';
import { missionText } from './missionRules';
import { formatMinutes } from './unlock';
import { ProgressBar } from './ui/ProgressBar';

/** Avatar unlocked by each mission. */
const AVATAR_OF = new Map(
  AVATARS.flatMap((a) => (a.unlock.kind === 'mission' ? [[a.unlock.missionId, a] as const] : [])),
);

const TABS: { id: MissionCategory; icon: typeof Medal }[] = [
  { id: 'daily', icon: CalendarCheck },
  { id: 'achievement', icon: Medal },
  { id: 'challenge', icon: Timer },
  { id: 'solo', icon: User },
];

const TAB_NAMES: Record<MissionCategory, () => string> = {
  daily: () => t`Daily`,
  achievement: () => t`Milestones`,
  challenge: () => t`Timed challenges`,
  solo: () => t`Single-player`,
};

/** Minutes to the next UTC midnight, when the daily missions change. */
const minutesToReset = () => {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(1, Math.ceil((next - now.getTime()) / 60_000));
};

interface Group {
  /** Id of the game, '' for the missions about all of them. */
  id: string;
  name: string;
  icon: LucideIcon;
  missions: MissionStatus[];
}

/** The missions of each game, by name; the ones about all the games come first. */
function groupByGame(missions: MissionStatus[]): Group[] {
  const groups = new Map<string, Group>();
  for (const m of missions) {
    const id = ('gameId' in m.goal && m.goal.gameId) || '';
    const group = groups.get(id);
    if (group) {
      group.missions.push(m);
      continue;
    }
    const game = findGame(id);
    groups.set(id, {
      id,
      name: game ? tr(game.name) : id || t`All games`,
      icon: game?.icon ?? Trophy,
      missions: [m],
    });
  }
  return [...groups.values()].sort((a, b) => Number(!!a.id) - Number(!!b.id) || a.name.localeCompare(b.name));
}

interface Props {
  /** Null while loading. */
  missions: MissionStatus[] | null;
  /** Asks for fresh missions (e.g. when the day changes). */
  onReload: () => void;
}

/** Missions of the profile: daily ones, achievements and timed challenges, with their progress and reward. */
export function Missions({ missions, onReload }: Props) {
  const [tab, setTab] = useState<MissionCategory>('daily');
  const [reset, setReset] = useState(minutesToReset);

  // Opened on a mission (from the message that it's completed): shows it.
  const { state, key } = useLocation();
  const asked = (state as { mission?: string } | null)?.mission;
  const [found, setFound] = useState<{ id: string; key: string }>();
  const list = useRef<HTMLDivElement>(null);
  const loaded = missions !== null;
  useEffect(() => {
    const category = asked && getMission(asked)?.category;
    if (!loaded || !category) return;
    setTab(category);
    setFound({ id: asked, key });
  }, [asked, key, loaded]);
  useEffect(() => {
    if (found) list.current?.querySelector('.mission.found')?.scrollIntoView({ block: 'center' });
  }, [found]);

  // Countdown to the new daily missions, then fetches them.
  useEffect(() => {
    let last = minutesToReset();
    const timer = setInterval(() => {
      const left = minutesToReset();
      if (left > last) onReload();
      last = left;
      setReset(left);
    }, 30_000);
    return () => clearInterval(timer);
  }, [onReload]);

  const shown = (missions ?? []).filter((m) => m.category === tab);
  const count = (category: MissionCategory) => {
    const list = (missions ?? []).filter((m) => m.category === category);
    return `${list.filter((m) => m.done).length}/${list.length}`;
  };

  return (
    <CollapsibleCard id="missions" className="missions" title={t`Missions`} reveal={found?.key}>
      <p className="hint">{t`Complete missions by playing online or in single-player games: every mission gives extra points for your level, the hardest ones an avatar too.`}</p>
      <SwitchTabs
        label={t`Missions`}
        tabs={TABS.map(({ id, icon: Icon }) => ({
          value: id,
          label: (
            <>
              <Icon size={16} /> {TAB_NAMES[id]()} {missions && <small>{count(id)}</small>}
            </>
          ),
        }))}
        value={tab}
        onChange={setTab}
      >
        {tab === 'daily' && <p className="hint">{t`New missions in ${ph({ time: formatMinutes(reset) })}`}</p>}
        {tab === 'solo' && (
          <p className="hint">{t`Permanent milestones of single-player games, separate from the online ones.`}</p>
        )}
        {!missions ? (
          <p className="muted">{t`Loading…`}</p>
        ) : tab === 'daily' ? (
          <div ref={list}>
            <MissionList missions={shown} found={found?.id} />
          </div>
        ) : (
          <div className="mission-groups" ref={list}>
            {groupByGame(shown).map((g) => {
              const here = found && g.missions.some((m) => m.id === found.id) ? found : undefined;
              // A new key opens the group of the mission to show.
              return <MissionGroup key={`${tab}:${g.id}:${here?.key ?? ''}`} group={g} found={here?.id} />;
            })}
          </div>
        )}
      </SwitchTabs>
    </CollapsibleCard>
  );
}

/** The missions of a game, folded under its name until opened. */
function MissionGroup({ group: { name, icon: Icon, missions }, found }: { group: Group; found?: string }) {
  const done = missions.filter((m) => m.done).length;
  return (
    <Collapsible.Root defaultOpen={!!found} className={`mission-group ${done === missions.length ? 'done' : ''}`}>
      <h3>
        <Collapsible.Trigger className="collapse-toggle">
          <span className="collapse-title">
            <Icon size={18} aria-hidden /> {name}
          </span>
          <span className="mission-group-end">
            {done === missions.length && <CircleCheck size={16} aria-hidden />}
            <small>
              {done}/{missions.length}
            </small>
            <ChevronDown size={20} className="collapse-chevron" aria-hidden />
          </span>
        </Collapsible.Trigger>
      </h3>
      <Collapsible.Panel>
        <MissionList missions={missions} found={found} />
      </Collapsible.Panel>
    </Collapsible.Root>
  );
}

/** `found` is the mission to point out. */
function MissionList({ missions, found }: { missions: MissionStatus[]; found?: string }) {
  return (
    <ul className="mission-list">
      {missions.map((m) => (
        <Mission key={m.id} mission={m} found={m.id === found} />
      ))}
    </ul>
  );
}

function Mission({ mission: m, found }: { mission: MissionStatus; found: boolean }) {
  const avatar = AVATAR_OF.get(m.id);
  const text = missionText(m.goal);
  return (
    <li className={`mission ${m.done ? 'done' : ''} ${found ? 'found' : ''}`}>
      <div className="mission-head">
        <span className="mission-text">{text}</span>
        {m.done ? (
          <span className="mission-state">
            <CircleCheck size={16} /> {t`Completed`}
          </span>
        ) : (
          <span className="mission-state muted">{t`In progress`}</span>
        )}
      </div>
      <ProgressBar className="mission-track" label={text} value={m.current} max={m.target} />
      <div className="mission-foot">
        <small className="muted">
          {m.goal.kind === 'playtime' || m.goal.kind === 'soloPlaytime'
            ? t`${ph({ current: m.current })}/${ph({ target: m.target })} min`
            : `${m.current}/${m.target}`}
        </small>
        <span className="mission-reward">
          {plural(m.reward, { one: '+# point', other: '+# points' })}
          {avatar && (
            <span className="mission-avatar" title={t`Unlocks the ${ph({ name: tr(avatar.name) })} avatar`}>
              <Avatar id={avatar.id} name={tr(avatar.name)} size={22} />
              {t`Avatar ${ph({ name: tr(avatar.name) })}`}
            </span>
          )}
        </span>
      </div>
    </li>
  );
}
