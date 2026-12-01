# sulwhasoo-091e2b65-m1.json

The records behind the three V1.2 M1 integrity fixes, used only by `tests/v1-2-m1-integrity.test.ts`.

Unlike the report-format fixtures, this one is **derived from a real audit**: the Production audit
`091e2b65eff65f99ba4ca611` (Sulwhasoo, Skincare, 1 Dec 2026), where the problems were seen. It was read once from
the stored audit state (read-only, nothing changed), then cut down to what the tests need and anonymised:

- Only 7 of the 46 audience items are kept: the ones cited by the praise theme and the sticky-texture complaint.
  Each text is a short excerpt (at most 260 characters) of a public page, enough to hold the quoted words.
- The addresses of user-written posts (Reddit, Lemon8) are replaced by placeholders, one per post, so that counts
  of separate sources are unchanged. Publication addresses (review sites) are kept. No user names or handles.
- No visitor identifier, keys, tokens, environment values or logs. Gemini's answers, the brand site's pages and the
  competitor evidence are not included.
- `storedThemes` are the themes as V1.1 stored them, in the shape Gemini proposes them, so they can be checked
  again by the V1.2 code. `positioning` is the stored evidence list of the "between the lines" tension, and `claim`
  is the stored department-store statement with the note V1.1 gave it.
