import { openFile } from '@/store/actions'

/** Opens the file chooser, or the rear camera on devices that support capture. */
export function pickPhoto(camera = false) {
  const input = document.createElement('input')
  input.type = 'file'
  input.accept = 'image/jpeg,image/png,image/webp'
  if (camera) input.setAttribute('capture', 'environment')
  input.hidden = true
  input.onchange = () => {
    const file = input.files?.[0]
    input.remove()
    if (file) void openFile(file)
  }
  // Some mobile browsers drop the change event for detached inputs.
  document.body.append(input)
  input.click()
}
