// File Handling API (Chromium, installed PWAs). Not in TypeScript's DOM types yet.
interface LaunchParams {
  readonly targetURL?: string
  readonly files?: readonly FileSystemHandle[]
}

interface LaunchQueue {
  setConsumer(consumer: (params: LaunchParams) => void): void
}

interface Window {
  readonly launchQueue?: LaunchQueue
}
