# Kickoff: the last demo site, Human Past

> **Closed, 2026-12-30.** Andy dropped this site, because it had no clear audience. Start from
> [`coordination.md`](coordination.md), which says what became of the work and what's still open. This is history.

*Written 2026-12-29, by the session that coordinated the guides, the shop, travel and the museum. It takes over from
[`kickoff-coordination-2.md`](kickoff-coordination-2.md), whose status table, traps and "Left for later" still hold.*

You're the coordinator now, for this site and for what's still open around it. **Your first job is a proposal for Human Past,**
in deep violet: what it would show, with two sketched looks Andy can click through. Build nothing until they choose.

## 1. Where things stand

- **Five sites are built:** patient education, the university, the shop, travel and the museum. The first two are merged into
  `feat/embeddings-tagging`. The shop and travel are merged here, on `chore/demo-next`, and not pushed.
- **The museum is finished and not merged.** Andy has feedback coming. It's on `claude/museum-demo-data-5ce3a3` and
  `claude/museum-demo-site-546a6e`, which merge cleanly here, and **merging needs Andy's yes.** After it, ask them to check that
  Presentation shows drafts. Its builder can make their changes: session `local_57b9d0bd-8050-47a4-9f00-93d3620704ca`.
- **The guides wait for Andy's edits:** `docs/creating-taxonomies.md`, `docs/autotag-prompts.md` and
  `docs/improving-autotag-results.md`. Then one pull request covers the guides and the sites. **Pushing needs their yes.**
- **You work in** `.claude/worktrees/demo-packages`, on `chore/demo-next`. It's yours: the last session has stopped editing it.

**Servers:** the patient library is on 3040, the university 3041, the shop 3042, travel 3043, the museum 3044, the docs site 3055,
and sketches 3056 to 3058. Studio, on 3333, is Andy's. Several belong to earlier sessions, and stop when those are archived. Take
3045 for this site, and leave the rest alone.

## 2. What to read, in this order

1. This file.
2. [`demo-sites.md`](demo-sites.md): what every site shares.
3. [`demo-site-museum-spec.md`](demo-site-museum-spec.md): the newest spec, as a model.
4. `demo/packages/human-past/README.md` and `results/README.md`.
5. `demo/site/README.md`, once you're near building.

**Look at all five sites before you sketch.** This one has to be unlike each of them.

## 3. What Human Past is

- 73 articles of about 780 words, 5 posts and 3 pages, on history, archaeology and anthropology. One vocabulary, "human-past":
  42 concepts in 9 top ones, of which three have none beneath them. **It's the corpus AutoTag was developed on.**
- **Every document has reviewed tags in its file,** as `intent`. A post has three tag fields (themes, subject and methods) and one
  plan for all of them, so its tags need dividing. The museum's branch taught the tools to do that: see `divided` in
  `demo/tools/intended.ts` there. Pages have AutoTag off.
- **Nothing is published:** all 81 documents in `demo` are untagged, no concept has hidden labels, and four concepts have only a
  label, on purpose.
- **There are no pictures, and no facts.** Dates, places and peoples are only in the text, though every article mentions some.
  Whether to add them as facts is the first real question, because time and place are how people think about the past.
- **AutoTag did about as well as on travel:** half its tags were right. Dendrochronology, with only a label, went to 32
  articles instead of 2, and caused a third of the wrong ones. That's the "why" story here, and a good one: **one concept
  without a definition.**
- **Some of it is sensitive:** human remains, burials, colonial collecting, repatriation, and Aboriginal and other Indigenous
  knowledge. Don't show human remains or sacred objects. Read what the articles say about it before choosing pictures.

## 4. What to bring Andy

One message, as for the others: what the data can support, what the site would show, two working sketches with real content,
your recommendation, the calls you'd make yourself, and each yes you need.

- **Check the data before proposing anything.** Which tags connect which articles, how many each theme has, and what could be
  read from the text as facts, tried on ten articles first.
- **Structures that are taken:** signposts and topics (patient education), a catalog and a map of connections (university), a
  sentence (shop), a calendar (travel), and great pictures, walls and a floor plan (museum).
- **Ideas, not decisions:** depth, since the past is dug down through, and the page could go down through time. Or "How do we
  know?", since Research Methods is a branch of its own, and joins every subject to its evidence. Or one question answered by
  many societies, side by side.
- **Deep violet,** with "why" labels in a color that stands out from it.

## 5. What Andy has taught us

- **Lead with what's remarkable.** A museum that opened on boxes and labels was sent back: "It buries what makes the site
  remarkable." Ask of every page what someone sees first.
- Plain words. They changed "Something for any concern" to "Shop products for any use," and removed a heading that only repeated
  what the sentence below it said.
- They look closely at drawings, placeholders and names. A drawing that suggests the wrong thing gets noticed.
- If a page goes on below the first screen, it has to look like it does.
- **A button answers only its own question.** Choosing a look isn't a yes to publishing. Three times it wasn't, and I asked again
  each time. Ask for each yes plainly, and name exactly what would be changed.
- If you learn something after a yes that changes what they agreed to, stop at that part and ask. That happened with Uluru's
  photograph, and with 20 museum works that already had tags.
- Say what went wrong. I gave them two wrong figures and corrected both the same day.

## 6. How to build it, once they've chosen

1. **Write the spec,** commit it, and start two sessions from it, each in its own worktree cut from this branch. One prepares the
   data as files, and the other builds the site from fixtures until the data is published. The briefs in the museum's and
   travel's sessions are good models.
2. **The site code has to include the museum's,** or the two will conflict. If the museum isn't merged when building starts, ask
   again, or have the builder cut from `claude/museum-demo-site-546a6e`.
3. **Data:** hidden labels and related concepts by [`health-vocabulary-rules.md`](health-vocabulary-rules.md), then any facts,
   each checked by a second agent. `demo:update` adds tags, and `--add-facts`, on the museum's branch, adds facts.
4. **Publish only with a yes:** a dry run you've read yourself, a backup and an undo in `_local/backups/` in the main checkout, then
   read it back.
5. **Go through the site yourself** and send back what you'd be embarrassed by. The second pass made each of the last three much
   better.
6. Then a link for Andy, what to try, and what's still open. Merging and pushing need their yes.

## 7. Limits

- **Never pass the five-hour limit, or the weekly one.** Check `get_usage` before starting sessions, and tell each to stop at 80%.
  The weekly limit resets at 8:00 pm on December 29: it was at 79% when this was written, and Andy wants what's left of it used.
  If you have to pause, set a wake-up for just after the reset and carry on by yourself.
- Semantic searches are billed, and nothing here needs one. Never run `demo:load`: it destroys stored scores.
- Wikimedia Commons allows about one request every four seconds. Ask Andy before downloading or uploading any picture, with the
  number and the size.
- Never print or copy the token in `demo/site/.env.local`.
- Don't write a page's code in an unquoted shell heredoc. The shell runs what looks like a command.

## 8. First steps

1. Check this against the branches, sessions and servers as they are now.
2. Check the usage left, and say how far you think it will go.
3. Read the package, look at the five sites, and make the proposal.
