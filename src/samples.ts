/**
 * Built-in sample images: illustrations and fan art by other artists, to try
 * the app without bringing an image. `credit` prefills the share card; leave
 * it out when the artist isn't known.
 */
export interface Sample {
  id: string
  title: string
  caption: string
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
    id: 'cat-hat',
    title: 'Cat Hat',
    caption: 'Illustration',
    credit: 'Illustration by QKK',
    src: '/samples/cat-hat.webp',
    thumb: '/samples/thumbs/cat-hat.webp',
    strip: [['#E9994E', 0.265], ['#463C3D', 0.264], ['#878F8D', 0.168], ['#AB4E41', 0.144], ['#EAB697', 0.092], ['#E2D0AE', 0.067]],
  },
  {
    id: 'low-tide',
    title: 'Low Tide',
    caption: 'Pokémon fan art',
    src: '/samples/low-tide.webp',
    thumb: '/samples/thumbs/low-tide.webp',
    strip: [['#495D62', 0.236], ['#338CB9', 0.206], ['#20353D', 0.18], ['#DDEEEF', 0.146], ['#65B9C9', 0.141], ['#818680', 0.092]],
  },
  {
    id: 'straw-hat',
    title: 'Straw Hat',
    caption: 'One Piece fan art',
    src: '/samples/straw-hat.webp',
    thumb: '/samples/thumbs/straw-hat.webp',
    strip: [['#EAB27E', 0.465], ['#CD5F4E', 0.202], ['#2F626F', 0.129], ['#191415', 0.1], ['#5D322C', 0.077], ['#F5F2E2', 0.027]],
  },
  {
    id: 'stretch',
    title: 'Stretch',
    caption: 'Figure study',
    src: '/samples/stretch.webp',
    thumb: '/samples/thumbs/stretch.webp',
    strip: [['#EEE1D6', 0.444], ['#D4CAC3', 0.21], ['#585856', 0.127], ['#929497', 0.093], ['#6C717A', 0.082], ['#383734', 0.044]],
  },
]

export async function loadSample(sample: Sample): Promise<Blob> {
  const res = await fetch(sample.src)
  if (!res.ok) throw new Error(`Couldn't load the sample "${sample.title}" (${res.status})`)
  return res.blob()
}
