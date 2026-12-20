/**
 * Weighted k-means with k-means++ seeding, on 3-D points (OKLab).
 *
 * Points come in pre-binned: each point is the mean color of many pixels and
 * its weight is how many pixels it stands for. Clustering a few thousand bins
 * instead of hundreds of thousands of pixels is what keeps analysis fast,
 * and since each bin is the exact mean of its pixels, no precision is lost
 * in the shares or the palette colors.
 *
 * Seeded, so the same image always gives the same palette.
 */

export interface KMeansInput {
  /** Flat [l0, a0, b0, l1, a1, b1, ...]. */
  points: Float64Array
  /** One weight per point, all > 0. */
  weights: Float64Array
  k: number
  seed?: number
  maxIterations?: number
  /** Stop once no centroid moves more than this (OKLab units). */
  tolerance?: number
}

export interface KMeansResult {
  /** Flat [l, a, b] per cluster. May hold fewer than k if there were fewer distinct points. */
  centroids: Float64Array
  /** Sum of point weights per cluster. */
  clusterWeights: Float64Array
  /** Cluster index of each point. */
  assignments: Int32Array
  iterations: number
}

/** Small, fast, seedable PRNG (mulberry32). Returns floats in [0, 1). */
export function createRng(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function distSq(points: Float64Array, i: number, centers: Float64Array, j: number): number {
  const dl = points[i * 3] - centers[j * 3]
  const da = points[i * 3 + 1] - centers[j * 3 + 1]
  const db = points[i * 3 + 2] - centers[j * 3 + 2]
  return dl * dl + da * da + db * db
}

/** Picks an index with probability proportional to scores[i]. */
function pickWeighted(scores: Float64Array, total: number, rng: () => number): number {
  let target = rng() * total
  for (let i = 0; i < scores.length; i++) {
    target -= scores[i]
    if (target < 0) return i
  }
  return scores.length - 1
}

export function kmeans({
  points,
  weights,
  k,
  seed = 1,
  maxIterations = 40,
  tolerance = 1e-5,
}: KMeansInput): KMeansResult {
  const n = weights.length
  if (points.length !== n * 3) throw new Error('points must hold 3 numbers per weight')
  if (!Number.isInteger(k) || k < 1) throw new Error('k must be a positive integer')
  const rng = createRng(seed)

  // Never ask for more clusters than there are distinct points.
  const clusters = Math.min(k, n)
  const centers = new Float64Array(clusters * 3)
  if (n === 0) {
    return { centroids: centers, clusterWeights: new Float64Array(0), assignments: new Int32Array(0), iterations: 0 }
  }

  // --- k-means++ seeding: each new center is likely far from existing ones.
  const nearest = new Float64Array(n).fill(Infinity)
  const scores = new Float64Array(n)
  let totalWeight = 0
  for (let i = 0; i < n; i++) totalWeight += weights[i]
  let chosen = pickWeighted(weights, totalWeight, rng)
  for (let c = 0; c < clusters; c++) {
    centers.set(points.subarray(chosen * 3, chosen * 3 + 3), c * 3)
    let total = 0
    for (let i = 0; i < n; i++) {
      const d = distSq(points, i, centers, c)
      if (d < nearest[i]) nearest[i] = d
      scores[i] = weights[i] * nearest[i]
      total += scores[i]
    }
    if (c + 1 < clusters) {
      // If every point already sits on a center, the rest are duplicates.
      if (total === 0) return kmeans({ points, weights, k: c + 1, seed, maxIterations, tolerance })
      chosen = pickWeighted(scores, total, rng)
    }
  }

  // --- Lloyd iterations.
  const assignments = new Int32Array(n)
  const sums = new Float64Array(clusters * 3)
  const clusterWeights = new Float64Array(clusters)
  let iterations = 0
  for (; iterations < maxIterations; iterations++) {
    sums.fill(0)
    clusterWeights.fill(0)
    for (let i = 0; i < n; i++) {
      let best = 0
      let bestD = Infinity
      for (let c = 0; c < clusters; c++) {
        const d = distSq(points, i, centers, c)
        if (d < bestD) {
          bestD = d
          best = c
        }
      }
      assignments[i] = best
      const w = weights[i]
      sums[best * 3] += points[i * 3] * w
      sums[best * 3 + 1] += points[i * 3 + 1] * w
      sums[best * 3 + 2] += points[i * 3 + 2] * w
      clusterWeights[best] += w
    }

    let maxShift = 0
    for (let c = 0; c < clusters; c++) {
      const w = clusterWeights[c]
      if (w === 0) {
        // Empty cluster: move it to the point worst served by its center.
        let worst = 0
        let worstD = -1
        for (let i = 0; i < n; i++) {
          const d = distSq(points, i, centers, assignments[i]) * weights[i]
          if (d > worstD) {
            worstD = d
            worst = i
          }
        }
        centers.set(points.subarray(worst * 3, worst * 3 + 3), c * 3)
        maxShift = Infinity
        continue
      }
      for (let j = 0; j < 3; j++) {
        const next = sums[c * 3 + j] / w
        maxShift = Math.max(maxShift, Math.abs(next - centers[c * 3 + j]))
        centers[c * 3 + j] = next
      }
    }
    if (maxShift <= tolerance) {
      iterations++
      break
    }
  }

  return { centroids: centers, clusterWeights, assignments, iterations }
}
