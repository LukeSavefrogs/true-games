import { t } from '@lingui/core/macro';
import { Trans } from '@lingui/react/macro';
import { HABANERO_BIG_TABLE, HABANERO_HAND, HABANERO_PEEK, type HabaneroKind } from '@veroplay/shared';
import { RulesArrow, RulesExample, RulesSections } from '../../components/RulesLayout';
import { tr } from '../../i18n';
import { CardBack, CardFace, CARDS } from './HabaneroCard';
import './habanero.css';

const ACTIONS: HabaneroKind[] = [
  'digiuno',
  'assaggia',
  'sbirciata',
  'impiattamento',
  'raschia',
  'rimescola',
  'ruba',
  'sputa',
];
/** Only in the deck with many players. */
const BIG_TABLE_ACTIONS: HabaneroKind[] = ['fiamma', 'mano', 'spicchio'];

export function HabaneroRules() {
  const hand = HABANERO_HAND;
  const peek = HABANERO_PEEK;
  const many = HABANERO_BIG_TABLE;
  return (
    <RulesSections
      goal={
        <p>{t`Restare l’ultimo in gioco, senza mai pescare un Habanero quando non hai più latte per spegnerlo.`}</p>
      }
      play={
        <>
          <p>
            <Trans>
              Si gioca da 2 a 6. Ognuno riceve {hand} carte e un <b>Bicchiere di Latte</b>; nel mazzo si mescolano un
              altro Bicchiere di Latte e tanti<b> Habanero</b> quanti sono i giocatori meno uno.
            </Trans>
          </p>
          <p>
            <Trans>
              Al tuo turno puoi giocare <b>quante carte azione vuoi</b> (anche nessuna), poi chiudi il turno{' '}
              <b>pescando</b> la carta in cima al mazzo.
            </Trans>
          </p>
          <RulesExample
            className="hb-area hb-rules-cards"
            caption={t`Peschi un Habanero: il latte ti salva e lo rimetti nel mazzo dove vuoi, di nascosto.`}
          >
            <CardBack />
            <RulesArrow />
            <CardFace kind="habanero" compact />
            <RulesArrow />
            <CardFace kind="latte" compact />
          </RulesExample>
          <p>
            <Trans>
              Se peschi un Habanero e non hai un Bicchiere di Latte, sei <b>fuori</b>. Se ce l’hai, lo scarti e rimetti
              l’Habanero nel mazzo nel punto che scegli (solo tu sai dove).
            </Trans>
          </p>
          <ul className="hb-rules-list hb-area">
            {ACTIONS.map((kind) => (
              <li key={kind}>
                <span className="hb-rules-cards">
                  <CardFace kind={kind} compact />
                </span>
                <span>
                  <b>{tr(CARDS[kind].name)}</b>: {tr(CARDS[kind].text)}
                  {kind === 'sbirciata' && ` ${t`Le vedi solo tu, nello stesso ordine (${peek} carte).`}`}
                  {kind === 'assaggia' && ` ${t`Se l’avevi subito, i turni si sommano: chi segue ne gioca 2 in più.`}`}
                  {kind === 'sputa' &&
                    ` ${t`Si gioca anche fuori dal tuo turno, nei 3 secondi dopo la carta: se tutti gli altri la lasciano passare, fa effetto subito. Uno Sputa annulla anche un altro Sputa e fa ripartire i 3 secondi. Non ferma Habanero e Latte.`}`}
                </span>
              </li>
            ))}
          </ul>
          <p>
            <Trans>
              Da <b>{many} giocatori in su</b> il mazzo è più grande e ha anche tre carte nuove:
            </Trans>
          </p>
          <ul className="hb-rules-list hb-area">
            {BIG_TABLE_ACTIONS.map((kind) => (
              <li key={kind}>
                <span className="hb-rules-cards">
                  <CardFace kind={kind} compact />
                </span>
                <span>
                  <b>{tr(CARDS[kind].name)}</b>: {tr(CARDS[kind].text)}
                  {kind === 'fiamma' &&
                    ` ${t`Chi la riceve può pescare, annullarla con uno Sputa o rilanciare con un’altra Fiamma Alta: sceglie un altro giocatore, che deve pescare 2 carte in più. Se il rilancio viene annullato, la fiamma torna a chi ha rilanciato.`}`}
                  {kind === 'mano' && ` ${t`Se non ce l’ha, non succede nulla.`}`}
                  {kind === 'spicchio' && ` ${t`Le carte scartate non hanno effetto.`}`}
                </span>
              </li>
            ))}
          </ul>
        </>
      }
      win={
        <p>
          {t`Ogni Habanero pescato senza latte elimina un giocatore: quando ne resta uno solo, ha vinto. Contare le carte giocate e sbirciare il mazzo al momento giusto fa la differenza!`}
        </p>
      }
    />
  );
}
