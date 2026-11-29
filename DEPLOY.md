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
  `"ok": false` with the reason. Nothing breaks permanently: fix the value and redeploy.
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
- Daily limits reset at midnight Pacific time (3 a.m. in New York).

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

## Updating the site after the code changes

This is the quick route, straight to the live site. For anything you want to test first, use
the branch route in the section before this one.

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

A code update can change the format of saved reports. When it does, reports saved before the
update are no longer shown, and the same brand runs as a fresh audit (which uses one of the
day's audits).

## Changing things later

- **Edit the eight questions per category:** `lib/audit/questions.ts`. Change the date in
  `QUESTION_BANK_VERSION` when you do.
- **Change a limit:** edit the environment variable in Vercel and redeploy.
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
- **Replace one file:** on GitHub open the file, click the pencil icon, paste the new
  content, and commit. Vercel redeploys by itself.
