/**
 * Built-in sample images: drawings by Meru (the author of this app), to try
 * it without bringing an image. `credit` prefills the share card.
 */
export interface Sample {
  id: string
  title: string
  /** Short line under the title on the card. */
  caption: string
  /** Full description, for the card's tooltip and screen readers. */
  about: string
  credit?: string
  src: string
  /** Small card image, cropped to the card's shape. */
  thumb: string
  /**
   * The card's color strip: [hex, share] from this app's own engine at 6 colors.
   * Stored rather than computed so the start screen does no analysis on load.
   * Regenerate if a sample image changes.
   */
  strip: [string, number][]
}

export const SAMPLES: Sample[] = [
  {
    id: 'deku',
    title: 'Deku',
    caption: 'MHA',
    about: 'My Hero Academia fan art',
    credit: 'Art by Meru',
    src: '/samples/deku.webp',
    thumb: '/samples/thumbs/deku.webp',
    strip: [['#E2C371', 0.27], ['#317A6A', 0.261], ['#133429', 0.257], ['#F2E6DB', 0.095], ['#977F47', 0.078], ['#85BCA0', 0.039]],
  },
  {
    id: 'robin',
    title: 'Robin',
    caption: 'One Piece',
    about: 'One Piece fan art',
    credit: 'Art by Meru',
    src: '/samples/robin.webp',
    thumb: '/samples/thumbs/robin.webp',
    strip: [['#ECDAD7', 0.292], ['#262542', 0.25], ['#49576D', 0.16], ['#9F98A9', 0.135], ['#151328', 0.09], ['#F69C5D', 0.074]],
  },
  {
    id: 'luffy',
    title: 'Luffy',
    caption: 'One Piece',
    about: 'One Piece fan art',
    credit: 'Art by Meru',
    src: '/samples/luffy.webp',
    thumb: '/samples/thumbs/luffy.webp',
    strip: [['#F7E9CA', 0.266], ['#DE5663', 0.226], ['#8F423F', 0.165], ['#282223', 0.16], ['#AD9E85', 0.127], ['#DBB694', 0.057]],
  },
  {
    id: 'morgiana',
    title: 'Morgiana',
    caption: 'Magi',
    about: 'Magi fan art',
    credit: 'Art by Meru',
    src: '/samples/morgiana.webp',
    thumb: '/samples/thumbs/morgiana.webp',
    strip: [['#FEEFE8', 0.461], ['#C9B2AF', 0.272], ['#D9CDC0', 0.073], ['#7D726F', 0.069], ['#CE4664', 0.066], ['#5B3B3C', 0.059]],
  },
  {
    id: 'warm-up',
    title: 'Warm-up',
    caption: 'Original',
    about: 'Original character',
    credit: 'Art by Meru',
    src: '/samples/warm-up.webp',
    thumb: '/samples/thumbs/warm-up.webp',
    strip: [['#E9C3B2', 0.264], ['#E8EBE7', 0.259], ['#B9B3A9', 0.258], ['#21171C', 0.094], ['#5A302E', 0.088], ['#89736A', 0.036]],
  },
]

export async function loadSample(sample: Sample): Promise<Blob> {
  const res = await fetch(sample.src)
  if (!res.ok) throw new Error(`Couldn't load the sample "${sample.title}" (${res.status})`)
  return res.blob()
}
