import { Crosshair } from 'lucide-react'

export function Header() {
  return (
    <header className="border-b border-border/70 bg-card/80 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-3 sm:gap-4 sm:px-6">
        <a href="/" className="flex shrink-0 items-center gap-2.5 text-base font-bold tracking-tight sm:text-lg">
          <span className="grid size-9 place-items-center rounded-full bg-primary text-primary-foreground">
            <Crosshair className="size-5" aria-hidden />
          </span>
          StrikeMaster
        </a>
        <span className="hidden h-6 w-px bg-border md:block" aria-hidden />
        <span className="hidden whitespace-nowrap text-muted-foreground md:block">Carrom Shot Finder</span>
      </div>
    </header>
  )
}
