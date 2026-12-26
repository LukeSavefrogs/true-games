import type { ReactNode, SVGProps } from 'react';

/**
 * Small drawings for the special squares, in the style of a printed board:
 * flat colors with a thin ink outline (no emoji, which look different on
 * every system). Each one is an <svg> on a 32×32 grid, sized by its props.
 */
type IconProps = SVGProps<SVGSVGElement>;

const INK = '#4a3b2c';

function Icon({ children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 32 32" stroke={INK} strokeWidth={0.9} strokeLinejoin="round" strokeLinecap="round" {...props}>
      {children}
    </svg>
  );
}

/** A white goose, walking to the right. */
export function GooseIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M13.5,24 L12.5,29 M18,24 L19,29" stroke="#e08a2a" strokeWidth={1.4} />
      <path d="M10.5,29.2 H14 M17.5,29.2 H21" stroke="#e08a2a" strokeWidth={1.4} />
      <path d="M5,16 L1.8,12.6 L6.6,13.8 Z" fill="#fff" />
      <path
        d="M5,17 C5,12.5 10,11.2 15,13 C18.5,14.3 21,14.8 22.5,13.8 L25.6,16.5 C24.6,22 19.5,25 13.5,24.6 C8.3,24.2 5,21.3 5,17 Z"
        fill="#fff"
      />
      <path d="M8.8,17.2 C12,15.2 17,16.2 19.2,19 C15.4,21 11.2,20.2 8.8,17.2 Z" fill="#dfe5e8" strokeWidth={0.6} />
      <path
        d="M21.2,15.4 C22.2,11.4 21,8.2 23,5.6 C24.4,3.9 27.2,4.3 27.6,6.6 L26.2,7.4 C25.2,9.6 25.8,12.6 25.4,16.6 Z"
        fill="#fff"
      />
      <path d="M27.3,5.9 L31,7.1 L27.1,8.3 Z" fill="#f29a2e" />
      <circle cx="25.5" cy="6.4" r="0.75" fill={INK} stroke="none" />
    </Icon>
  );
}

/** A stone arch bridge over the water. */
export function BridgeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M1,22 H31 V28 H1 Z" fill="#9fd3e6" stroke="none" />
      <path d="M2,25 q2.5,-1.6 5,0 t5,0 t5,0 t5,0 t5,0 t5,0" fill="none" stroke="#4f9cc0" strokeWidth={0.8} />
      <path d="M1.5,15.5 Q16,7 30.5,15.5 L30.5,22 L25.5,22 Q16,13 6.5,22 L1.5,22 Z" fill="#dcbf92" />
      <path d="M11,16.2 L11,18.4 M16,15 L16,17.2 M21,16.2 L21,18.4" stroke="#a8875a" />
      <path d="M2,12.6 Q16,4.2 30,12.6" fill="none" stroke="#8a5a32" strokeWidth={1.3} />
      <path
        d="M5,11.2 V14.4 M11,8.6 V11.8 M16,7.6 V10.8 M21,8.6 V11.8 M27,11.2 V14.4"
        stroke="#8a5a32"
        strokeWidth={1.1}
      />
    </Icon>
  );
}

/** A curved arrow: green forward, red backward. */
export function ArrowIcon({ back, ...props }: IconProps & { back?: boolean }) {
  const color = back ? '#d9534f' : '#3a9e68';
  return (
    <Icon {...props}>
      <g transform={back ? 'translate(32 0) scale(-1 1)' : undefined}>
        <path d="M4,23 C6,13 14,10 21,12.5" fill="none" stroke={INK} strokeWidth={5} />
        <path d="M4,23 C6,13 14,10 21,12.5" fill="none" stroke={color} strokeWidth={3.2} />
        <path d="M19,6.6 L28.6,13.6 L18.4,18.4 Z" fill={color} />
      </g>
    </Icon>
  );
}

/** A hedge maze seen from above. */
export function MazeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="3" width="26" height="26" rx="4" fill="#6fa85a" />
      <path
        d="M7,3.6 V7 H25 V25 H11 V11 H21 V21 H15 V15"
        fill="none"
        stroke="#f1e2b8"
        strokeWidth={2.4}
        strokeLinejoin="miter"
        strokeLinecap="butt"
      />
      <circle cx="17.2" cy="17.4" r="1.4" fill="#e0646a" />
    </Icon>
  );
}

/** A skull over crossed bones. */
export function SkullIcon(props: IconProps) {
  const bones = 'M4.5,22.5 L27.5,30 M27.5,22.5 L4.5,30';
  return (
    <Icon {...props}>
      <path d={bones} stroke={INK} strokeWidth={4.2} />
      <path d={bones} stroke="#f6f1e6" strokeWidth={2.4} />
      <path
        d="M16,3.5 C9,3.5 5,8.5 5,14 C5,17.8 6.8,20 9,21 L9,25.5 L23,25.5 L23,21 C25.2,20 27,17.8 27,14 C27,8.5 23,3.5 16,3.5 Z"
        fill="#f6f1e6"
      />
      <ellipse cx="11.6" cy="14.2" rx="3" ry="3.3" fill="#3b3148" stroke="none" />
      <ellipse cx="20.4" cy="14.2" rx="3" ry="3.3" fill="#3b3148" stroke="none" />
      <path d="M16,17.6 L14.6,20.4 H17.4 Z" fill="#3b3148" stroke="none" />
      <path d="M13,22.4 V25.5 M16,22.4 V25.5 M19,22.4 V25.5" strokeWidth={0.8} />
    </Icon>
  );
}

/** An inn: a little house with a red roof and a lit window. */
export function InnIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M21,6 H24.5 V12 H21 Z" fill="#b5a493" />
      <path d="M7,14 H25 V28.5 H7 Z" fill="#f3dfb8" />
      <path d="M3.5,15.5 L16,4.5 L28.5,15.5 Z" fill="#c8553d" />
      <path d="M14,20 H19 V28.5 H14 Z" fill="#8a5a32" />
      <path d="M8.6,17.4 H12.4 V21.2 H8.6 Z M10.5,17.4 V21.2 M8.6,19.3 H12.4" fill="#ffe08a" />
      <path d="M21,17.4 H24 V20.4 H21 Z" fill="#ffe08a" />
    </Icon>
  );
}

/** A stone prison tower with a barred window. */
export function PrisonIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9,10 H23 V29 H9 Z" fill="#bdb6ad" />
      <path d="M7.5,4.5 H11 V7.5 H14.2 V4.5 H17.8 V7.5 H21 V4.5 H24.5 V10.5 H7.5 Z" fill="#cfc8bf" />
      <path d="M12.5,14 H19.5 V22 H12.5 Z" fill="#3b3148" />
      <path d="M14.3,14 V22 M16,14 V22 M17.7,14 V22" stroke="#cfc8bf" strokeWidth={0.9} />
      <path d="M9,25.5 H13 M17,26.8 H23 M9,12.5 H11.5 M20,12.5 H23" stroke="#958c80" strokeWidth={0.7} />
    </Icon>
  );
}

/** A stone well with a little roof and a bucket. */
export function WellIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M9,20 V8.5 M23,20 V8.5" stroke="#8a5a32" strokeWidth={1.8} />
      <path d="M4.5,9.5 L16,3 L27.5,9.5 Z" fill="#c8553d" />
      <path d="M16,9.5 V13.6" strokeWidth={0.7} />
      <path d="M14.2,13.6 H17.8 L17.2,16.6 H14.8 Z" fill="#a8743f" />
      <path d="M6.5,20.5 V26.5 C6.5,29.5 25.5,29.5 25.5,26.5 V20.5 Z" fill="#cdbba2" />
      <ellipse cx="16" cy="20.5" rx="9.5" ry="3" fill="#4f84d4" />
      <path d="M10,24.6 V27.6 M16,25.2 V28.4 M22,24.6 V27.6" stroke="#9c8a72" strokeWidth={0.7} />
    </Icon>
  );
}

/** A wooden ladder (for the rules). */
export function LadderIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <g transform="rotate(18 16 16)">
        <path d="M10,2 V30 M22,2 V30" stroke={INK} strokeWidth={3.4} />
        <path d="M10,2 V30 M22,2 V30" stroke="#c08a52" strokeWidth={2} />
        <path d="M10,7 H22 M10,13 H22 M10,19 H22 M10,25 H22" stroke="#9a6b3c" strokeWidth={1.8} />
      </g>
    </Icon>
  );
}

/** A laurel branch; `flip` mirrors it for the right side. */
export function LaurelIcon({ flip, ...props }: IconProps & { flip?: boolean }) {
  const leaves: [number, number, number][] = [
    [9.5, 7, -30],
    [8, 12, -20],
    [8.2, 17, -5],
    [10, 21.6, 15],
    [13.4, 25.4, 35],
  ];
  return (
    <Icon {...props}>
      <g transform={flip ? 'translate(32 0) scale(-1 1)' : undefined}>
        <path d="M18,30 C10,26 6,17 10,3" fill="none" stroke="#5f8f4a" strokeWidth={1.2} />
        {leaves.map(([x, y, a], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
            <ellipse cx="-3" cy="0" rx="3.4" ry="1.6" fill="#7fb069" strokeWidth={0.6} />
            <ellipse cx="3" cy="0" rx="3.4" ry="1.6" fill="#94c27c" strokeWidth={0.6} />
          </g>
        ))}
      </g>
    </Icon>
  );
}
