const series = (n: number) => Array.from({ length: n }, (_, i) => i)
export default function Card() {
  return (
    <svg className="gpu" viewBox="0 0 540 180" aria-hidden="true">
      <defs>
        {[
          ['steel', '#64717a', '#17232b', '#414c54'],
          ['shell', '#303d45', '#0d161c', '#39434a'],
          ['blade', '#536068', '#212b32', '#131e24'],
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
          <use className="fan" style={{ transformOrigin: x + 'px 72px' }} key={x} href="#fan" x={x} y="72" />
        ))}
        {[14, 395].flatMap((x) =>
          [16, 127].map((y) => (
            <circle key={x + '-' + y} cx={x} cy={y} r="3" stroke="#849397" fill="#0d1719" />
          )),
        )}
      </g>
    </svg>
  )
}
