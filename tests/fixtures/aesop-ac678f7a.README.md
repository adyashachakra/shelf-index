# aesop-ac678f7a.json

The saved report of the Aesop audit (Skincare & Beauty, 17 Dec 2026 UTC, report `ac678f7a4f6432e8a6cd5fe7`, format 11),
run on the `audit-counter` Preview. It is the report the Aesop report fix brief (16 Dec 2026) was written about, and is
used by `tests/ui/report-integrity.test.tsx` so that the mistakes found in it cannot come back.

- Source: the report's own status route (`/api/audits/ac678f7a4f6432e8a6cd5fe7`), opened and saved by Adyasha Chakra on
  16 Dec 2026 (US time). No live audit was run to make it, and no quota was spent.
- Content: the report object only, as the route returns it (`{ status, report }`). It holds no visitor data, no keys,
  no tokens and no environment values (checked when it was added).
- It is REAL audit output about a real brand, not synthetic. It quotes public web pages, public review sites and public
  YouTube videos and comments. YouTube comment authors are not named; the three public video channels are.
- Do not edit it: tests rely on it being exactly what the engine saved.
