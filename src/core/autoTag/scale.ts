/**
 * #### The Anchored Scale
 * How Auto Tag makes one concept's scores comparable with another's.
 *
 * A semantic search returns Sanity's raw `_score`, which its docs call "not a
 * measure of general match quality" and say not to compare across queries.
 * Auto Tag runs one query per concept, so every concept's scores come from a
 * different query and can't be compared as they stand. The research measured
 * the problem: every concept has a floor well above zero, and that floor moves
 * from concept to concept, so a raw cutoff that suits one concept falls below
 * the worst document for another (`research/report-spike.md`).
 *
 * The anchored scale puts two fixed points on each query. The floor, from
 * calibration, is as unrelated as anything in the pass gets: it reads 0. The
 * concept's own document, scored in the same query, is the concept's own
 * words: its `self` reads 1. Everything else falls between, or slightly
 * outside. The scale was chosen for readability, not accuracy: no
 * normalization that ignores the corpus ranked better than raw scores did.
 *
 * Pure.
 */

/**
 * #### Anchored
 * A raw `_score` on the anchored scale: `(raw − floor) / (self − floor)`.
 *
 * Not clamped. A document that outscores the concept's own words reads above
 * 1, and one under the floor reads below 0. Neither is an error, and clamping
 * would hide both from calibration.
 *
 * @param raw - a document's raw `_score` in the concept's query
 * @param self - the concept's own document's raw `_score` in the same query
 * @param floor - the calibrated floor, shared by every concept in the pass
 * @throws RangeError when `self` is at or below the floor, which leaves
 *   nothing to anchor to
 */
export function anchored(raw: number, self: number, floor: number): number {
  if (!(self > floor)) {
    throw new RangeError(
      `[autoTag] a self-match of ${self} is not above the floor of ${floor}, so it can't anchor a score`,
    )
  }
  return (raw - floor) / (self - floor)
}
