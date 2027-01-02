import { useBoardStore } from './boardStore'
import { useCoinStore } from './coinStore'
import { usePhotoStore } from './photoStore'

export const WORKFLOW_STEPS = ['upload', 'coin', 'solutions'] as const
export type WorkflowStep = (typeof WORKFLOW_STEPS)[number]

/** The guided step is derived from state: photo and board first, then a target coin. */
export function useWorkflowStep(): WorkflowStep {
  const session = usePhotoStore((s) => s.session)
  const { corners, area } = useBoardStore()
  const target = useCoinStore((s) => s.target)
  if (!session || !corners || area) return 'upload'
  return target ? 'solutions' : 'coin'
}
