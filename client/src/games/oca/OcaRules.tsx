import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { OCA_GOAL, OCA_SQUARES, OCA_WELL_TURNS, type OcaKind } from '@veroplay/shared';
import { Dices, Undo2 } from 'lucide-react';
import type { ComponentType, ReactNode, SVGProps } from 'react';
import Bridge from '~icons/noto/bridge-at-night';
import Bucket from '~icons/noto/bucket';
import Chains from '~icons/noto/chains';
import Cyclone from '~icons/noto/cyclone';
import Forward from '~icons/noto/fast-forward-button';
import Reverse from '~icons/noto/fast-reverse-button';
import Goose from '~icons/noto/goose';
import Inn from '~icons/noto/beer-mug';
import Ladder from '~icons/noto/ladder';
import Skull from '~icons/noto/skull';
import { RulesSections } from '../../components/RulesLayout';

/** Squares of a kind, e.g. "5, 9, 14". */
const squaresOf = (kind: OcaKind) =>
  Object.entries(OCA_SQUARES)
    .filter(([, sq]) => sq.kind === kind)
    .map(([n]) => n)
    .join(', ');

function Tile({ icon: Icon, children }: { icon: ComponentType<SVGProps<SVGSVGElement>>; children: ReactNode }) {
  return (
    <li>
      <Icon width={26} height={26} className="oca-icon" aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

export function OcaRules() {
  const goal = OCA_GOAL;
  const geese = squaresOf('oca');
  const ladders = Object.entries(OCA_SQUARES)
    .flatMap(([n, sq]) => (sq.kind === 'scala' && sq.to > Number(n) ? [`${n}↔${sq.to}`] : []))
    .join(', ');
  const well = OCA_WELL_TURNS;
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
                <Trans>Per arrivare serve il numero <b>esatto</b>: i passi in più li fai all'indietro, rimbalzando dall'arrivo.</Trans>
              </span>
            </li>
            <Tile icon={Goose}>
              <Trans>
                <b>Oca</b> ({geese}): avanzi di nuovo dello stesso numero, raddoppiando il lancio.
              </Trans>
            </Tile>
            <Tile icon={Ladder}>
              <Trans>
                <b>Scala</b> ({ladders}): ai piedi sali subito in cima, ma se ti fermi in cima scendi giù.
              </Trans>
            </Tile>
            <Tile icon={Bridge}>
              <Trans><b>Ponte</b>: passi il fiume e vai avanti fino alla casella indicata.</Trans>
            </Tile>
            <Tile icon={Forward}>
              <Trans><b>Avanti</b>: vai alla casella indicata dalla freccia.</Trans>
            </Tile>
            <Tile icon={Reverse}>
              <Trans><b>Indietro</b>: torni alla casella indicata dalla freccia.</Trans>
            </Tile>
            <Tile icon={Cyclone}>
              <Trans><b>Labirinto</b>: ti perdi e torni indietro.</Trans>
            </Tile>
            <Tile icon={Skull}>
              <Trans><b>Scheletro</b>: ricominci dalla casella 1.</Trans>
            </Tile>
            <Tile icon={Inn}>
              <Trans><b>Locanda</b>: resti fermo 1 turno.</Trans>
            </Tile>
            <Tile icon={Chains}>
              <Trans><b>Prigione</b>: resti fermo 2 turni.</Trans>
            </Tile>
            <Tile icon={Bucket}>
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
      win={<p>{t`Vince chi arriva per primo esattamente sulla casella ${goal}. Non ci sono punti: conta solo arrivare.`}</p>}
    />
  );
}
