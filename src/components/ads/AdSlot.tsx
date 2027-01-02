import { cn } from '@/lib/utils'

export type AdPlacement = 'top' | 'side' | 'bottom' | 'inline'

// Reserved heights (px) keep the layout stable while an ad loads.
const RESERVED: Record<AdPlacement, string> = {
  top: 'min-h-[90px]',
  side: 'min-h-[600px] w-[160px]',
  bottom: 'min-h-[90px]',
  inline: 'min-h-[250px]',
}

interface AdSlotProps {
  placement: AdPlacement
  className?: string
}

/**
 * Reusable advertisement container. It renders nothing until an AdSense client id is
 * configured through VITE_ADSENSE_CLIENT, so no empty boxes appear in development.
 * It never overlays the board and is labelled so it can't pass for an application control.
 */
export function AdSlot({ placement, className }: AdSlotProps) {
  if (!import.meta.env.VITE_ADSENSE_CLIENT) return null
  return (
    <aside
      aria-label="Advertisement"
      data-ad-placement={placement}
      className={cn('flex flex-col items-center justify-start overflow-hidden', RESERVED[placement], className)}
    >
      <span className="mb-1 text-[10px] tracking-widest text-muted-foreground uppercase">Advertisement</span>
    </aside>
  )
}
