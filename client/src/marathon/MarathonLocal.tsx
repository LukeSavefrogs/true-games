import { ph, t } from '@lingui/core/macro';
import {
  hasWinner,
  isMarathonLength,
  marathonNext,
  marathonOutcome,
  marathonPicker,
  marathonWins,
  newMarathon,
  pickGame,
  recordMarathonGame,
  type GameResult,
  type Marathon,
} from '@veroplay/shared';
import { ArrowLeft, LayoutGrid, Play, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { OutcomeTitle } from '../components/OutcomeTitle';
import { GameFrame } from '../components/GameFrame';
import { RulesButton } from '../components/RulesButton';
import { SuspendedGuard } from '../components/SuspendedGuard';
import { ErrorState, GamesLink } from '../components/ErrorState';
import { findGame, gameList } from '../games';
import { LocalMatchClock } from '../games/matchClock';
import { preloadGame } from '../games/lazyGame';
import GameDie from '~icons/noto/game-die';
import { tr } from '../i18n';
import { ReportLocalGames } from '../net/localGames';
import { useGameHere, useGameOverHere, usePlayingHere } from '../net/localPlay';
import { MarathonContext } from './context';
import { MarathonDraft, MarathonQueue, MarathonScore } from './MarathonParts';
import { Button } from '../components/ui/Button';
import './marathon.css';

const IDS = ['p1', 'p2'];

/** Games two people can play on the same device. */
const localGames = () => gameList.filter((g) => !g.solo && hasWinner(g.id) && g.localModes.includes('local'));

/** A marathon on one device: draft, then each game in pass & play, then the summary. */
export function MarathonLocal() {
  const { length } = useParams();
  const navigate = useNavigate();
  // Which game it is comes from LocalMarathon, once one starts.
  usePlayingHere(null);
  const n = Number(length);
  if (!isMarathonLength(n)) {
    return (
      <ErrorState
        icon={<GameDie />}
        title={t`Mode not available`}
        message={t`This game mode doesn't exist, or the link is wrong.`}
      >
        <GamesLink />
      </ErrorState>
    );
  }
  // Playing ends the single-player games left halfway, once confirmed.
  return (
    <SuspendedGuard key={n} onCancel={() => navigate('/marathon')}>
      <LocalMarathon length={n} />
    </SuspendedGuard>
  );
}

function LocalMarathon({ length }: { length: 3 | 5 }) {
  const navigate = useNavigate();
  const [marathon, setMarathon] = useState<Marathon<string>>(() => newMarathon(length));
  // Between two games the summary is shown, until someone starts the next one.
  const [playing, setPlaying] = useState(false);
  const games = useMemo(localGames, []);
  const names: Record<string, string> = { p1: t`Player ${ph({ n: 1 })}`, p2: t`Player ${ph({ n: 2 })}` };
  const name = (id: string) => names[id] ?? id;
  const players = IDS.map((id) => ({ id, name: name(id) }));
  const wins = marathonWins(marathon, IDS);
  const outcome = marathonOutcome(marathon);
  const next = marathonNext(marathon);
  const nextGame = findGame(next ?? undefined);
  // Fetch the next game's screens while the players look at the score.
  useEffect(() => {
    if (nextGame) preloadGame(nextGame);
  }, [nextGame]);
  useGameHere(playing && nextGame ? nextGame.id : null);
  const picker = marathonPicker(marathon, IDS);

  // Who starts alternates from game to game, as online.
  const played = marathon.results.length;
  const context = useMemo(
    () => ({
      seats: played % 2 ? [...IDS].reverse() : IDS,
      done: (result: GameResult) => {
        setMarathon((m) => recordMarathonGame(m, result.winners));
        setPlaying(false);
      },
    }),
    [played],
  );

  function pick(id: string) {
    const res = pickGame(
      marathon,
      id,
      games.map((g) => g.id),
    );
    if (typeof res !== 'string') setMarathon(res);
  }

  const head = (
    <div className="room-head">
      <Link to="/marathon" className="back">
        <ArrowLeft size={18} /> {t`Marathon`}
      </Link>
    </div>
  );

  if (playing && nextGame?.Local && !nextGame.solo) {
    return (
      <GameFrame
        title={tr(nextGame.name)}
        rules={<RulesButton Rules={nextGame.Rules} title={tr(nextGame.name)} discreet />}
        ownClock={nextGame.ownClock}
        onExit={() => navigate('/marathon')}
      >
        <MarathonScore length={length} game={marathon.results.length} players={players} wins={wins} />
        <MarathonContext.Provider value={context}>
          {/* A new key for each game, so a game picked twice in a row would start over too. */}
          <nextGame.Local key={marathon.results.length} mode="local" />
          <LocalMatchClock key={`clock-${marathon.results.length}`} />
          <ReportLocalGames key={`report-${marathon.results.length}`} gameId={nextGame.id} mode="local" />
        </MarathonContext.Provider>
      </GameFrame>
    );
  }

  if (picker) {
    return (
      <>
        {head}
        <MarathonDraft
          games={games}
          picks={marathon.picks}
          length={length}
          picker={name(picker)}
          canPick
          onPick={pick}
        />
        <p className="hint">{t`Games on the same device give no points or bonus.`}</p>
      </>
    );
  }

  const outcomeKind = !outcome ? null : outcome.winner ? 'win' : 'draw';
  return (
    <>
      {head}
      <div className={`card stack center marathon-summary${outcomeKind ? ` end-screen end-${outcomeKind}` : ''}`}>
        {outcome && <MarathonOver />}
        {outcome && (
          <OutcomeTitle
            outcome={outcome.winner ? 'win' : 'draw'}
            title={
              outcome.winner ? t`${ph({ name: name(outcome.winner) })} wins the marathon!` : t`The marathon is a draw`
            }
          />
        )}
        <MarathonScore
          length={length}
          game={outcome ? length : marathon.results.length}
          players={players}
          wins={wins}
        />
        <MarathonQueue picks={marathon.picks} results={marathon.results} name={name} over={!!outcome} />
        <div className="end-actions">
          {outcome ? (
            <Button className="btn primary" onClick={() => setMarathon(newMarathon(length))}>
              <RotateCcw size={18} /> {t`New marathon`}
            </Button>
          ) : (
            nextGame && (
              <Button className="btn primary" onClick={() => setPlaying(true)}>
                <Play size={18} />{' '}
                {marathon.results.length
                  ? t`Next game: ${ph({ game: tr(nextGame.name) })}`
                  : t`Start with ${ph({ game: tr(nextGame.name) })}`}
              </Button>
            )
          )}
          <Link to="/games" className="btn">
            <LayoutGrid size={18} /> {t`Back to the games`}
          </Link>
        </div>
      </div>
      <p className="hint">{t`Games on the same device give no points or bonus.`}</p>
    </>
  );
}

/** The marathon is over: friends stop seeing it as in progress. */
function MarathonOver() {
  useGameOverHere();
  return null;
}
