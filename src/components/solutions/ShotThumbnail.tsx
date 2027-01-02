import type { Board } from '@/engines/geometry/board'
import { COIN_RADIUS } from '@/engines/geometry/board'
import { pieceStyle } from '@/components/board/palette'
import type { Coin, Shot } from '@/types'

interface Props {
  board: Board
  coins: Coin[]
  shot: Shot
  className?: string
}

/** Small SVG preview of a solution in board coordinates: striker path, coin path, pocket. */
export function ShotThumbnail({ board, coins, shot, className }: Props) {
  const { bw, bh, pockets } = board
  const stroke = Math.max(bw, bh) / 70
  const path = shot.line.map((p) => p.join(',')).join(' ')
  return (
    <svg viewBox={`0 0 ${bw} ${bh}`} className={className} role="img" aria-label="Shot preview" preserveAspectRatio="xMidYMid meet">
      <rect width={bw} height={bh} rx={bw / 25} fill="#e3c08a" />
      <rect x={bw / 25} y={bh / 25} width={bw - bw / 12.5} height={bh - bh / 12.5} fill="none" stroke="#b68a4f" strokeWidth={stroke / 2} />
      {pockets.map((p, i) => (
        <circle key={i} cx={p[0]} cy={p[1]} r={30} fill={i === shot.pi ? '#0b3d2a' : '#1c1c1c'} stroke={i === shot.pi ? '#42ffcb' : 'none'} strokeWidth={stroke / 2} />
      ))}
      {coins.map((c, i) => (
        <circle key={i} cx={c.p[0]} cy={c.p[1]} r={COIN_RADIUS * 1.25} fill={pieceStyle(c.dark).face} stroke={c.p === shot.p ? '#ffffff' : pieceStyle(c.dark).rim} strokeWidth={c.p === shot.p ? stroke / 1.5 : stroke / 3} />
      ))}
      <polyline points={path} fill="none" stroke="#16a34a" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
      <line x1={shot.p[0]} y1={shot.p[1]} x2={shot.pocket[0]} y2={shot.pocket[1]} stroke="#16a34a" strokeWidth={stroke} strokeDasharray={`${stroke * 2} ${stroke * 1.5}`} strokeLinecap="round" />
      <circle cx={shot.line[0][0]} cy={shot.line[0][1]} r={COIN_RADIUS * 1.5} fill="#ffdb44" stroke="#0f3d2e" strokeWidth={stroke / 2} />
    </svg>
  )
}
