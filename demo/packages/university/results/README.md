# University: AutoTag's results

## First run, 2026-12-24

82 searches, default settings, one taxonomy of 91 concepts staged to drafts across five fields.
`first-run.json` has every document's intended tags, given tags and scores.

| Field | Intended | Given | Both | Precision | Recall | Top match was intended |
|---|---|---|---|---|---|---|
| Programs: primary field | 49 | 50 | 42 | 84% | 86% | 42 of 49 |
| Programs: related fields | 84 | 95 | 30 | 32% | 36% | |
| Courses: subjects | 134 | 145 | 105 | 72% | 78% | 96 of 98 |
| Researchers: expertise | 83 | 43 | 36 | 84% | 43% | 34 of 40 |
| Researchers: methods | 67 | 40 | 23 | 57% | 34% | 23 of 38 |
| **All** | **417** | **373** | **236** | **63%** | **57%** | |

*Precision:* the share of tags given that were intended. *Recall:* the share of intended tags given.

### What it shows

- **The best results so far, on the best-separated subjects.** Accounting and forest ecology share little, where
  every travel document is about travel. Leaving out related fields, strong tags were intended 118 times in 122.
- **Titles that hide the subject did no harm.** A course's best match was intended for 96 of 98.
- **Two fields on one taxonomy repeat each other.** 43 of 50 programs got their primary field again as a related
  one. Each field is filled on its own, so the best match wins both. Leaving those repeats out, related
  fields' precision is 58%, not 32%.
- **Researcher profiles were tagged too little.** They score lower than programs and courses, under one bar for
  all three types: only 10 of the 83 tags they got were strong. Most fields got just their
  minimum tag.
- **Methods are mentioned, not discussed.** A profile says "I interviewed" once, and AutoTag looks for what a
  text is about. Surveys and Interviews were missed most.
- **A broad concept loses to its narrower ones.** Principles of Ecology, meant for Ecology, got Forest Ecology
  and Freshwater Ecology.
- **Documents with nothing to tag got a tag anyway:** Exploratory Studies got Clinical Trials.
