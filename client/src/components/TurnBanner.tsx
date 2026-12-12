import { useEffect, useRef, useState, type ReactNode } from 'react';

const DURATION = 1900;

interface Props {
  /** Giocatore di turno (null = nessuno, es. partita finita). */
  current: string | null;
  /**
   * Il giocatore che usa questo dispositivo. Se c'è, il messaggio compare solo
   * quando tocca a lui ("Tocca a te"); altrimenti a ogni cambio turno.
   */
  you?: string | null;
  name: (id: string) => string;
  /** Colore del giocatore di turno (valore CSS). */
  color: (id: string) => string;
  icon?: (id: string) => ReactNode;
  /** Ignora i cambi di turno finché è vero (es. durante il lancio del dado). */
  paused?: boolean;
}

interface Shown {
  key: number;
  label: string;
  color: string;
  icon: ReactNode;
}

/** Messaggio "Tocca a …" al centro dello schermo quando cambia il turno. */
export function TurnBanner({ current, you, name, color, icon, paused = false }: Props) {
  const [shown, setShown] = useState<Shown | null>(null);
  const last = useRef<string | null>(null);

  const trigger = you ? (current === you ? current : null) : current;

  useEffect(() => {
    if (paused || trigger === last.current) return;
    last.current = trigger;
    if (!trigger) return;
    setShown({
      key: Date.now(),
      label: trigger === you ? 'Tocca a te' : `Tocca a ${name(trigger)}`,
      color: color(trigger),
      icon: icon?.(trigger),
    });
  }, [trigger, paused, you, name, color, icon]);

  // Nasconde il messaggio dopo l'animazione (riparte se ne arriva uno nuovo).
  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(() => setShown(null), DURATION);
    return () => clearTimeout(t);
  }, [shown]);

  if (!shown) return null;
  return (
    // Copre la plancia: un tocco lo chiude senza arrivare al gioco sotto.
    <div
      className="turn-banner"
      key={shown.key}
      role="status"
      title="Tocca per chiudere"
      style={{ ['--turn-color' as string]: shown.color }}
      onClick={(e) => {
        e.stopPropagation();
        setShown(null);
      }}
    >
      <div className="turn-card">
        {shown.icon}
        <span>{shown.label}</span>
        <i className="turn-bar" />
      </div>
    </div>
  );
}
