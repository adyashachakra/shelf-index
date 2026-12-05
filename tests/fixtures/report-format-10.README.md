# report-format-10.json

A saved format 10 report, used only to test that format 10 reports still open exactly as saved after the move to
format 11 (`tests/legacy-reports.test.ts`) and that they render as before (`tests/ui/smoke.tsx`).

Like the fixtures for formats 2 to 9, it is SYNTHETIC: real output of the audit engine of the release that wrote
format 10 (`v1.2-development` at commit `1ab65ee`, after V1.2 M1, M2, B1 and B2 and before M3), run over the simulated
services in `tests/helpers/mock-apis.ts` (the invented brand "Glowwell", invented channels, example domains), then
saved unchanged. It is not a real audit of any real brand, and it contains no real people's names, handles,
comments, video titles or URLs.

Produced on 5 Dec 2026, before any M3 code change, by running that code's `tests/pipeline.test.ts` with
`SI_DUMP_REPORT` set to a file path. The report object only: no audit status, job state, keys, tokens, environment
values or logs. Its product-range exclusion (q5) was made under the format 10 rule, which accepted the model's
verdict without a quote; format 11 no longer does, and this fixture shows such a report still opens as saved.
