/** Built-in sample images (artwork by Meru, used with permission of the artist). */
export interface Sample {
  id: string
  title: string
  caption: string
  src: string
}

export const SAMPLES: Sample[] = [
  { id: 'velimer', title: 'Velimer', caption: 'D&D commission', src: '/samples/velimer.webp' },
  { id: 'journey', title: 'Journey', caption: 'Frieren fan art', src: '/samples/journey.webp' },
  { id: 'robin', title: 'Robin', caption: 'Egghead arc', src: '/samples/robin.webp' },
]

export async function loadSample(sample: Sample): Promise<Blob> {
  const res = await fetch(sample.src)
  if (!res.ok) throw new Error(`Couldn't load the sample "${sample.title}" (${res.status})`)
  return res.blob()
}
