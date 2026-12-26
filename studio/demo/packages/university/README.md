# University

The invented Harrow Lake University: 50 programs, 100 courses and 40 researcher profiles, with one taxonomy
of 91 concepts in 3 levels. **It tests several fields tagged from one taxonomy,** and one field limited to a
branch: a researcher's `methods` takes only what's under Research Methods.

There are 190 documents, so a run stays within one round of searches.

## Edge cases, on purpose

- **Titles that hide their subject,** such as "Buried Valleys" (geology) and "Asking Good Questions" (surveys).
- **Documents with nothing to tag:** the undeclared program, two courses, and two researchers with no methods.
- **Neighbors that are hard to tell apart:** Epidemiology, Public Health Informatics and Data Science; Data
  Science and Statistical Modeling; Anthropology and Ethnography.
- **Two concepts with two broader ones:** Public Health Informatics and Biochemistry.

People, places and figures are invented.

## Do the documents earn their intended tags?

An agent tagged them from the text alone, without seeing the intended tags (`results/blind-tags.json`). It gave
357 of the 417 intended tags, and 357 of the 360 it gave were intended. The same model wrote and tagged, so
expect AutoTag to agree less.
