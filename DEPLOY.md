# Getting Shelf Index live: step by step

No terminal needed. Everything happens in your browser. Allow about 40 minutes the first time.

**Golden rules**

- Never enter a credit card anywhere. If any screen offers an upgrade, a trial or billing, close it.
- Keys go in exactly one place: Vercel's Environment Variables. Never in GitHub, never in chat.
- If something fails, nothing is charged. The worst case is a pause.

You will need the three keys you already saved: Gemini, Tavily, YouTube.

---

## Step 1. Create the free database (Upstash)

The app needs a small database to remember limits, progress and saved reports.

1. Go to **https://console.upstash.com** and sign up with Google or with an email address.
   No card is requested. Do not add one later either: on Upstash, adding a card switches the
   database to a paid plan.
2. Open the **Redis** tab and click **+ Create Database**.
3. Name it `shelf-index`. For the region choose a US East option such as **N. Virginia (us-east-1)**.
   Leave every other setting as it is, keep the **Free** plan, and create it.
4. On the database page, find the **REST API** section. Copy two values into a private note:
   - `UPSTASH_REDIS_REST_URL` (starts with `https://` and ends with `.upstash.io`)
   - `UPSTASH_REDIS_REST_TOKEN` (a long string; use the normal token, not the read-only one)

## Step 2. Look up your Gemini limits

1. Open **https://aistudio.google.com/rate-limit**.
2. Check two things at the top of the page before reading any numbers:
   - **The Google account.** If you are signed in to more than one (work, university,
     personal), AI Studio opens in the first one, which may have no key at all. Click your
     picture at the top right and switch to the account that owns your Gemini key.
   - **The project.** Google may have created more than one (for example "Default Gemini
     Project" beside the one you named). Pick the project that holds your key. The
     **API keys** page shows which project each key belongs to.
3. Find the row for **Gemini 3.5 Flash-Lite** (the model this app uses unless told otherwise).
4. Note two numbers: requests per minute (**RPM**) and requests per day (**RPD**).

One audit sends about 18 requests to Gemini, so the daily number decides how many audits are
possible. Flash-Lite is the default because its free daily allowance is the roomy one: on the
project behind the original site it was 500 a day, against 20 a day for Gemini 3.8 Flash.
**If the RPD on your page is below about 40, stop here and tell Claude what the page shows.**

Never click "Set up billing" on these pages. Nothing in this project needs it.

## Step 3. Put the code on GitHub

1. On **github.com**, click **+** (top right) > **New repository**.
   Name: `shelf-index`. Visibility: **Public**. Do not tick any of the "add a file" boxes. Create it.
2. On the next page click the link **uploading an existing file**.
3. On your computer, open the unzipped `shelf-index` folder. Select everything inside it
   **except the `tests` folder**, and drag the selection onto the GitHub page.
   (GitHub accepts 100 files per upload, which is why `tests` goes separately.)
   The easiest way to drag: make the folder window and the browser window each fill half
   the screen, side by side, so you can see both while you drag.
4. Wait for the list to finish. Check that you see `package.json` and names starting with
   `app/`, `components/` and `lib/`. If every name starts with `shelf-index/`, you dragged the
   outer folder: remove the files and drag its contents instead.
5. Scroll down and click **Commit changes**.
6. Optional, any time: **Add file > Upload files**, drag the `tests` folder itself, commit.

On a Mac, two helper files whose names start with a dot (`.gitignore`, `.env.example`) are
hidden and may not come along. That is fine: the site does not need them.

## Step 4. First deployment on Vercel (no keys yet)

Doing the first deployment without keys tests one thing at a time: does the code build?

1. On **vercel.com** click **Add New > Project**.
2. Under "Import Git Repository" find `shelf-index` and click **Import**. If it is not listed,
   use the link to adjust GitHub permissions: choose **Only select repositories**, pick
   `shelf-index`, and click **Install**. That lets Vercel see that one repository.
3. Vercel should detect **Next.js** by itself. Change nothing. Click **Deploy**.
4. Wait a minute or two.
   - **Success:** you get a web address ending in `.vercel.app`. Open it. You should see the
     landing page. (Running an audit will say the site is not set up yet. Correct: no keys.)
   - **Failure:** click the failed deployment, open **Build Logs**, find the first red lines
     (often starting `Type error:` with a file name), copy about 20 lines around them and send
     them to Claude. You will get back the corrected file to replace on GitHub; Vercel
     redeploys by itself after every change on GitHub.

## Step 5. Add your keys

1. In your Vercel project open **Settings > Environment Variables**.
2. Add each row below with **+ Add new variable**. Type the name in **Key** exactly (capitals
   and underscores). Paste the value in **Value** with no spaces or quotation marks. For the
   first six choose the type **Secret**, which means the value can never be read back. The
   numbers further down can stay as **Config**.

| Name | Value |
|---|---|
| `GEMINI_API_KEY` | your Gemini key |
| `TAVILY_API_KEY` | your Tavily key |
| `YOUTUBE_API_KEY` | your YouTube key |
| `UPSTASH_REDIS_REST_URL` | from Step 1 |
| `UPSTASH_REDIS_REST_TOKEN` | from Step 1 |
| `SI_VISITOR_HASH_KEY` | a new random value you create yourself (see below) |
| `GEMINI_RPM` | the RPM number from Step 2 |
| `GEMINI_RPD` | the RPD number from Step 2 |

**About `SI_VISITOR_HASH_KEY`.** It is not a key from any service. It is a secret that only this
site uses: the server mixes it with each visitor's IP address and the date to make a coded identifier
that enforces the per-visitor daily limit, so the IP address itself never has to be saved.

- **Make it random.** Use your password manager's password generator, set to 64 characters with
  letters and digits. Allowed: 32 to 256 characters, no spaces. Do not make one up by hand, and
  do not reuse any other key or password.
- **Where it lives.** Only in Vercel's Environment Variables, as type **Secret**. The app never writes
  it to its logs, its database, its answers or the web page. Never put it in GitHub or a chat,
  including with Claude.
- **Production and Preview each get their own value.** Add it here for **Production**. If you also
  run audits on a Preview, add a different value for **Preview** (see "Testing a change safely" below).
- **If it is missing or not accepted** (too short, has spaces), the site keeps opening saved reports
  but refuses to start new audits with the message "not fully set up yet", and `/api/health` shows
  `"ok": false` with the reason. Nothing breaks permanently: fix the value and redeploy. (Before
  redeploying the live site, read "Fixing a setting after the release" in part E of the checklist for
  the version that is live: the V1.2 checklist once V1.2 is released, the V1.1 checklist until then.)
- **Changing it later** needs one extra step so nobody's daily limit resets; see "Changing things later".

For this testing weekend only, also add these two so you can run more than one audit a day yourself:

| Name | Value |
|---|---|
| `DAILY_SCAN_LIMIT` | `4` |
| `PER_VISITOR_DAILY_LIMIT` | `4` |

3. New variables only apply to a new deployment. Open **Deployments**, click the **...** menu
   on the latest one, choose **Redeploy**, and confirm.
4. Delete the private note with the Upstash values.

## Step 6. Run the setup check

Open `https://YOUR-ADDRESS.vercel.app/api/health`.

You should see `"ok": true`. The page shows only "set" or "missing" and pass or fail. It never
shows a key, so it is safe to copy and send to Claude.

| If you see | It means |
|---|---|
| a key listed as `missing` | The name has a typo, or you have not redeployed since adding it |
| `SI_VISITOR_HASH_KEY` shows `missing` or `invalid` | New audits are refused until it is fixed. `missing`: not added for this environment, or not redeployed since. `invalid`: shorter than 32 characters, contains spaces, or looks repetitive. Create a new random value and redeploy |
| `SI_VISITOR_HASH_KEY_PREVIOUS` shows `invalid` | It is only used while replacing the key (see "Changing things later"), and while it is unusable new audits are refused. Correct it or delete it, then redeploy. `unset` is normal |
| `redis` not ok | The Upstash URL or token is incomplete or swapped |
| `gemini` says the model was not found | Tell Claude which models your AI Studio page lists |
| `gemini` says the key was rejected | The Gemini key was pasted with a mistake |
| `keyNamespace` not ok | `SI_KEY_NAMESPACE` is set on Production (it must not be), or is not a valid namespace. Remove it from Production; on a Preview use `preview` |

Changed settings only take effect after a redeploy. A redeploy of the live site changes which
deployment Instant Rollback can return to (V1.0 while V1.1 is live, V1.1 once V1.2 is live): read
part E of the checklist for the version that is live first.

## Step 7. Run the first real audit

1. On the landing page enter a well-known brand, pick its category and click **Run audit**.
2. Watch the eleven steps. Expect one to three minutes. Waiting messages are normal: the app
   paces itself to your free Gemini limits.
3. This is the first time the code talks to the real services, so a hiccup here would not be
   surprising. If the audit stops, copy the message on the screen. For more detail open
   **Logs** in your Vercel project and copy the lines from that minute (the app never logs a key).

Things that are meant to happen:

- The same brand and category within 7 days opens the saved report instantly.
- A failed audit that used no search credits gives its daily slot back.
- Daily limits reset at midnight Pacific time (3 a.m. in New York). The "day" comes from the optional
  `QUOTA_TIMEZONE` setting, default `America/Los_Angeles` (Pacific time, when Google's free Gemini and YouTube
  quotas reset; `lib/config.ts`, `lib/quota/dates.ts`). The same setting decides the month for the Tavily budget,
  the day in the visitor identifier, and the reset time named in the "limit reached" messages. Leave it unset
  unless you have a reason: changing it moves the day boundary for every counter.

## Step 8. Check that no key is exposed

1. **GitHub:** use the search box inside your repository and search for the **last eight**
   characters of each key (the first few are the same for everyone's keys). Expect zero results.
2. **The live site:** on the landing page and on a report, right-click > **View Page Source**,
   then search for `AIza` and `tvly-`. Expect zero results.
3. **Vercel:** in Settings > Environment Variables the five keys and `SI_VISITOR_HASH_KEY` should be of type Secret.

## Before you share the link publicly

- Set `DAILY_SCAN_LIMIT` back to `2` and `PER_VISITOR_DAILY_LIMIT` back to `1` (or delete both), then redeploy.
- Replace the fictional example report with a real audit.
- Open `/api/health` once more.
- Optional: Vercel's terms for the free Hobby plan cover personal, non-commercial use, and
  let Vercel use Hobby content to improve its AI features unless you opt out. Look in your
  Vercel account settings for the data preference if you would rather opt out.

## Testing a change safely before it reaches the live site

Use this whenever a change should be tried out without touching the working site. It costs
nothing: Preview deployments are part of Vercel's free plan.

**How the pieces fit**

- The live site is built from the `main` branch on GitHub. Nothing changes on the live site
  unless `main` changes.
- Any other branch gets its own **Preview** deployment at its own address
  (`shelf-index-git-BRANCH-NAME-YOUR-ACCOUNT.vercel.app`). A Preview is only visible while
  you are logged in to Vercel, so strangers cannot use it.
- Settings are per environment. Keys added for **Production** are not available to a
  Preview. To run audits on a Preview, add the same variables again with the environment
  **Preview** (Settings > Environment Variables > Add Environment Variable). You type the keys
  yourself, as before. The Production entries stay exactly as they are.
- Given the same Upstash values, the Preview and the live site share one database. To keep a
  Preview's audits apart from the live site's, add one more variable for the environment
  **Preview only**: `SI_KEY_NAMESPACE` with the value `preview`. **Never add it to Production.**
  On Production it must stay unset; if it is set there, with any value, the live site refuses
  to start audits or open reports until it is removed.
- With `SI_KEY_NAMESPACE=preview`, a Preview keeps its own saved reports, its own cache of
  repeat audits, its own audits in progress, and counts its daily and per-visitor audits separately
  (against the Preview's own `DAILY_SCAN_LIMIT` and `PER_VISITOR_DAILY_LIMIT`).
  A test audit is never shown to visitors of the live site and never uses their daily slots.
  The Gemini and Tavily allowances stay shared on purpose, because both use the same keys:
  Gemini's daily and per-minute limits and the monthly search credits count what both have
  used, so testing still cannot spend more than the caps allow.
- `SI_VISITOR_HASH_KEY` must also be added for **Preview**, with its own random value, made the
  same way as in Step 5 (do not copy the Production value). Without it a Preview opens saved
  reports but refuses to start audits. Using different values is safe: the Preview already counts
  its visitors separately.
- A Preview can still open an older report by its link (read only), but it never reuses the
  live site's cached results and never joins an audit running there.
- Without the variable, a Preview shares everything with the live site, as before, and its
  `/api/health` shows a warning. Check `/api/health` on the Preview after adding it: under
  `keyNamespace` it should show `"value": "preview"`.

**Steps**

1. **Back up first.** On GitHub open the repository, click the branch button (it says `main`),
   then **View all branches > New branch**. Name it for what it preserves, for example
   `backup-v1.0-original`, with source `main`. Write down the commit code shown on the
   **Commits** page: it identifies this exact version for good.
2. **Make a working branch** the same way, for example `v1.1-cetaphil-fixes`.
3. **Upload to the working branch only.** Open
   `https://github.com/YOUR-NAME/shelf-index/upload/BRANCH-NAME`, drag the files in, and
   before clicking **Commit changes** read the line above the button. It must say
   **Commit directly to the `BRANCH-NAME` branch**. If it says `main`, stop and leave the page.
4. **Open the Preview.** In Vercel > Deployments the new build is labelled **Preview** with
   your branch name. Open it, check `/api/health` (no warning about `SI_KEY_NAMESPACE`, and
   `"ok": true`), then test.
5. **Release only when you are satisfied.** First check that every variable the new version
   needs exists for **Production** (V1.1 needs `SI_VISITOR_HASH_KEY`; without it the live site
   stops starting new audits, although saved reports keep opening). Then on GitHub open a pull
   request from the working branch into `main` and merge it. Vercel then rebuilds the live site
   from `main`.

**Going back to the previous version**

- Fastest: Vercel > Deployments, find the previous **Production** deployment, open its
  **...** menu and choose **Instant Rollback** (or **Promote**). The live address switches
  back in seconds. Vercel keeps old deployments for a limited time (this project's retention
  setting is 30 days), so this route does not last for ever.
- Always available: the backup branch and the commit code on GitHub. The original code can be
  rebuilt from them at any time, and the original zip is a third copy.
- For the V1.2 release, follow "Releasing V1.2 to the live site" in the next section: it lists the
  exact deployment to go back to (V1.1) and what changes when you do. The V1.1 checklist after it is
  kept as the record of that release.

## Releasing V1.2 to the live site (checklist)

V1.2 is developed on the `v1.2-development` branch. It reaches the live site only through one pull
request from `v1.2-development` into `main`, merged with a merge commit after Adyasha Chakra approves the
release on the day. Work through this in order. Each part says who does it. Nothing reaches the live
site until part C. None of the checks below runs an audit or uses audit quota.

**Timing (updated 25 December 2026).** Adyasha Chakra approved the V1.2 release on 25 December 2026. Earlier
she had decided (decision D-A) to keep the Instant Rollback route to V1.0 and to revisit the release around
16 December 2026; that route has now lapsed in any case. Two facts matter on release day:
- On the free plan Instant Rollback can only return to the deployment immediately before the current one. After
  the release that is V1.1 (30 November 2026, `2e89df6`).
- **The way back to V1.1 is short.** Deployment Retention can delete the V1.1 deployment from about
  **30 December 2026** (it is kept longer only while it is one of the last three Ready Production deployments).
  After that, going back to V1.1 means a planned rebuild from `main` at `2e89df6`, not a one-click rollback. Do
  the read-only checks in part D on the day of the release, so any problem shows up while the rollback still works.

**What V1.2 changes for saved reports (report format 12).**
- New reports are saved as format 12 (`si:report:v12:`, cache pointers `si:cache:v12:`). V1.2 opens
  formats 2 to 12, so reports made on V1.1 (format 10, or older) keep opening. Nothing is migrated,
  rewritten or deleted. (Format 11 was the V1.2 format until Part 2, PD-25; no format 11 report was ever made
  on Production.)
- A cached V1.1 result is not handed to a repeat audit: the first audit of a brand after the release
  runs fresh and uses one of the day's audits.
- Reports made on V1.0 (format 1) still do not open, as since V1.1.
- **V1.1 cannot read format 12.** After a rollback to V1.1 (part E), links to reports made on V1.2 show
  "not found". They are hidden, not deleted: they stay stored until they expire (7 days after they
  were made) and open again if V1.2 is put back within that time. A brand last audited on V1.2 runs as
  a fresh audit on V1.1.

**What else V1.2 changes for visitors and quota.**
- A full audit reserves **10** search credits instead of 9 (the "best of" list search, PD-25). Under the default
  ceiling of 800 credits a month that is about 80 full audits a month instead of 88 (ESTIMATED). Gemini use per
  audit is unchanged (about 16 to 18 requests; the ceiling of 60 per audit is unchanged).
- The home page shows a daily audit counter above the form (PD-26). It reads the existing limit counters only; the
  limits themselves are unchanged. If the counters cannot be read it is hidden, never shown as 0.
- No new environment variable. V1.2 reads the same names as V1.1.

**A. On release day, before merging (you, in Vercel, AI Studio, Tavily and Upstash; read-only)**

1. **Approval and timing.** Adyasha Chakra has approved the release for today, with the timing decision
   above in mind. Pick a quiet time and allow about an hour for parts A to D.
2. **The visitor-identifier check (mandatory).** V1.2 stops counting the old, unkeyed visitor counters
   that V1.0 code writes. That is safe only if no V1.0 code has served Production on the day of the
   release. Confirm all four:
   1. **Waiting period served.** Production has served V1.1 or later continuously for at least one
      complete Pacific quota day (midnight to midnight, Pacific time) after the most recent V1.0
      rollback ended. If Production was never rolled back to V1.0, count from the V1.1 release (V1.1
      from `2e89df6` was Ready at 21:15:54 UTC on 30 November 2026, and that period ended at 08:00 UTC
      on 2 December 2026).
   2. **No V1.0 today.** No deployment running V1.0 code has served Production at any point since
      midnight Pacific at the start of the current quota day. (Examples of V1.0 deployments: those
      built from `9bd4f81` and their redeploys from 15–16 November 2026. This list is illustrative,
      not exhaustive; judge by the code version a deployment runs.)
   3. **Current deployment.** Immediately before the release, the current Production deployment runs
      V1.1 or later code (expected: the V1.1 deployment from `2e89df6`, see point 3).
   4. **If V1.0 served again,** the waiting period restarts from the moment a deployment running V1.1
      or later was put back. Release only after a complete Pacific quota day has passed since then, and
      condition 2 must hold on the release day.

   Where to check:
   - **Vercel › Deployments, filtered to Production:** the "Current" deployment, its source commit and
     its Ready time (hover for the exact time).
   - **Vercel › Activity:** any rollback, promotion or Production deployment since the relevant time.
     (On 13 December 2026 Activity showed none since the V1.1 release: only Preview builds.)
3. **The way back exists: V1.1.** In Vercel › Deployments, filtered to **Production**, the current
   deployment should be V1.1: source `main` at `2e89df6` ("Merge pull request #2 from
   adyashachakra/v1.1-release-hardening"), Ready on 30 November 2026, deployment ID starting
   `ErR3Bcc9J`. Check the ID and keep a note of it. After the release it is the deployment Instant
   Rollback returns to (part E). If the current deployment is anything else, stop and ask Claude. Do
   not click anything.
4. **Production settings (names only; never open or copy a value).** Vercel › Settings › Environment
   Variables, as in the V1.1 checklist, part A, point 1. V1.2 needs no new variable and reads the same
   names as V1.1:
   - `SI_VISITOR_HASH_KEY` set for Production; `SI_VISITOR_HASH_KEY_PREVIOUS` not set;
   - `SI_KEY_NAMESPACE` **not** set for Production (Preview only);
   - `GEMINI_API_KEY`, `TAVILY_API_KEY`, `YOUTUBE_API_KEY` and the two `UPSTASH_REDIS_REST_*` names
     present for Production;
   - `GEMINI_RPM` and `GEMINI_RPD`, and any of `DAILY_SCAN_LIMIT`, `PER_VISITOR_DAILY_LIMIT`,
     `TAVILY_MONTHLY_CREDIT_CEILING`, `QUOTA_TIMEZONE`, holding the values you intend (unset means the
     defaults: 2 audits a day, 1 per visitor, 800 credits a month, Pacific time).
   - **Done 26 Dec 2026:** V1.2 went live with #27, and #29 with release PR #30. `DAILY_SCAN_LIMIT` was set to 3 before #30 was merged.
   - **The one change for V1.2 (PD-29, do it before merging):** `DAILY_SCAN_LIMIT` = `3`, for **Production**
     only. If the name exists, edit its value to 3. If not, add it with the value 3 and only "Production" ticked.
     Leave Preview as it is. Done before merging, the release deployment picks it up, so no redeploy is needed.
     V1.1 keeps serving 2 a day until the release deployment is live. This is the highest limit that the
     800-credit month covers even if every slot is used every day. Keep 2 if the 700-credit policy (PD-03)
     is ever applied.
5. **Quotas.** On the live site's `/api/health` (no audit, one Gemini model check):
   - `"ok": true`; `geminiLimits.requestsSentToday` well below `requestsPerDay`;
   - `quota.tavilyCreditsReservedOrSpentThisMonth` matches this month's usage on app.tavily.com. If
     Tavily shows more, something else is using the key: stop and ask Claude.

   And, read-only, that the free-tier protections still hold:
   - AI Studio › Projects: the project holding the Gemini key shows **Free tier** (no billing); in
     Google Cloud › Billing the project has **no billing account** (this also covers YouTube, which
     uses the same project);
   - app.tavily.com › Billing: the free **Researcher** plan, **Pay-as-you-go off**, no payment method.
6. **No audit running.** An audit that starts on one version and finishes on another is avoided on
   purpose. Two cases differ:
   - **Started on V1.1, finished by V1.2 (a release while an audit is open):** partly covered. Tests
     check that V1.2 reads older saved audit data safely (range verdicts saved without a quoted
     statement, warnings saved without codes), but no test runs a whole V1.1-started audit to the end
     on V1.2.
   - **Started on V1.2, finished by V1.1 (a rollback while an audit is open):** not tested.

   In Upstash › Data Browser, search `si:inflight:*` and `si:lock:*` and confirm there are no
   Production keys (keys starting `si:preview:` belong to the Preview and do not count). Only view; do
   not edit or delete anything. If an audit is running, wait a few minutes and look again. If a key is
   still there after about 10 minutes, the audit has probably stopped moving (for example a visitor
   closed the page, or it is paused waiting for Gemini's daily limit); its `si:inflight:` key can
   remain for up to 26 hours. The `si:inflight:` key's value is the audit ID:
   open `si:job:<that ID>` and read `status` inside its `meta` field (view only), then ask Claude
   before continuing. Do not delete any key.
7. **The Preview is healthy.** `/api/health` on the `v1.2-development` Preview shows `"ok": true` and
   `keyNamespace` `"preview"`. The V1.2 acceptance audits: Sulwhasoo (Skincare, 13 December 2026, report
   `868d378b4e31dcdf1f75c493`, before Part 2) and Aesop (Skincare & Beauty, 25 December 2026, report
   `052e770aab28dfad25d00305`, format 12, read on all 12 pages; the fixes it prompted are in PD-28). No further audit is needed
   before release.

**B. Checks on GitHub (Claude prepares, you approve)**

8. **CI is green on the exact commit being released.** GitHub › Actions › the newest **CI** run for
   `v1.2-development` shows a green tick for **Verify on Node 26** (install, dependency check, both type
   checks, all tests, the page check, the real build, the clean-files check, package signatures and the
   vulnerability check), and it is for the commit at the tip of `v1.2-development`.
9. **A pull request** from `v1.2-development` into `main`. Before merging it must show both checks
   passing: **Verify on Node 26** and **Vercel**. The "Protect main" ruleset enforces this, requires a
   pull request and blocks direct pushes, force-pushes and deletion.
10. **Browsers (done 25 Dec 2026, PD-28).** You checked the Preview in Safari. Firefox and WebKit (Safari's
    engine) were checked by Claude with Playwright on a local production build of the same code, at 1440 px
    and 390 px. The checks covered the home page, the sample report tabs, the report page, the 12-page reader,
    the print layout on A4 and US Letter, and Copy link. Safari prints on the paper chosen in its print dialog
    (US Letter in the US) and ignores the A4 request. The sheets are sized to fit both papers, so nothing is
    cut off either way.

**C. Merge and deployment (you merge after approving; Claude can guide)**

10. Merge the pull request with **Create a merge commit**. Do not squash or rebase. Vercel then builds
    the live site from `main`, and GitHub runs CI again on `main`. The newest **Production**
    deployment should turn **Ready** within about a minute. If it shows **Error**, nothing has changed
    for visitors: V1.1 keeps running until a build succeeds. Copy the first red lines of its Build Logs
    and send them to Claude. No rollback is needed.
11. **Do not redeploy or merge anything else to `main` for the first day.** Instant Rollback can only
    return to the deployment immediately before the current one, which is now V1.1. Any additional
    Production deployment (a Redeploy of V1.2, or another merge to `main`) replaces V1.1 as the
    Instant Rollback target. A changed environment variable only takes effect after a new deployment,
    so fixing a setting counts too: read "Fixing a setting after the V1.2 release" in part E first.

**D. After release: read-only checks (about 5 minutes, no audit)**

12. **`/api/health`** on the live address shows `"ok": true` and `"notes": []`;
    `SI_VISITOR_HASH_KEY` `"set"` and `SI_VISITOR_HASH_KEY_PREVIOUS` `"unset"`; `keyNamespace`
    `"value": "none"`; `geminiLimits` and `quota` at the expected values: `quota.dailyLimit` 3 (PD-29), and
    `quota.auditsLeftThisMonth`, the full audits the month's research budget still covers. Watch that number.
13. **Pages.** The home page form, **Privacy and data** and **Example report** open without errors. The
    home page shows the daily audit counter above the form (or nothing, if the counters cannot be read; never 0).
    The example report should show the V1.2 wording, for example "Perception 72, visibility 39: the people who
    discuss the brand mostly like it, and Gemini sometimes brings it up." Check both at desktop and phone width.
    For a brand audited in the last 7 days, **Review audit** then **Start audit** offers "See the report from
    [date]" or "Run a fresh audit" (PD-29). Use "See the report"; "Run a fresh audit" would start a live audit.
14. **Compatibility.** A report link made on V1.1 still opens. (Expected, not a fault: the first audit of
    a brand after the release runs fresh instead of reusing a V1.1 result.)
15. **First real audit:** only when you decide to run one. It uses one of the day's audits and real
    Gemini, Tavily and YouTube quota.

**E. Going back to V1.1**

**In short (plain words).** If the live site breaks after the release:
1. Open Vercel, then **Deployments**.
2. Find the deployment from **30 November 2026** marked `2e89df6` (the V1.1 one you noted in part A, point 3).
3. Click its **...** menu, then **Instant Rollback**. Check the dialog names that same deployment, then confirm.
4. Within seconds the live site is V1.1 again. Open the home page and `/api/health` to check.
5. Change nothing else, and tell Claude what you saw. Reports made on V1.2 are hidden while V1.1 is live, not
   deleted. Possible only until about 30 December 2026 (see "Timing" above).

The full steps and the reasons follow.

Roll back **immediately, without troubleshooting first,** if the failure is serious or widespread:
- the home, privacy or example page fails to load or shows an error for visitors;
- audits from visitors fail or stop partway, again and again;
- the Gemini or Tavily counters rise much faster than one audit's usage (about 18 Gemini requests and
  10 credits), which could use up the shared allowances;
- anything that shows private data (a key, an IP address or a visitor identifier) on a page or in
  `/api/health`.

Allow up to about 15 minutes to fix it first only when the problem is recoverable and visitors are not
otherwise affected. If it is not fixed within about 15 minutes, roll back.

Do **not** roll back for: "not fully set up yet" on new audits (fix `SI_VISITOR_HASH_KEY` instead, as
below); V1.0 report links showing "not found" (expected since V1.1); one audit's scores looking odd
(scores vary from run to run by design).

How to roll back (in Vercel, no terminal):
1. If you can, first check that no audit is running (part A, point 6).
2. Open **Deployments**, find the V1.1 Production deployment from part A, point 3 (30 November,
   `2e89df6`), open its **...** menu and choose **Instant Rollback**. Use this route rather than the
   overview page's **Production Deployment** tile: on 30 November 2026 that tile's dialog showed an
   empty target instead of the previous deployment.
3. The dialog lists the deployment it will return to. Check it is the V1.1 one (30 November, `2e89df6`,
   the ID you wrote down), then confirm. If it names any other deployment, do not confirm: stop and ask
   Claude. The live address switches within seconds; nothing is rebuilt.
4. Check the live site: the home page opens and `/api/health` shows `"ok": true`.
5. Tell Claude what happened before changing anything else.

What a rollback to V1.1 changes:
- **New pushes to `main` no longer go live by themselves.** Vercel switches off automatic promotion
  after a rollback. `main` still holds V1.2. When a fixed version is ready, it is put live with
  **Promote** on that deployment, which also switches automatic promotion back on.
- **Reports made on V1.2 (format 12) are hidden, not deleted.** V1.1 opens formats 2 to 10 only. The
  V1.2 reports stay stored until they expire and open again if V1.2 is put back within that time.
- **Daily limits keep working.** Both versions use the same daily, monthly and per-visitor counters and
  the same keyed visitor identifier, so nobody gets extra audits from the switch.
- **V1.0 is not involved.** Instant Rollback cannot reach V1.0 once V1.2 has been live. A rollback to
  V1.1 does not restart the visitor-identifier waiting period (part A, point 2); only V1.0 code would.

**Fixing a setting after the V1.2 release (read before any redeploy).** A changed environment variable
only takes effect after a new Production deployment (a Redeploy). That new deployment becomes the live
one, and V1.2's original deployment becomes the Instant Rollback target, so **Instant Rollback to V1.1 is
lost as soon as the redeployed version goes live.** Choose before clicking Redeploy:
- **To keep the way back to V1.1:** first roll back to V1.1 (above), so visitors get V1.1 while you
  work. Then fix the variable, Redeploy the V1.2 deployment and, when it shows Ready, **Promote** it.
  After a rollback Vercel switches off automatic promotion, so the redeploy should not go live by
  itself: before promoting, check it is not shown as the current Production deployment. Once
  promoted, confirm in the Instant Rollback dialog that V1.1 is the deployment it would return to.
- **To fix it in place:** fix the variable and Redeploy. Only do this if you accept that V1.1 can no
  longer be restored by Instant Rollback from that moment.

**How long the way back lasts.** This project keeps old deployments for 30 days (Deployment Retention),
so the V1.1 deployment of 30 November 2026 can be deleted from about 30 December 2026 (it is also kept
while it is one of the last three Ready Production deployments, which the Hobby plan keeps). After that,
Instant Rollback to V1.1 is no longer possible. The code is never lost: `main` at `2e89df6` and the
`v1.1-release-hardening` branch hold it, so V1.1 can still be rebuilt, as a slower, planned change.

## Releasing V1.1 to the live site (checklist, completed)

V1.1 was released on 30 November 2026 (`main` at `2e89df6`). This checklist is kept as the record of
that release. While V1.1 is live, its part E is still the way back to V1.0. For V1.2, use the checklist
above.

Work through this in order. Each part says who does it. Nothing reaches the live site until part C.
None of the checks below runs an audit or uses audit quota.

**A. Before merging (you, in Vercel and Tavily)**

1. **Production settings.** Vercel > Settings > Environment Variables. Look at the names and the
   environment each is set for. You never need to open or copy a value.
   - `SI_VISITOR_HASH_KEY`: present for **Production**, with its own random value (not the Preview's).
     Without it the live site keeps opening saved reports but refuses to start new audits.
   - `SI_KEY_NAMESPACE`: **Preview only**. It must not be set for Production.
   - `GEMINI_RPM` and `GEMINI_RPD`: present for Production (15 and 500 on the current free tier).
   - `DAILY_SCAN_LIMIT` and `PER_VISITOR_DAILY_LIMIT`: optional. If set for Production, check they
     hold the values you want. If unset, the app uses its defaults: `DAILY_SCAN_LIMIT` 2 and
     `PER_VISITOR_DAILY_LIMIT` 1.
   - `TAVILY_MONTHLY_CREDIT_CEILING`: optional. Unset means 800 credits a month.
   - `SI_VISITOR_HASH_KEY_PREVIOUS`: unset (it is only used while replacing the key).
2. **Search credits.** app.tavily.com shows this month's usage. It should match
   `tavilyCreditsReservedOrSpentThisMonth` on the Preview's `/api/health`. If Tavily shows more,
   something else is using the key: lower `TAVILY_MONTHLY_CREDIT_CEILING` before releasing.
3. **The way back exists.** Vercel > Deployments, filter **Production**. The deployment serving the
   live site now is V1.0 (`9bd4f81`, "Redeploy of HxCyx6Kkb", 16 Nov, ID starting `3iP66wUZ9`).
   After the release it becomes the one Instant Rollback returns to (part E). Do not click anything.
4. **The Preview is healthy.** `/api/health` on the release branch's Preview shows `"ok": true`,
   `SI_VISITOR_HASH_KEY` `"set"` and `keyNamespace` `"preview"`.

**B. Checks on GitHub (Claude prepares, you approve)**

5. **CI is green on the exact commit being released.** GitHub > Actions > the newest **CI** run for
   `v1.1-release-hardening` shows a green tick for **Verify on Node 26** (all steps: install,
   dependency check, both type checks, all tests, the page check, the real build, the clean-files
   check, package signatures and the vulnerability check).
6. **A pull request** from `v1.1-release-hardening` into `main`. Before merging, it must show both
   checks passing: **Verify on Node 26** and **Vercel**. Once branch protection is turned on for `main`,
   GitHub enforces this and also refuses direct uploads to `main`. Use the branch route above for
   every change from then on; the quick route in "Updating the site" below no longer works.

**C. Merge and deployment (you merge; Claude can guide)**

7. Merge the pull request with **Create a merge commit**. Do not squash or rebase; the release
   commits stay exactly as tested.
8. Vercel builds the live site from `main` by itself, and GitHub runs CI again on `main`. In
   Vercel > Deployments the newest **Production** deployment should turn **Ready** within about a
   minute. If it shows **Error**, nothing has changed for visitors: the previous version keeps
   running until a build succeeds. Copy the first red lines of its Build Logs and send them to
   Claude. No rollback is needed.
9. **Do not redeploy or merge anything else to `main` for the first day.** On the free plan,
   Instant Rollback can only return to the deployment immediately before the current one. **Any
   additional Production deployment, including a Redeploy of the V1.1 deployment or another merge
   to `main`, can replace the V1.0 deployment as the Instant Rollback target**, after which
   Instant Rollback can no longer return to V1.0. A changed environment variable only takes effect
   after a new deployment, so fixing a setting counts too: see "Fixing a setting after the V1.1
   release" in part E before doing it.

**D. After release: read-only checks (about 5 minutes, no audit)**

10. **`/api/health`** on the live address shows:
    - `"ok": true` and `"notes": []`;
    - `SI_VISITOR_HASH_KEY` `"set"` and `SI_VISITOR_HASH_KEY_PREVIOUS` `"unset"`;
    - `keyNamespace` `"value": "none"` (correct for Production);
    - `geminiLimits` at your RPM and RPD values, and `quota` with your daily limit and the
      Tavily ceiling.

    Opening this page does not start an audit and does not use a daily audit slot. It makes one
    request to Gemini: a model-information check that the model is available. That is not a
    text-generation request, and the app's shared Gemini counter (`requestsSentToday`, used by
    Preview and Production together) does not count it.
11. **Pages.** The home page form, **Privacy and data** (it should mention HMAC-SHA-256 and the
    45-day record), and **Example report** all open without errors.
12. **Compatibility notice: V1.0 reports.** Expected, not a fault.

    > **Reports made on V1.0 (report format 1) cannot be opened by V1.1.** After the release,
    > links to them show "not found". V1.1 opens report formats 2 to 10 only; format 1 has a
    > different structure. The reports are not deleted early: they expire 7 days after they were
    > made, as before. A brand last audited on V1.0 runs as a fresh audit on V1.1 (using one of
    > the day's audits). The reverse also applies after a rollback (part E).
13. **First real audit:** only when you decide to run one. It uses one of the day's audits and
    real Gemini, Tavily and YouTube quota.
14. **Before releasing V1.2: the visitor-identifier check (mandatory).** Moved to "Releasing V1.2 to
    the live site", part A, point 2, where it is done before the merge. The four conditions are
    unchanged.

**E. Going back to V1.0**

**Roll back immediately, without troubleshooting first,** if the failure is serious or widespread:
- the home, privacy or example page fails to load or shows an error for visitors;
- audits from visitors fail or stop partway, again and again;
- the Gemini or Tavily counters rise much faster than one audit's usage (about 17 Gemini requests
  and 9 credits), which could use up the shared allowances;
- anything that shows private data (a key, an IP address or a visitor identifier) on a page or in
  `/api/health`.

**Allow up to about 15 minutes to fix it first** only when the problem is recoverable and visitors
are not otherwise affected, for example `/api/health` showing `"ok": false` because of a single
setting. If it is not fixed within about 15 minutes, roll back. If the fix is a changed setting, it
needs a redeploy: follow "Fixing a setting after the V1.1 release" below.

Do **not** roll back for:
- "not fully set up yet" on new audits: that is `SI_VISITOR_HASH_KEY` missing or invalid for
  Production. Fix the variable instead, and apply it as described in "Fixing a setting after the
  V1.1 release" below.
- V1.0 report links showing "not found": expected (point 12).
- one audit's scores looking odd: scores vary from run to run by design.

**Fixing a setting after the V1.1 release (read before any redeploy).** A changed environment
variable only takes effect after a new Production deployment (a Redeploy). On the free plan, that new
deployment becomes the live one and V1.1 becomes the deployment Instant Rollback returns to, so
**Instant Rollback to V1.0 is lost as soon as the redeployed version goes live.** Choose before
clicking Redeploy:
- **To keep the way back to V1.0:** first roll back to V1.0 (steps below), so visitors get V1.0
  while you work. Then fix the variable, Redeploy the V1.1 deployment and, when it shows Ready,
  **Promote** it. After a rollback Vercel switches off automatic promotion, so the redeploy should not
  go live by itself: before promoting, check it is not shown as the current Production deployment.
  Once promoted, V1.0 is the deployment immediately before it and so the Instant Rollback target
  again; confirm this in the Instant Rollback dialog.
- **To fix it in place:** fix the variable and Redeploy. Only do this if you accept that V1.0 can no
  longer be restored by Instant Rollback from that moment.

How to roll back (in Vercel, no terminal):
1. Open **Deployments**, find the V1.0 Production deployment (16 Nov, `9bd4f81`, ID starting
   `3iP66wUZ9`), open its **...** menu and choose **Instant Rollback**. Use this route: on
   30 November 2026 the dialog opened from the overview page's **Production Deployment** tile showed an
   empty target ("Preview · Deployed , never promoted") instead of V1.0, while the Deployments route
   showed V1.0 as "Previous". If any dialog does not name the V1.0 deployment, do not confirm it.
2. The dialog lists the deployment it will return to. Check it is the V1.0 one from part A, point 3
   (16 Nov, `9bd4f81`, ID starting `3iP66wUZ9`), then confirm. The live address switches within
   seconds; nothing is rebuilt.
3. Check the live site: the home page opens, and `/api/health` no longer lists
   `SI_VISITOR_HASH_KEY` (V1.0 does not use it).
4. Tell Claude what happened before changing anything else.

What a rollback changes:
- **New pushes to `main` no longer go live by themselves.** Vercel switches off automatic
  promotion after a rollback. `main` still holds V1.1. When a fixed version is ready, it is put live
  with **Promote** on that deployment, which also switches automatic promotion back on.
- **Reports made on V1.1 are hidden, not deleted.** V1.0 reads only its own format. The V1.1 reports
  stay stored until they expire and open again if V1.1 is put back within that time.
- **Daily limits keep working**, because both versions use the same daily and monthly counters. Only
  the per-visitor count starts afresh for the rest of that day, so a visitor who ran an audit on
  V1.1 that day could run one more on V1.0, still within the daily limit. A rollback to V1.0 also
  restarts the waiting period for the V1.2 release (V1.2 checklist, part A, point 2), because V1.0
  code writes the old unkeyed visitor counters again.

**The 30-day limit.** This project keeps old deployments for 30 days (Deployment Retention). The
V1.0 deployments were made on 15 and 16 November, so they can be deleted from about **15–16
December 2026**. After that, Instant Rollback to V1.0 is no longer possible. The code itself is
never lost: `main` before the merge (`9bd4f81`), the `backup-v1.0-original` branch and the original
zip all hold it. V1.0 could still be rebuilt from them, but that is a slower, planned change, not an
emergency switch.

If Instant Rollback is not offered, or lists a deployment other than V1.0 (for example because a
second deployment reached Production after the release), do not pick a different one. Stop and ask
Claude: the safe route then depends on what is live.

## Updating the site after the code changes

This is the quick route, straight to the live site. For anything you want to test first, use
the branch route in the section before this one. Once branch protection is turned on for `main`
(see the V1.1 checklist above), GitHub refuses direct uploads to `main` and this route stops
working: use the branch route and a pull request instead.

When Claude sends a new zip, the site is updated by replacing the files on GitHub. Vercel
rebuilds by itself about a minute later.

1. Unzip the new file and open the folder it creates. (Check you are in the new folder and not
   an older copy: the new one has the newest date.)
2. On your repository page on GitHub click **Add file > Upload files**.
3. Select everything inside the folder **except `tests`** and drag it onto the page, exactly
   as in Step 3. Files with the same name are replaced and new files are added.
4. Scroll down and click **Commit changes**.
5. On vercel.com open the project and watch **Deployments**. The newest one should turn
   **Ready**. If it says **Error**, open it, copy the first red lines of the Build Logs and
   send them to Claude. The live site keeps running the previous version until a build succeeds.
6. Your keys and settings stay as they are. Nothing needs re-entering.

A code update can change the format of saved reports. When it does, the same brand runs as a fresh
audit (which uses one of the day's audits). Reports saved before the update keep opening only if the
new version reads their format (V1.1 reads formats 2 to 10, V1.2 formats 2 to 11); otherwise their
links show "not found" until they expire.

## Changing things later

- **Edit the eight questions per category:** `lib/audit/questions.ts`. Change the date in
  `QUESTION_BANK_VERSION` when you do.
- **Change a limit:** edit the environment variable in Vercel and redeploy.
- **Daily reset time:** set by `QUOTA_TIMEZONE` (default `America/Los_Angeles`, midnight Pacific time).
  See Step 7. The "limit reached" messages name the reset time from the same setting.
- **Replace `SI_VISITOR_HASH_KEY`** (for example if you think it was seen by someone). Do this for one
  environment at a time:
  1. Add `SI_VISITOR_HASH_KEY_PREVIOUS` (type Secret, same environment) and give it the value that
     `SI_VISITOR_HASH_KEY` has now. The value cannot be read back from Vercel, so copy it from your password
     manager. If you no longer have it, skip this step: the only effect is that a visitor who already
     ran an audit today can run one more today, still within the daily limit.
  2. Give `SI_VISITOR_HASH_KEY` a new random value, made as in Step 5, and redeploy.
  3. After the next daily reset (midnight Pacific time), delete `SI_VISITOR_HASH_KEY_PREVIOUS` and
     redeploy.

  `SI_VISITOR_HASH_KEY_PREVIOUS` is optional and only used during these steps. Leave it unset at all other
  times. If it is set but not usable, new audits are refused just as with a bad `SI_VISITOR_HASH_KEY`.
- **Content Security Policy (report-only).** Every page sends a `Content-Security-Policy-Report-Only` header,
  set in `next.config.ts`. In this mode the browser only *reports* what the policy would block, as messages
  in its developer console; it blocks nothing, so the policy cannot break the site. No report address is
  configured, so nothing is sent anywhere and there is no extra service or cost. To check it, open the site,
  open the browser's developer tools (Console tab), load a few pages, including a report, and look for
  messages that mention `Content-Security-Policy`. On Preview deployments, Vercel's own toolbar may appear in
  those messages; that comes from Vercel, not from Shelf Index. Do not switch the header to the enforcing
  `Content-Security-Policy` until those reports have been reviewed; that is a separate decision.
- **Replace one file:** on GitHub open the file, click the pencil icon, paste the new
  content, and commit. Vercel redeploys by itself.
