import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { GOOSE_GOAL, GOOSE_SQUARES, GOOSE_WELL_TURNS, type GooseKind } from '@veroplay/shared';
import { Dices, Undo2 } from 'lucide-react';
import type { ComponentType, ReactNode, SVGProps } from 'react';
import {
  ArrowIcon,
  BridgeIcon,
  GooseIcon,
  InnIcon,
  LadderIcon,
  MazeIcon,
  PrisonIcon,
  SkullIcon,
  WellIcon,
} from './GooseIcons';
import { RulesSections } from '../../components/RulesLayout';

const BackIcon = (props: SVGProps<SVGSVGElement>) => <ArrowIcon back {...props} />;

/** Squares of a kind, e.g. "5, 9, 14". */
const squaresOf = (kind: GooseKind) =>
  Object.entries(GOOSE_SQUARES)
    .filter(([, sq]) => sq.kind === kind)
    .map(([n]) => n)
    .join(', ');

function Tile({ icon: Icon, children }: { icon: ComponentType<SVGProps<SVGSVGElement>>; children: ReactNode }) {
  return (
    <li>
      <Icon width={26} height={26} aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

export function GooseRules() {
  const goal = GOOSE_GOAL;
  const geese = squaresOf('goose');
  const ladders = Object.entries(GOOSE_SQUARES)
    .flatMap(([n, sq]) => (sq.kind === 'ladder' && sq.to > Number(n) ? [`${n}↔${sq.to}`] : []))
    .join(', ');
  const well = GOOSE_WELL_TURNS;
  return (
    <RulesSections
      goal={<p>{t`Arrivare per primo alla casella ${goal}, in fondo al percorso a spirale.`}</p>}
      play={
        <>
          <p>
            {t`Si gioca da 2 a 4, ognuno con la sua pedina. A turno lanci i due dadi e avanzi di tante caselle quanto è la loro somma. Alcune caselle hanno un effetto:`}
          </p>
          <ul className="rules-tiles">
            <li>
              <Dices size={26} />
              <span>
                <Trans>
                  Per arrivare serve il numero <b>esatto</b>: i passi in più li fai all'indietro, rimbalzando
                  dall'arrivo.
                </Trans>
              </span>
            </li>
            <Tile icon={GooseIcon}>
              <Trans>
                <b>Oca</b> ({geese}): avanzi di nuovo dello stesso numero, raddoppiando il lancio.
              </Trans>
            </Tile>
            <Tile icon={LadderIcon}>
              <Trans>
                <b>Scala</b> ({ladders}): ai piedi sali subito in cima, ma se ti fermi in cima scendi giù.
              </Trans>
            </Tile>
            <Tile icon={BridgeIcon}>
              <Trans>
                <b>Ponte</b>: passi il fiume e vai avanti fino alla casella indicata.
              </Trans>
            </Tile>
            <Tile icon={ArrowIcon}>
              <Trans>
                <b>Avanti</b>: vai alla casella indicata dalla freccia.
              </Trans>
            </Tile>
            <Tile icon={BackIcon}>
              <Trans>
                <b>Indietro</b>: torni alla casella indicata dalla freccia.
              </Trans>
            </Tile>
            <Tile icon={MazeIcon}>
              <Trans>
                <b>Labirinto</b>: ti perdi e torni indietro.
              </Trans>
            </Tile>
            <Tile icon={SkullIcon}>
              <Trans>
                <b>Scheletro</b>: ricominci dalla casella 1.
              </Trans>
            </Tile>
            <Tile icon={InnIcon}>
              <Trans>
                <b>Locanda</b>: resti fermo 1 turno.
              </Trans>
            </Tile>
            <Tile icon={PrisonIcon}>
              <Trans>
                <b>Prigione</b>: resti fermo 2 turni.
              </Trans>
            </Tile>
            <Tile icon={WellIcon}>
              <Trans>
                <b>Pozzo</b>: resti fermo finché un altro giocatore non ci cade e ti libera, al massimo {well} turni.
              </Trans>
            </Tile>
            <li>
              <Undo2 size={26} />
              <span>{t`Chi deve stare fermo salta il turno: i dadi passano al giocatore dopo.`}</span>
            </li>
          </ul>
          <p>{t`Gli effetti valgono anche quando ci arrivi con un'oca o rimbalzando.`}</p>
        </>
      }
      win={
        <p>{t`Vince chi arriva per primo esattamente sulla casella ${goal}. Non ci sono punti: conta solo arrivare.`}</p>
      }
    />
  );
}
