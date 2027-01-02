import { Image, Play, Target } from 'lucide-react'
import { cn } from '@/lib/utils'
import { WORKFLOW_STEPS, type WorkflowStep, useWorkflowStep } from '@/store/workflowStore'

const STEPS = {
  upload: { label: 'Upload Board', Icon: Image },
  coin: { label: 'Choose Coin', Icon: Target },
  solutions: { label: 'View Solutions', Icon: Play },
} satisfies Record<WorkflowStep, { label: string; Icon: typeof Image }>

export function WorkflowStepper() {
  const step = useWorkflowStep()
  const current = WORKFLOW_STEPS.indexOf(step)
  return (
    <ol aria-label="Progress" className="flex flex-wrap items-center justify-center gap-2 sm:gap-4">
      {WORKFLOW_STEPS.map((id, i) => {
        const { label, Icon } = STEPS[id]
        return (
          <li
            key={id}
            aria-current={i === current ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-sm font-medium shadow-sm',
              i === current ? 'border-accent bg-accent text-accent-foreground' : 'text-muted-foreground',
            )}
          >
            <span
              className={cn(
                'grid size-6 place-items-center rounded-full text-xs font-bold',
                i === current ? 'bg-primary text-primary-foreground' : 'bg-muted',
              )}
            >
              {i + 1}
            </span>
            <Icon className="size-4" aria-hidden />
            {label}
          </li>
        )
      })}
    </ol>
  )
}
