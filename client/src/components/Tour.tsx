import { ph, t } from '@lingui/core/macro';
import type { Driver, DriveStep } from 'driver.js';
import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { reducedMotion } from '../audio';
import './tour.css';

/** State of a link to `/games` that starts the tour there. */
export const TOUR_STATE = { tour: true };

interface TourStep {
  path: string;
  element: string;
  title: string;
  description: string;
}

const tourSteps = (): TourStep[] => [
  {
    path: '/games',
    element: '.section-card.all',
    title: t`I giochi`,
    description: t`Si parte da qui: scegli una categoria, oppure apri tutti i giochi.`,
  },
  {
    path: '/games',
    element: '.section-modes',
    title: t`Maratona e Torneo`,
    description: t`Più giochi di fila con gli amici, oppure un torneo a eliminazione.`,
  },
  {
    path: '/games/all',
    element: '.catalog-filters',
    title: t`Trova un gioco`,
    description: t`Cercalo per nome o filtra per numero di giocatori. Con la stella su un gioco lo metti tra i preferiti.`,
  },
  {
    path: '/game/tris',
    element: '.game-play > :last-child',
    title: t`Gioca con gli amici`,
    description: t`Nella pagina di un gioco crea una stanza e invita gli amici, oppure entra con il codice che ti hanno dato. Molti giochi hanno anche partite offline o contro la CPU.`,
  },
  {
    path: '/games',
    element: '.topbar a[href="/leaderboard"]',
    title: t`La classifica`,
    description: t`Le partite online danno punti: qui vedi la tua posizione, anche solo tra gli amici.`,
  },
  {
    path: '/games',
    element: '.account-toggle',
    title: t`Il tuo menu`,
    description: t`Profilo, amici, novità, lingua e tema sono qui. Da qui puoi anche rivedere questo tutorial.`,
  },
];

/** Tour of the site, a step at a time over its real pages. Starts on a navigation with `TOUR_STATE`. */
export function Tour() {
  const { pathname, state, key } = useLocation();
  const navigate = useNavigate();
  const tour = useRef<Driver | null>(null);
  /** Page of the current step. */
  const page = useRef('');
  const started = useRef('');

  // Leaving the tour's page another way (e.g. the back button) ends it.
  useEffect(() => {
    if (pathname !== page.current) tour.current?.destroy();
  }, [pathname]);

  const asked = (state as { tour?: unknown } | null)?.tour === true;
  // biome-ignore lint/correctness/useExhaustiveDependencies: once per navigation
  useEffect(() => {
    if (!asked || started.current === key) return;
    started.current = key;
    // Not again when the page is reloaded.
    void navigate(pathname, { replace: true, state: null });
    void start().catch((e) => console.error('Tour failed to start', e));
  }, [asked, key]);

  async function start() {
    page.current = '/games';
    const [{ driver }] = await Promise.all([import('driver.js'), import('driver.js/dist/driver.css')]);
    if (window.location.pathname !== page.current) return; // left meanwhile
    const steps = tourSteps();
    const move = (by: 1 | -1) => {
      const d = tour.current;
      if (!d) return;
      const next = steps[(d.getActiveIndex() ?? 0) + by];
      if (next && next.path !== page.current) {
        page.current = next.path;
        void navigate(next.path, { replace: true });
      }
      if (by === 1) d.moveNext();
      else d.movePrevious();
    };
    tour.current = driver({
      steps: steps.map(({ element, title, description }): DriveStep => ({ element, popover: { title, description } })),
      animate: !reducedMotion(),
      // The next page may still be opening; without the element the text shows in the middle.
      waitForElement: 3000,
      disableActiveInteraction: true,
      // A tap outside by mistake doesn't end it: there is the X.
      overlayClickBehavior: 'none',
      overlayColor: '#1c1929',
      stageRadius: 14,
      stagePadding: 6,
      showProgress: true,
      progressText: t`${ph({ current: '{{current}}' })} di ${ph({ total: '{{total}}' })}`,
      nextBtnText: t`Avanti`,
      prevBtnText: t`Indietro`,
      doneBtnText: t`Fine`,
      closeBtnLabel: t`Chiudi`,
      popoverClass: 'tour',
      onNextClick: () => move(1),
      onPrevClick: () => move(-1),
      onDestroyed: () => {
        tour.current = null;
      },
    });
    tour.current.drive();
  }

  return null;
}
