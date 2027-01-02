import { Camera, ImageUp, Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { pickPhoto } from '@/lib/pickers'
import { openSample } from '@/store/actions'
import { usePhotoStore } from '@/store/photoStore'

export function UploadPrompt() {
  const { loading, error } = usePhotoStore()
  return (
    <div className="grid min-h-[26rem] place-items-center rounded-2xl border-2 border-dashed border-border bg-background/60 p-8 text-center">
      <div className="max-w-sm space-y-5">
        <div className="mx-auto grid size-16 place-items-center rounded-full bg-accent text-primary">
          {loading ? <Loader2 className="size-8 animate-spin" aria-hidden /> : <ImageUp className="size-8" aria-hidden />}
        </div>
        <div className="space-y-1.5">
          <h2 className="text-xl font-semibold">Upload a photo of your board</h2>
          <p className="text-sm text-muted-foreground">
            Drop a JPEG, PNG or WebP here. Show the whole board from your side with all eight red base circles visible.
            Photos never leave your device.
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <Button size="lg" onClick={() => pickPhoto()} disabled={loading}>
            <ImageUp /> Upload photo
          </Button>
          <Button size="lg" variant="outline" onClick={() => pickPhoto(true)} disabled={loading}>
            <Camera /> Take photo
          </Button>
        </div>
        <Button variant="link" onClick={() => void openSample()} disabled={loading}>
          Try the sample board
        </Button>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
