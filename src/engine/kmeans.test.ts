import { describe, expect, it } from 'vitest'
import { createRng, kmeans } from './kmeans.ts'

/** Builds points scattered around the given centers. */
function blobs(centers: number[][], perBlob: number, spread: number, seed = 7) {
  const rng = createRng(seed)
  const pts: number[] = []
  for (const c of centers) {
    for (let i = 0; i < perBlob; i++) {
      pts.push(c[0] + (rng() - 0.5) * spread, c[1] + (rng() - 0.5) * spread, c[2] + (rng() - 0.5) * spread)
    }
  }
  return { points: Float64Array.from(pts), weights: new Float64Array(pts.length / 3).fill(1) }
}

const sortByL = (flat: Float64Array) =>
  Array.from({ length: flat.length / 3 }, (_, i) => [flat[i * 3], flat[i * 3 + 1], flat[i * 3 + 2]]).sort((x, y) => x[0] - y[0])

describe('kmeans', () => {
  it('finds well-separated clusters', () => {
    const truth = [
      [0.2, 0.1, 0],
      [0.5, -0.1, 0.1],
      [0.85, 0, -0.1],
    ]
    const { points, weights } = blobs(truth, 200, 0.04)
    const { centroids, clusterWeights } = kmeans({ points, weights, k: 3 })
    sortByL(centroids).forEach((c, i) => c.forEach((v, j) => expect(v).toBeCloseTo(truth[i][j], 1)))
    expect(Array.from(clusterWeights).sort()).toEqual([200, 200, 200])
  })

  it('is deterministic for a given seed', () => {
    const { points, weights } = blobs([[0.3, 0, 0], [0.7, 0.1, 0.1]], 300, 0.3)
    const a = kmeans({ points, weights, k: 5, seed: 3 })
    const b = kmeans({ points, weights, k: 5, seed: 3 })
    expect(Array.from(a.centroids)).toEqual(Array.from(b.centroids))
  })

  it('returns fewer clusters when there are fewer distinct points than k', () => {
    const points = Float64Array.from([0.1, 0, 0, 0.1, 0, 0, 0.9, 0, 0])
    const weights = Float64Array.from([1, 1, 1])
    const { centroids, clusterWeights } = kmeans({ points, weights, k: 8 })
    expect(centroids.length / 3).toBe(2)
    expect(Array.from(clusterWeights).sort()).toEqual([1, 2])
  })

  it('pulls centroids toward heavier points', () => {
    const points = Float64Array.from([0.4, 0, 0, 0.6, 0, 0])
    const weights = Float64Array.from([3, 1])
    const { centroids } = kmeans({ points, weights, k: 1 })
    expect(centroids[0]).toBeCloseTo(0.45, 6)
  })

  it('handles empty input and rejects a bad k', () => {
    expect(kmeans({ points: new Float64Array(0), weights: new Float64Array(0), k: 4 }).centroids.length).toBe(0)
    expect(() => kmeans({ points: new Float64Array(3), weights: new Float64Array(1), k: 0 })).toThrow()
  })
})
