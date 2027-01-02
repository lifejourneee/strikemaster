import type Konva from 'konva'
import { useState } from 'react'
import { Circle } from 'react-konva'
import { D, type Point } from '@/engines/geometry/vec'
import type { Geometry } from '@/hooks/useGeometry'
import { canPlaceCoin, clampToBoard, moveCoin, recolorCoin, removeCoin, toggleTarget } from '@/store/actions'
import { useCoinStore } from '@/store/coinStore'
import { usePlaybackStore } from '@/store/playbackStore'
import { useUiStore } from '@/store/uiStore'
import type { Coin } from '@/types'
import { circlePolygon, COLORS } from '@/engines/rendering/routeView'
import { Line } from 'react-konva'
import { PieceShape } from './PieceShape'

interface Props {
  geometry: Geometry
  /** Stage scale, used to keep touch targets a usable size on screen. */
  scale: number
  unit: number
  onGhost: (active: boolean) => void
}

interface Ghost {
  coin: Coin
  next: Point
  valid: boolean
}

export function PiecesLayer({ geometry, scale, unit, onGhost }: Props) {
  const { proj, back } = geometry
  const { coins, target } = useCoinStore()
  const { editing, tool } = useUiStore()
  const hidden = usePlaybackStore((s) => s.coin)
  const [ghost, setGhost] = useState<Ghost | null>(null)
  if (!proj || !back) return null

  const handleTap = (coin: Coin) => {
    if (editing && tool === 'remove') removeCoin(coin)
    else if (editing && tool === 'recolor') recolorCoin(coin)
    else toggleTarget(coin)
  }

  const drag = (coin: Coin, e: Konva.KonvaEventObject<DragEvent>) => {
    const node = e.target
    const next = clampToBoard(back([node.x(), node.y()]))
    setGhost({ coin, next, valid: canPlaceCoin(next, coin) })
    onGhost(true)
  }

  const endDrag = (coin: Coin, e: Konva.KonvaEventObject<DragEvent>) => {
    const node = e.target
    const next = clampToBoard(back([node.x(), node.y()]))
    const moved = canPlaceCoin(next, coin) && moveCoin(coin, next)
    const at = proj(moved ? next : coin.p)
    node.position({ x: at[0], y: at[1] })
    setGhost(null)
    onGhost(false)
    if (!moved) useUiStore.setState({ message: 'That spot is occupied. The coin stayed in place.' })
  }

  return (
    <>
      {coins.map((coin) => {
        if (coin === hidden || coin === ghost?.coin) return null
        return <PieceShape key={coinKey(coin)} proj={proj} p={coin.p} dark={coin.dark} />
      })}
      {ghost && (
        <>
          <PieceShape proj={proj} p={ghost.next} dark={ghost.coin.dark} />
          <Line
            listening={false}
            points={circlePolygon(proj, ghost.next, 20, true)}
            stroke={ghost.valid ? COLORS.mint : COLORS.red}
            strokeWidth={2.8 * unit}
          />
        </>
      )}
      {target && target !== hidden && !ghost && (
        <Line
          listening={false}
          points={circlePolygon(proj, target.p, 23, true)}
          stroke={COLORS.white}
          strokeWidth={3 * unit}
          shadowColor="#09221f"
          shadowBlur={4 * unit}
        />
      )}
      {coins.map((coin) => {
        const [x, y] = proj(coin.p)
        const radius = Math.max(D([x, y], proj([coin.p[0] + 20, coin.p[1]])), 14 / scale)
        return (
          <Circle
            key={coinKey(coin)}
            x={x}
            y={y}
            radius={radius}
            fill="transparent"
            draggable
            onClick={() => handleTap(coin)}
            onTap={() => handleTap(coin)}
            onDblClick={() => editing && removeCoin(coin)}
            onDblTap={() => editing && removeCoin(coin)}
            onDragMove={(e) => drag(coin, e)}
            onDragEnd={(e) => endDrag(coin, e)}
            onMouseEnter={(e) => (e.target.getStage()!.container().style.cursor = 'grab')}
            onMouseLeave={(e) => (e.target.getStage()!.container().style.cursor = '')}
          />
        )
      })}
    </>
  )
}

const keys = new WeakMap<Coin, number>()
let nextKey = 1
/** Coins are replaced, not mutated, so give each object a stable React key. */
function coinKey(coin: Coin): number {
  let key = keys.get(coin)
  if (!key) keys.set(coin, (key = nextKey++))
  return key
}

