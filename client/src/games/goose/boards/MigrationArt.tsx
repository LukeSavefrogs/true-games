import { DressedGoose, Drawing, type DrawingProps, Palm, Waves } from './drawing';

/*
 * The Great Migration: from the snow to the lagoon. The colours of the
 * landscape are in boards.css, for the dark theme too.
 */

/** A goose in flight. */
const Fly = ({ body = '#fff' }: { body?: string }) => (
  <>
    <path d="M3 19l5-2c3-2 8-2 12-1l7-3 3.5 1.5-3 1.5c-3 3-7 5-12 5-4 0-7-1-9.5-2z" fill={body} />
    <path d="M12 17C10 11 6 7 3 5c7 0 14 4 16 11z" fill="#c9d6dd" />
    <path d="M28 13.5l3.3 1.3-3.3.9z" fill="#f29a2e" />
  </>
);

/** Three geese in flight. */
export const Flock = (props: DrawingProps) => (
  <Drawing {...props}>
    <g transform="translate(11 0) scale(.62)">
      <Fly />
    </g>
    <g transform="translate(0 7) scale(.58)">
      <Fly />
    </g>
    <g transform="translate(12 14) scale(.58)">
      <Fly />
    </g>
  </Drawing>
);

/** Gusts of wind. */
export const Wind = (props: DrawingProps) => (
  <Drawing {...props}>
    <path
      d="M3 12h16a4.5 4.5 0 1 0-4.5-4.5M3 17h23a4 4 0 1 1-4 4M3 22h12a3.5 3.5 0 1 1-3.5 3.5"
      stroke="#2b7fa8"
      strokeWidth="2.8"
    />
  </Drawing>
);

/** A goose with its trail. */
export const Slipstream = (props: DrawingProps) => (
  <Drawing {...props}>
    <g transform="translate(9 1) scale(.7)">
      <Fly />
    </g>
    <g stroke="currentColor" strokeWidth="1" strokeLinejoin="round" strokeLinecap="round" fill="none">
      <path d="M3 26c5 1 8-1 10-5M8 29c6 0 10-3 12-8" stroke="#2b7fa8" strokeWidth="2" strokeDasharray="3 3" />
    </g>
  </Drawing>
);

/** A nest with two eggs. */
export const Nest = (props: DrawingProps) => (
  <Drawing {...props}>
    <ellipse cx="11.5" cy="14" rx="4" ry="5.3" fill="#fffbef" />
    <ellipse cx="20" cy="13.5" rx="4" ry="5.3" fill="#e6f1ea" />
    <path d="M3 16c4 3 22 3 26 0-1 8-6 12-13 12S4 24 3 16z" fill="#b57a42" />
    <path d="M6 20c5 3 14 3 20 0M8 24c5 2 11 2 16 0M10 18l5 8M21 18l-5 8" stroke="#6f4522" />
  </Drawing>
);

/** A block of ice. */
export const Ice = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M5 8l22-3 2 20-18 4L3 22z" fill="#bfe8f7" />
    <path d="M5 8l8 6 14-9M13 14l-2 15" stroke="#6fb3cf" />
    <path d="M16 17l8 6M24 17l-8 6M20 15v10" stroke="#fff" strokeWidth="1.8" />
  </Drawing>
);

/** A cloud over the mist. */
export const Fog = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M9 18a6 6 0 0 1 1-11.5A7.5 7.5 0 0 1 24 9a5 5 0 0 1 0 9z" fill="#e9edf0" />
    <path d="M4 22h17M10 26h18M5 30h12" stroke="#8b99a3" strokeWidth="2.4" />
  </Drawing>
);

/** A cloud with a lightning bolt. */
export const Storm = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M9 17a6 6 0 0 1 1-11.5A7.5 7.5 0 0 1 24 8a5 5 0 0 1 0 9z" fill="#7787a0" />
    <path d="M18 14l-6 8h5l-3 8 9-11h-5l3-5z" fill="#ffd23f" />
    <path d="M7 21l-2 4M26 21l-2 4" stroke="#2b7fa8" strokeWidth="1.8" />
  </Drawing>
);

/** The face of a fox. */
export const Fox = (props: DrawingProps) => (
  <Drawing {...props}>
    <path d="M4 4l7 5h10l7-5-1 14-11 11L5 18z" fill="#e8792f" />
    <path d="M5.5 17l7 2 3.5 9.5zM26.5 17l-7 2-3.5 9.5z" fill="#fff" strokeWidth=".6" />
    <path d="M6.5 7.5l3.5 3M25.5 7.5l-3.5 3" />
    <circle cx="11.5" cy="15" r="1.3" fill="currentColor" />
    <circle cx="20.5" cy="15" r="1.3" fill="currentColor" />
    <path d="M14 26.5h4l-2 2.5z" fill="currentColor" />
  </Drawing>
);

/** A cracked compass. */
export const Compass = (props: DrawingProps) => (
  <Drawing {...props}>
    <circle cx="16" cy="17" r="12" fill="#d9a441" />
    <circle cx="16" cy="17" r="9" fill="#fffaf0" />
    <path d="M21 10l-3 9-4-3z" fill="#d8493c" />
    <path d="M11 24l3-8 4 3z" fill="#5b6b7a" />
    <path d="M8 13l5 2-2 3 5 2" stroke="currentColor" strokeWidth="1.2" />
    <path d="M14 4h4v2h-4z" fill="#d9a441" />
  </Drawing>
);

/** Two geese side by side. */
export const Formation = (props: DrawingProps) => (
  <Drawing {...props}>
    <g transform="translate(9 0) scale(.72)">
      <Fly />
    </g>
    <g transform="translate(-1 11) scale(.72)">
      <Fly body="#ffe3a8" />
    </g>
  </Drawing>
);

const TREES = ['#d9662f', '#e89a2e', '#b9472c'];
/** A strip of land with a wavy top, down to the bottom of the board. */
const land = (y: number) => `M0 ${y}q38-9 75 0t75 0 75 0 75 0V420H0z`;

const Mountain = ({ x, w, h, fill }: { x: number; w: number; h: number; fill: string }) => (
  <g transform={`translate(${x} 74)`}>
    <path d={`M0 0L${w / 2} ${-h}L${w} 0z`} fill={fill} />
    <path
      d={`M${w / 2} ${-h}l${w * 0.14} ${h * 0.28}l${-w * 0.08} ${-h * 0.04}l${-w * 0.06} ${h * 0.1}l${-w * 0.07} ${-h * 0.1}l${-w * 0.07} ${h * 0.04}z`}
      fill="var(--gm-snow)"
    />
  </g>
);

const Tree = ({ x, y, fill }: { x: number; y: number; fill: string }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-.8 0h1.6v-5h-1.6z" fill="#6b4a2f" />
    <circle cy="-8" r="5.2" fill={fill} />
  </g>
);

const House = ({ x, roof, s = 1 }: { x: number; roof: string; s?: number }) => (
  <g transform={`translate(${x} 181) scale(${s})`}>
    <path d="M-6 0v-8H6v8z" fill="#fff3dc" />
    <path d="M-8-8L0-15l8 7z" fill={roof} />
    <path d="M-1.5 0v-5h3v5z" fill="#5a4030" />
  </g>
);

export const MigrationScene = () => (
  <>
    <rect width="300" height="420" fill="var(--gm-sky)" />
    <Mountain x={28} w={52} h={24} fill="var(--gm-peak)" />
    <Mountain x={68} w={46} h={19} fill="var(--gm-far)" />
    <Mountain x={104} w={60} h={24} fill="var(--gm-peak)" />
    <Mountain x={158} w={44} h={18} fill="var(--gm-far)" />
    <Mountain x={196} w={52} h={23} fill="var(--gm-peak)" />
    <path d={land(70)} fill="var(--gm-snow)" />
    {[60, 98, 150, 190, 240].map((x) => (
      <path key={x} transform={`translate(${x} 76)`} d="M0-16l5 7H2.5l4 6.5h-13l4-6.500H-5z" fill="#4d8577" />
    ))}
    <path d={land(112)} fill="var(--gm-autumn)" />
    {[60, 78, 96, 140, 158, 200, 216, 234].map((x, i) => (
      <Tree key={x} x={x} y={127} fill={TREES[i % 3]} />
    ))}
    <path d={land(166)} fill="var(--gm-fields)" />
    <House x={70} roof="#c8553d" s={1.1} />
    <House x={88} roof="#a8452f" s={0.85} />
    <Tree x={112} y={180} fill="#5d9a4b" />
    <House x={170} roof="#c8553d" />
    <Tree x={192} y={180} fill="#5d9a4b" />
    <Tree x={206} y={180} fill="#77ad54" />
    <path d={land(220)} fill="var(--gm-coast)" />
    <g transform="translate(150 229)">
      <path d="M-11-3h22l-4 5H-7z" fill="#c8553d" />
      <path d="M0-17v13h9zM-1-15v11h-7z" fill="#fff" />
    </g>
    <path d={land(274)} fill="var(--gm-sea)" />
    <path
      transform="translate(160 281) scale(.85)"
      d="M-14 0c2-9 16-10 20-2l5-5 1 5 4 1-6 3c-6 4-20 4-24-2z"
      fill="var(--gm-whale)"
    />
    <Waves
      at={[
        [60, 225],
        [110, 225],
        [190, 225],
        [235, 225],
        [70, 278],
        [100, 278],
        [210, 278],
      ]}
      stroke="var(--gm-foam)"
    />
    <path d={land(328)} fill="var(--gm-sand)" />
    <Palm x={24} y={414} s={1.3} />
    <Palm x={66} y={412} s={1.7} />
    {[
      [170, 5],
      [184, 8],
      [156, 8],
      [198, 11],
      [142, 11],
    ].map(([x, y]) => (
      <path
        key={x}
        transform={`translate(${x} ${y}) scale(.8)`}
        d="M-6-2c3-1 5 0 6 2 1-2 3-3 6-2-3 0-5 2-6 4-1-2-3-4-6-4z"
        fill="#fff"
      />
    ))}
  </>
);

/** The lagoon where the journey ends. */
export const MigrationGoal = () => (
  <>
    <ellipse cx="201" cy="366" rx="92" ry="47" fill="var(--gm-shore)" />
    <ellipse cx="201" cy="366" rx="86" ry="42" fill="var(--gm-lagoon)" />
    <ellipse cx="201" cy="370" rx="66" ry="29" fill="var(--gm-shallow)" />
    <Waves
      at={[
        [142, 372],
        [244, 378],
      ]}
      stroke="var(--gm-foam)"
    />
    <Palm x={282} y={352} s={1.9} />
    <DressedGoose x="160" y="328" width="62" height="62">
      <path d="M21.5 11.5c1.5 1 3 1 4.3.2l.2 2c-1.5 1-3.2 1-4.6 0zM22 13l-2.5 5 2.5.4L24 14" fill="#d8493c" />
    </DressedGoose>
  </>
);
