/// <reference lib="webworker" />
import { type DetectionRequest, type DetectionResponse, runDetection } from '../engines/image-detection/detection'

self.onmessage = (e: MessageEvent<DetectionRequest>) => {
  const { id } = e.data
  let response: DetectionResponse
  try {
    response = { id, result: runDetection(e.data) }
  } catch (error) {
    response = { id, error: error instanceof Error ? error.message : String(error) }
  }
  self.postMessage(response)
}
