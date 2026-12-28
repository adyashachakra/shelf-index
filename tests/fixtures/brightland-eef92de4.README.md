# brightland-eef92de4.json

The saved report of the Brightland audit (Food & Beverage, 28 Dec 2026, report `eef92de465d2a089b1a8eaa2`, format 13),
run on Production by Adyasha Chakra. It is the report the Brightland fixes of 28 Dec 2026 were written about, and is
used by `tests/brightland-fixes.test.ts` and `tests/ui/brightland-render.test.tsx` so that the mistakes found in it
cannot come back.

- Source: the report's own status route (`/api/audits/eef92de465d2a089b1a8eaa2`), read once by Claude on 28 Dec 2026
  with a plain GET. No live audit was run to make it, and no quota was spent.
- Content: the route's answer as it came (`{ status, report }`). It holds no visitor data, no keys, no tokens and no
  environment values (checked when it was added).
- It is REAL audit output about a real brand, not synthetic. It quotes public web pages, public review sites and public
  YouTube videos. The public video channels are named, in video titles.
- Do not edit it to make a test pass: a test that needs other data builds it from a copy in the test.
