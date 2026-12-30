# Alternate labels to choose from

*Collected 2026-12-30 from the sessions that prepared each package. An alternate label is shown on the site as another name, and is
searched. **All 18 marked Yes, for the shop, travel and the museum, are published** (Andy, 2026-12-30). None of the others has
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

The session that suggested these didn't rate them one by one.

| Label | For |
|---|---|
| Environmental Science | Environment and Sustainability |
| Business Management | Management |
| Child Psychology | Developmental Psychology |
| Deep Learning | Machine Learning |
| Geographic Information Systems | Spatial Analysis |
| Human-Computer Interaction | Interaction Design |
| Medical Ethics | Applied Ethics |
| Participatory Action Research | Participatory Research |
| Research Methodology | Research Methods |
| Teacher Certification | Teacher Education |
| Wastewater Treatment | Environmental Engineering |

"Public Service" is an alternate label on both Business and Public Affairs and Public Administration. Keep it on one.

## Patient education

Memory loss, Aging in place, Emergency room, Telemedicine and Medical records. Which concept each belongs to wasn't sent.

## Adding them

Put each choice in its package's taxonomy file. If it's a hidden label there, take it out of that column, since the build refuses a label
that's both. `demo:update` then moves it by itself, whatever its capitals. **If the words differ at all,** such as "phoenix" and
"Phoenixes," the hidden one can stay, or be named with `--remove`. AutoTag doesn't match on alternate labels, so its scores stay current.
