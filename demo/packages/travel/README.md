# Responsible travel

An invented publisher's guides to real places: 45 guides and 15 first-person stories, about 43,000 words,
with two flat taxonomies.

| File | Holds |
|---|---|
| `taxonomies/traveler-interests.csv` | What would I go for? 12 concepts |
| `taxonomies/responsible-practices.csv` | What's done responsibly here? 14 concepts |
| `content/guides/*.md`, `content/stories/*.md` | The documents, each with the tags it's meant to earn |
| `content-plan.md` | The mix, as planned |
| `states/untagged.ndjson` | **Generated.** What an import loads |

Scope notes say what each concept includes, and which to use instead. AutoTag doesn't read them. "Leave No
Trace" is an organization's name for its own principles, so Trail Care doesn't use it as a label.

## Facts

Places are real; the publisher, the writers and the private people in the stories are invented. No private
business is recommended. Every document was checked in December 2026 by someone other than its writer,
against public sources. **Check the practical details again before anyone could rely on them,** above all the
Acropolis lift, the Cinque Terre paths, Langtang's guide rule and the wheelchair route in Monteverde.

## Edge cases, on purpose

- **A practice with no interest:** Kamikatsu, Two Hundred Seedlings, What's in My Bag.
- **An interest with no practice:** The Mackenzie Basin After Dark, The Night the Power Failed, The Danube
  with My Father, Low Tide.
- **A practice shown by its opposite:** The Elephant Ride I Regret.
- **Cycling for pleasure,** not to cut emissions: The Danube with My Father.
- **Very short:** What's in My Bag, Low Tide.
- **The same subject in both taxonomies,** which should earn both: Hiking and Trail Care, Wildlife Watching
  and Ethical Wildlife Viewing, Train Journeys and Lower-Carbon Transport.

After an edit, run `pnpm demo:build travel`.

## For the demo site

- **Hidden labels and related concepts** are in the taxonomy files, by [the health vocabulary's
  rules](../../../docs/development/demo-packages/health-vocabulary-rules.md). "Leave no trace" is a hidden label of Trail
  Care: people type it, and we never display it. Related concepts stay within one vocabulary.
- **`photos.json`** has a photograph from Wikimedia Commons for each guide, with its page, its author, its license and
  alternative text. Commons serves fixed sizes, so `large` is 1,920 pixels wide and `small` is 960. A focal point is where
  the subject is, from the top left. `pnpm demo:photos travel` puts them in the dataset.
