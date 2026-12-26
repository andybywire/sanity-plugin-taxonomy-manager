# Experiment: matching on the label and example, without the definition

*2026-12-25. Andy's question: a definition says what a concept is, but isn't like the content it should match, as
explaining a joke isn't telling one. Would the label and example alone match better?*

**No, not on what we have. Keep the definition.** The travel, shop and university packages were searched again on
the label and example only (171 searches), and put through the same scale, thresholds and selection as their real
runs. The method reproduced the real runs on all 950 fields first.

| | Now: precision, recall | Label and example: precision, recall | Change in F1, 95% |
|---|---|---|---|
| Travel | 48%, 66% | 42%, 58% | -0.12 to -0.03 |
| Shop | 39%, 71% | 37%, 70% | -0.04 to 0.00 |
| University | 63%, 57% | 57%, 52% | -0.09 to -0.02 |
| **All** | **46%, 65%** | **42%, 62%** | **-0.05 to -0.02** |

- **Each concept ranks documents about as well either way** (0.79 to 1.00 with the definition, and within 0.02 of
  it without). So the example does carry the likeness on its own, as the analogy says.
- **What the definition adds is comparison between concepts:** which of several plausible ones fits a document
  best. A document's top match was intended less often without it, in travel above all (71 of 113, against 90).
- **The shop's Values and Routine Steps did slightly better without definitions.** Fragrance-Free went from 51
  wrong tags to 26, and Built to Last from 14 to 1. Coconut Oil went the other way, from 35 to 64.
- **The mirror test agrees:** on travel, taking the examples out instead changed nothing overall at the default
  settings, and made the strongest matches a little worse. The two do different jobs.

**The limit, checked.** The concepts' own documents were still embedded with their definitions, and scores are
measured against those. Repeating the comparison with that anchor taken out left the gap about the same
for the shop and university, and cut travel's from 0.07 to 0.04. So the limit explains part of travel's loss, and
none of the rest.

Tried on three packages written by the same author in the same style. Definitions and examples of other kinds
might behave differently.
