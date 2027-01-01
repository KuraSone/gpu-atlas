import { sections } from '../catalog/sections'

// The picture in the banner of every page, drawn on one slanted board in one set of colours.
const series = (n: number) => Array.from({ length: n }, (_, i) => i)
const mint = '#6aeec2'

/** A slab that lies on the board. Its front side is as high as `depth`. */
function Slab({
  x = 0,
  y = 0,
  w,
  h,
  depth,
  top = 'url(#shell)',
  front = '#0b1519',
  edge = '#718087',
  r = 4,
}: {
  x?: number
  y?: number
  w: number
  h: number
  depth: number
  top?: string
  front?: string
  edge?: string
  r?: number
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height={h + depth} rx={r} fill={front} />
      <rect width={w} height={h} rx={r} fill={top} stroke={edge} />
    </g>
  )
}

const Fan = ({ x, y, size = 1 }: { x: number; y: number; size?: number }) => (
  <g transform={`translate(${x} ${y}) scale(${size})`}>
    <use className="fan" href="#fan" />
  </g>
)

const Bolts = ({ xs, ys }: { xs: number[]; ys: number[] }) =>
  xs.flatMap((x) =>
    ys.map((y) => <circle key={x + '-' + y} cx={x} cy={y} r="3" stroke="#849397" fill="#0d1719" />),
  )

const Contacts = ({ x, y, n }: { x: number; y: number; n: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <rect width={n * 4.1} height="11" fill="#cca153" />
    <path
      d={series(n)
        .map((i) => `M${2 + i * 4.1} 1v10`)
        .join('')}
      stroke="#805c27"
    />
  </g>
)

/** An accelerator module: two dies between stacks of memory. */
const Accelerator = () => (
  <>
    <Slab w={410} h={150} depth={18} top="#15352f" front="#0a1a18" edge="#3c6b60" r={8} />
    <path d="M150 159H385" stroke={mint} strokeWidth="3" />
    <Contacts x={18} y={163} n={30} />
    {[14, 330].map((x) =>
      series(15).map((i) => (
        <Slab
          key={x + '-' + i}
          x={x + (i % 3) * 23}
          y={14 + Math.floor(i / 3) * 25}
          w={18}
          h={15}
          depth={4}
          top="url(#steel)"
          r={2}
        />
      )),
    )}
    <Slab x={92} y={10} w={226} h={122} depth={7} top="url(#shell)" edge="#8b979c" r={5} />
    {[102, 276].map((x) =>
      series(4).map((i) => (
        <Slab key={x + '-' + i} x={x} y={18 + i * 27} w={32} h={20} depth={4} top="url(#hub)" r={2} />
      )),
    )}
    {[143, 207].map((x) => (
      <g key={x}>
        <Slab x={x} y={19} w={60} h={99} depth={5} top="url(#die)" edge="#9fb0b6" r={2} />
        <path d={`M${x + 8} 19L${x + 36} 19L${x + 8} 78Z`} fill="#fff" opacity=".1" />
      </g>
    ))}
    <path d="M203 24V116" stroke={mint} strokeWidth="2.5" />
    <Bolts xs={[9, 401]} ys={[9, 141]} />
  </>
)

/** A card with three fans. */
const GamingCard = () => (
  <>
    <path d="M0 8L9 0H400L410 10V160L399 176H11L0 165Z" fill="#0b1519" />
    <path d="M8 141H404V167H8Z" fill="url(#shell)" />
    {series(92).map((i) => (
      <path key={i} d={'M' + (19 + i * 4.1) + ' 144v21'} stroke="#566265" strokeWidth="1.2" />
    ))}
    <path d="M19 172H201V184H96V177H90V184H19Z" fill="#cca153" />
    {series(43).map((i) => (
      <path key={i} d={'M' + (22 + i * 4.1) + ' 174v10'} stroke="#805c27" />
    ))}
    <path d="M16 144H390V152H16" fill="#202d32" />
    <path d="M140 145H380L374 148H149Z" fill="#5af6b7" />
    <path d="M-8 -2H3V176H-11V42H-24V33H-8Z" fill="url(#steel)" stroke="#718087" />
    <path
      d="M0 12L12 0H397L410 13V131L397 144H13L0 130Z"
      fill="url(#steel)"
      stroke="#80898b"
      strokeWidth="2"
    />
    <path d="M6 16L17 5H392L405 17V125L393 139H16L6 127Z" fill="url(#shell)" />
    {[0, 132].map((i) => (
      <g key={i} transform={'translate(' + i + ' 0)'}>
        <path d="M101 5H172L153 27L131 103L102 139H58L111 89L126 35Z" fill="url(#steel)" opacity=".9" />
        <path d="M136 5H151L122 67L119 57Z" fill="#6aeec2" />
      </g>
    ))}
    {[73, 205, 337].map((x) => (
      <Fan key={x} x={x} y={72} />
    ))}
    {[14, 395].flatMap((x) =>
      [16, 127].map((y) => <circle key={x + '-' + y} cx={x} cy={y} r="3" stroke="#849397" fill="#0d1719" />),
    )}
  </>
)

/** Cards of several kinds on a pile, as in a library. */
const Pile = () => (
  <g transform="translate(46 2) scale(0.8)">
    <g transform="translate(-34 82)">
      <Slab w={410} h={112} depth={16} top="#15352f" front="#0a1a18" edge="#3c6b60" />
      <Contacts x={24} y={127} n={40} />
    </g>
    <g transform="translate(-8 41)">
      <Slab w={410} h={112} depth={18} top="url(#silver)" front="#7f8c92" edge="#c3ccd0" />
      <path d="M150 121H392" stroke="#5b8def" strokeWidth="4" />
    </g>
    <g transform="translate(18 0)">
      <Slab w={410} h={112} depth={20} top="url(#steel)" edge="#80898b" r={7} />
      <Slab x={10} y={9} w={270} h={94} depth={0} top="url(#shell)" edge="#3b474e" />
      <path
        d={series(17)
          .map((i) => `M${30 + i * 14} 24V88`)
          .join('')}
        stroke="#5d6b72"
        strokeWidth="3"
      />
      <path d="M160 122H394" stroke={mint} strokeWidth="4" />
      <Fan x={342} y={56} size={0.84} />
    </g>
  </g>
)

/** A bare chip with its rows of units. */
const Die = () => (
  <>
    <Slab x={38} y={-6} w={334} h={160} depth={10} top="#17413a" front="#0a1a18" edge="#4b8073" r={6} />
    <path
      d={series(38)
        .map((i) => `M${48 + i * 8.5} 1v6M${48 + i * 8.5} 141v6`)
        .join('')}
      stroke="#cca153"
      strokeWidth="4"
    />
    <Slab x={74} y={14} w={262} h={118} depth={6} top="url(#die)" edge="#a9babf" r={2} />
    {series(4).map((row) =>
      series(8).map((i) => (
        <g key={row + '-' + i} transform={`translate(${94 + i * 28.2} ${20 + row * 27 + (row > 1 ? 5 : 0)})`}>
          <rect width="25" height="21" fill="url(#blade)" stroke="#6d7d84" strokeWidth=".7" />
          <path d="M4 7H21M4 14H21M12.5 2V19" stroke="#91a4ab" strokeWidth=".8" opacity=".7" />
          {(row * 3 + i * 5) % 7 === 0 && <rect width="25" height="21" fill={mint} opacity=".8" />}
        </g>
      )),
    )}
    <path d="M94 73H317" stroke={mint} strokeWidth="4" opacity=".85" />
    <path
      d={series(9)
        .map((i) => `M79 ${20 + i * 12}h9M322 ${20 + i * 12}h9`)
        .join('')}
      stroke="#81959c"
      strokeWidth="6"
    />
  </>
)

/** Two cards side by side, a dark and a bright one. */
const Pair = () => (
  <>
    {[
      { at: 'translate(-34 34)', top: 'url(#shell)', front: '#0b1519', light: mint },
      { at: 'translate(210 20)', top: 'url(#silver)', front: '#7f8c92', light: '#5b8def' },
    ].map(({ at, top, front, light }) => (
      <g key={at} transform={at}>
        <Slab w={228} h={112} depth={24} top="url(#steel)" front={front} edge="#80898b" r={8} />
        <Slab x={5} y={5} w={218} h={102} depth={0} top={top} edge="#56646b" r={6} />
        <path d="M104 5H124L133 107H95Z" fill={light} opacity=".85" />
        <path d="M70 124H214" stroke={light} strokeWidth="4" />
        <Fan x={55} y={56} size={0.8} />
        <Fan x={173} y={56} size={0.8} />
      </g>
    ))}
  </>
)

const pictures = {
  [sections.compute]: Accelerator,
  [sections.games]: GamingCard,
  [sections.library]: Pile,
  [sections.dies]: Die,
  [sections.compare]: Pair,
}

export default function HeroArt({ page }: { page: number }) {
  const Picture = pictures[page as keyof typeof pictures]
  return (
    <svg className="gpu" viewBox="0 0 540 180" aria-hidden="true">
      <defs>
        {[
          ['steel', '#64717a', '#17232b', '#414c54'],
          ['shell', '#303d45', '#0d161c', '#39434a'],
          ['blade', '#536068', '#212b32', '#131e24'],
          ['die', '#5d7480', '#1d2c36', '#3c525e'],
          ['silver', '#e6ebed', '#b4bfc4', '#d3dadd'],
          ['hub', '#455159', '#121a21', '#303c46'],
        ].map(([id, a, b, c]) => (
          <linearGradient id={id} key={id} x2=".6" y2="1">
            <stop stopColor={a} />
            <stop offset=".57" stopColor={b} />
            <stop offset="1" stopColor={c} />
          </linearGradient>
        ))}
        <g id="fan">
          <circle r="58" fill="url(#steel)" stroke="#778388" />
          <circle r="54" fill="#091115" stroke="#101920" strokeWidth="3" />
          {series(13).map((i) => (
            <path
              key={i}
              transform={'rotate(' + (i * 360) / 13 + ')'}
              d="M-6 -14Q-19 -32 -7 -51Q3 -54 15 -50Q-3 -36 3 -13Z"
              fill="url(#blade)"
              stroke="#556068"
              strokeWidth=".55"
            />
          ))}
          <circle r="18" fill="url(#hub)" stroke="#646f72" />
          <circle r="14" fill="#101c22" />
          <path d="M-8 5L-3 -5H0L-5 5M-2 5L3 -5H6L1 5M4 5L9 -5H10L6 5" fill="#9af3cd" />
        </g>
      </defs>
      <g fill="none" stroke="#54bda2" opacity=".36">
        {series(9).map((i) => (
          <g key={i} transform={'translate(0 ' + i * 12 + ')'}>
            <path d="M560 -10H463L399 54H185L127 112H62" />
            <circle cx="60" cy="112" r="2.5" />
          </g>
        ))}
      </g>
      <g transform="matrix(.83 -.144 .34 .63 98 65)">
        <Picture />
      </g>
    </svg>
  )
}
