import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { SUDOKU_DUEL_MAX_MISTAKES } from '@veroplay/shared';
import { Lightbulb } from 'lucide-react';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import './sudoku.css';

/**
 * Tiny grid from cells: "5" = given, "+5" = found, "!5" = wrong,
 * "a5"/"b5" = found by the first or second player of a duel,
 * "n27" = pencil marks, "" = empty; a leading ">" selects the cell.
 */
function MiniGrid({ cells, cols = 3 }: { cells: string[]; cols?: number }) {
  return (
    <div className="rules-sudoku" style={{ ['--cols' as string]: cols }} aria-hidden>
      {cells.map((raw, i) => {
        const sel = raw.startsWith('>');
        const c = sel ? raw.slice(1) : raw;
        const kinds: Record<string, string> = { '+': 'found', '!': 'wrong', n: 'notes', a: 'own0', b: 'own1' };
        const kind = kinds[c[0]] ?? '';
        const text = kind ? c.slice(1) : c;
        return (
          <span key={i} className={[kind, sel ? 'sel' : ''].join(' ')}>
            {kind === 'notes' ? text.split('').join(' ') : text}
          </span>
        );
      })}
    </div>
  );
}

export function SudokuRules() {
  return (
    <RulesSections
      goal={
        <p>{t`Fill the 9×9 grid so that every row, every column and every 3×3 box holds all the numbers from 1 to 9, with no repeats.`}</p>
      }
      play={
        <>
          <p>{t`Tap an empty cell, then a number. The cells of the same row, column and box, and the matching numbers, are highlighted to help you see what's missing.`}</p>
          <RulesExample caption={t`Only the 3 is missing from the box: it goes in the empty cell.`}>
            <MiniGrid cells={['1', '>', '2', '4', '5', '6', '7', '8', '9']} />
            <RulesArrow />
            <MiniGrid cells={['1', '>+3', '2', '4', '5', '6', '7', '8', '9']} />
          </RulesExample>
          <p>
            <Trans>
              With the <b>Pencil</b> on, numbers become notes: small candidates to mark in empty cells. When you write a
              right number, the same note disappears from its row, column and box.
            </Trans>
          </p>
          <RulesExample caption={t`Notes: a 2, a 5 or a 7 can go here.`}>
            <MiniGrid cells={['1', 'n257', '3', '', '4', '9', '8', '6', '']} />
          </RulesExample>
          <p>
            <Trans>
              Every wrong number stays in red and counts as a <b>mistake</b>: in <b>Easy</b> and <b>Medium</b> the game
              ends at the 5th mistake, in <b>Hard</b> and <b>Master</b> already at the 3rd.
            </Trans>
          </p>
          <RulesExample caption={t`The 8 is already in the box: mistake.`}>
            <MiniGrid cells={['1', '!8', '2', '4', '5', '6', '7', '8', '9']} />
          </RulesExample>
          <p>
            <Trans>
              The <b>Hint</b> <Lightbulb size={14} aria-hidden /> button reveals the right number of the selected cell.
              It starts empty: every 3×3 box you complete gives you a hint.
            </Trans>
          </p>
          <p>
            <Trans>
              In the <b>1 vs 1 online challenge</b> two players fill the same grid at the same time, with no turns: a
              cell goes to whoever first writes the right number, and takes their colour. Mistakes and notes are each
              player's own, and the opponent can't see them. There are no hints, and {SUDOKU_DUEL_MAX_MISTAKES} mistakes
              are allowed at every difficulty.
            </Trans>
          </p>
          <RulesExample caption={t`The cells found by you and by your opponent, in two colours.`}>
            <MiniGrid cells={['1', 'a3', '2', 'b4', '5', '', 'a7', '8', 'b9']} />
          </RulesExample>
        </>
      }
      win={
        <>
          <p>{t`Alone, you win when every cell is right. The timer measures how long you take: the best time of each difficulty is saved as a record, to compare with other players on the Leaderboard page.`}</p>
          <p>{t`An interrupted game stays saved and can be continued later. Played alone, games give no leaderboard points, which are earned only with missions.`}</p>
          <p>
            <Trans>
              <b>1 vs 1 online challenge</b>: when the grid is complete, whoever found more cells wins (the same number
              is a draw), and whoever reaches mistake number {SUDOKU_DUEL_MAX_MISTAKES} loses at once. Like every online
              game, it awards points based on its length and counts for missions.
            </Trans>
          </p>
        </>
      }
    />
  );
}
