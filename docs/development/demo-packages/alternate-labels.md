# Alternate labels: what was chosen, and why

*Collected 2026-12-30 from the sessions that prepared each package. An alternate label is shown on the site as another name, and is
searched. **All 29 recommended, across the five sites, are published** (Andy, 2026-12-30). None of the others has
been added. Decision D4 in [`coordination.md`](coordination.md).*

**Search today** says what typing the word does now. "Hidden" means that it works, but the site can't say why it matched.

## Shop

| Label | For | Search today | Recommended |
|---|---|---|---|
| Scent-Free | Fragrance-Free | Hidden | Yes. The shop's own copy says it |
| Oily Hair | Oily Scalp | Hidden | Yes |
| Whiteheads | Breakouts | Hidden | Yes |
| Handcrafted | Small-Batch | Hidden | Yes |
| Bicarbonate of Soda | Baking Soda | Hidden | Yes |
| Ashy Skin | Dry Skin | Not checked | Optional |

## Travel

| Label | For | Search today | Recommended |
|---|---|---|---|
| Canoeing | Water Activities | Finds nothing. Two guides are canoe trips | Yes |
| Handicrafts | Handcrafts | Finds nothing | Yes |
| Birding | Wildlife Watching | Finds nothing | Yes |
| Wheelchair Access | Accessibility | Found | Yes. It frees a hidden label for "accessability," which finds nothing |
| Biking | Cycling | Found | Optional |
| Public Transit | Lower-Carbon Transport | Found | Optional |
| Ruins | Historic Places | Found | Optional |
| Food Tours | Local Food | Found | Optional |
| Fair Pay | Fair Work | Found | Optional |
| Slow Tourism | Slow Travel | Found | Optional |
| Indigenous Tourism | Community-Led Tourism | Found | Optional |

## Museum

| Label | For | Search today | Recommended |
|---|---|---|---|
| Carpets, Tapestries | Furnishing | Finds nothing | Yes |
| Fans | Clothing | Finds nothing | Yes |
| Busts | Portraits | "Bust" finds nothing | Yes |
| Phoenixes, Mermaids | Hybrid Creatures | Hidden | Yes |
| Bracelets | Jewelry | Hidden | Yes |
| Nativity | Christian Subjects | Hidden | Yes |
| Books of Hours | Private Devotion | Hidden | Yes |

**All nine are published, with "jewlery" as a hidden label for Jewelry** (Andy, 2026-12-30).

## University

*Rated 2026-12-30, by trying each in the site's own search with and without it. "Pages" is how many the vocabulary search shows, before and
after. **The recommended ones are published** (Andy, 2026-12-30).*

| Label | For | Pages | Recommended |
|---|---|---|---|
| Environmental Science | Environment and Sustainability | 0 to 33 | Yes. It finds nothing today |
| Geographic Information Systems | Spatial Analysis | 0 to 8 | Yes. Only "GIS" works today |
| Deep Learning | Machine Learning | 1 to 6 | Yes. Its one result today is "Letters, Grids, Posters" |
| Human-Computer Interaction | Interaction Design | 1 to 4 | Yes |
| Medical Ethics | Applied Ethics | 0 to 4 | Yes |
| Participatory Action Research | Participatory Research | 0 to 4 | Yes |
| Wastewater Treatment | Environmental Engineering | 1 to 3 | Yes. "Water Treatment" is there already |
| Teacher Certification | Teacher Education | 0 to 11 | **As a hidden label.** It's what the field leads to, not another name for it |
| Business Management | Management | 7 to 7 | No. "Business Administration" already finds the same pages |
| Child Psychology | Developmental Psychology | 8 to 8 | No. It finds about the same pages today, and covers only part of the concept |
| Research Methodology | Research Methods | 14 to 70 | No. It would show every page tagged with any method |

**"Public Service" is on two concepts:** keep it on Public Administration, and take it off Business and Public Affairs. The search then shows
the 9 pages about public service, and not 23 that include business.

## Patient education

| Label | For | Pages | Recommended |
|---|---|---|---|
| Emergency room | Emergency Care | 44 to 48 | Yes. The best articles come first. Today, childproofing does |
| Telemedicine | Telehealth | 0 to 1 | Yes. It finds nothing today |
| Memory loss | Memory and Thinking | 4 to 5 | **As a hidden label.** It's a symptom, not another name. Dementia then comes before hearing loss |
| Aging in place | Staying Independent | 4 to 1 | Not yet. It's the right name, but the only article tagged with that concept is about hearing loss |
| Medical records | Your Rights and Records | 2 to 3 | Not yet. The article it adds is about costs and language help, and none is mainly about records |

The last two show gaps in the content. An article on each would settle them.

## Adding them

Put each choice in its package's taxonomy file. If it's a hidden label there, take it out of that column, since the build refuses a label
that's both. `demo:update` then moves it by itself, whatever its capitals. **If the words differ at all,** such as "phoenix" and
"Phoenixes," the hidden one can stay, or be named with `--remove`. AutoTag doesn't match on alternate labels, so its scores stay current.
