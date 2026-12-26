# Alumni League Arizona

A public website for Arizona high school alumni athletics, backed by a real database. AI does most of the updating, and nothing goes live until an admin approves it.

| Folder | What it is |
|---|---|
| `site/` | The public website (`index.html`), the admin review page (`admin.html`), and `config.js` for your keys |
| `supabase/` | The database: `schema.sql` (tables, access rules, approval functions) and `storage.sql` (photo storage) |
| `worker/` | The AI research worker: finds schools, alumni honors, college and pro athletes, and news |
| `.github/workflows/` | Runs the AI research every Monday, and deploys the site to GitHub Pages |
| `build/` | The script that made `site/index.html` from the Claude prototype (you don't need it to run the site) |

## Private preview (development lock)

The site starts **locked**. Until you open it, visitors see a "Private preview" sign-in screen instead of the site. Only admins and the people on the preview list can get past it, browse records or send submissions. This isn't just a screen: the database's access rules refuse to send any records to anyone else. Search engines are also asked not to list the site.

- **To let someone preview it:**
  1. Create their account in Supabase under **Authentication → Users → Add user**, with **Auto Confirm User** ticked, and give them the email and password.
  2. On `admin.html`, open **Preview access** and add their email.
- **To launch:** on `admin.html`, go to **Preview access → Open the site to everyone**. You can lock it again the same way.
- **What the lock doesn't hide:** the site's HTML, styles and scripts are public files on GitHub Pages, and so is the repository if it's public. They contain the design and the publishable key, but no records. Photos in the public `media` bucket can be opened by anyone who has a photo's exact address. The addresses are long and hard to guess, and they're never shown to locked-out visitors.

## Athlete profiles
Every athlete has a profile page, reached from the Alumni Database, the Awards and College Bound lists, and school pages. A profile can hold:
- a bio, height, weight and social media links (Instagram, X, TikTok, YouTube, Hudl, website)
- any number of photos and videos: uploaded files (videos up to 50 MB) and YouTube, Vimeo or Hudl links
- team photos: profiles automatically show the school's team photos from the athlete's last four high school seasons; admins can also tag athletes in any team photo with **Tag athletes** on the slideshow
- the record's sources and how it was verified (from imports)

Admins' additions go live right away; everyone else's wait in the review queue.

## Bulk import
On `admin.html`, the **Import** tab loads a CSV in the format of `supabase/athletes-import-template.csv`:
1. It checks the file first and lists anything it had to skip.
2. It then imports in batches. Existing athletes (same name, sport and school) are updated rather than duplicated, and missing schools are created.
3. Every import can be undone from the same tab.

`build/clean_all_time_sheet.py` converts the "Arizona High School Athletes All Time" sheet into that format.

## Program logos (/program)

Admins manage the logo of every high school, college and pro team or league at **/program/** (for example `https://sunamee.github.io/alumni-league/program/`). The site shows the real logo wherever one is set (alumni database, College Bound, awards, athlete profiles, the school directory and school pages) and keeps the initials badge everywhere else, including when a logo image fails to load.

- **Find new programs** adds every school, college and pro team in the athlete records and refreshes the alumni counts (it also runs each time the page opens).
- **Add logo / Edit**: upload a file (PNG, JPG, WebP, GIF or SVG; it's converted to a PNG of at most 512 px and saved under `logos/` in the `media` bucket) or paste a logo's `https://` address. With "Save a copy" checked the page tries to copy the image into storage; if the other site doesn't allow it, the logo stays linked.
- **AI suggestions**: the weekly worker's `logos` job looks for the official page of each program without a logo, reads the logo image from it and leaves it as a suggestion. Nothing changes on the site until you click *Use this logo*.
- Deep links: `/program/#college/university-of-arizona`, `/program/#school/hamilton-high-school`, `/program/#pro/gnb`.

Starter logos: `supabase/program-logos-seed.sql` (built by `build/seed_logos.py`) sets ESPN logos for the NCAA Division I colleges in the Arizona sheet (ESPN team ids from the ncaahoopR dataset), the MLB, NFL, NBA, WNBA, NHL and MLS league logos, and the NFL teams. Pro Football Reference codes shared by several franchises (STL, BOS) are left for an admin. Re-running it never overwrites a logo an admin set. Team and school logos are trademarks of their owners: link or copy them only where your use is permitted, and replace any you don't have permission to use.

## Home page ads

The home page has two ad places: a **728×90 leaderboard** below the top stories and a **300×250 medium rectangle** in the right column (both scale down on phones). Add, schedule, pause and delete ads on **admin.html → Ads**: upload the advertiser's artwork at the exact size (or double size for sharp screens), the link it opens, optional start and end dates (Arizona time) and a weight for rotation. Ads open in a new tab and are marked `rel="sponsored"`.

With no ad running, each place shows an original sample ad (a sportswear-style and an airline-style design, labeled "Sample ad"). Set `showExamples: false` in `config.js` at launch to leave empty places hidden instead. Use an advertiser's name and artwork only with their agreement, and use the artwork they supply.

## Rivalry Talk forum

A discussion forum on the Rivalry Games page. Anyone who can view the site can read; posting needs an account and a display name, and people must agree to the rules first. Every topic, reply and display name is checked in the database against a blocked-language list (profanity, sexual or NSFW content, slurs), including look-alike spellings (`sh1t`, `f*ck`, `f u c k`). Blocked posts are refused with a warning, and **3 blocked posts in 24 hours ban the account automatically**. Anyone signed in can report a post. Admins can hide posts, pin or hide topics and ban authors right on the forum, and manage reports, bans and the word list on **admin.html → Forum**. Set up with `supabase/forum.sql` (run after `schema.sql`; safe to re-run). Re-running `schema.sql` resets access rules, so run `forum.sql`, `registrations.sql` and `rankings.sql` again after it.

## Registration

The **Register** button in the header opens `#register`, where coaches, players and school administrators answer: role, title, email (from their account), high school, graduation year, college, pro teams, awards and honors, whether they'd play or coach in an alumni game or share fundraising information, and up to 10 alumni players to invite. Registering needs an account so people can come back and update their answers. Only the person and admins can read a registration. Admins see them on **admin.html → Registrations** and can download the registrations and the invite list as CSV files to send invitations from an email tool (the site doesn't send email itself). Set up with `supabase/registrations.sql`.

## All-Time Top 25 voting

`#vote/<sport>/<position-group>` (for example `#vote/football/quarterbacks`; **Top 25** in the main menu). Signed-in fans build their own Top 25 for a sport and position group, give a reason (10–500 characters) for every pick, and can update or remove their ballot later. The community list adds ballots up: #1 earns 25 points, #25 earns 1. Reasons use the same language filter, strikes and bans as Rivalry Talk, and admins can hide a ballot from the reasons list. Position groups come from the athletes' position codes (QB, WR, P, OF…). Set up with `supabase/rankings.sql` (after `forum.sql`).

## Quick-pick programs

The athlete form's high school, college and new pro team(s) fields, and the Register form's high school, college and pro team(s) fields, are quick-pick dropdowns drawn from the programs list on /program, each with its logo. Picking a school also fills the city; picking a college sets its level. Typing a name that isn't listed still works. Logos also match short names now ("Peoria" uses Peoria High School's logo, "Arizona State" uses Arizona State University's), and the database links a school typed as "Peoria" to Peoria High School when it's saved.

## Alumni Database filters and honors

The Alumni Database has drop-down filters for sport, Male/Female, graduation year (a decade or a single year), college attended, pro team, honors and awards, and college level, plus a Sort by menu (newest or oldest class, name, most honors) and Clear filters. Honors and awards cover Player of the Year, All-State, All-Conference, All-League, All-Region, First-Team, Second-Team and Honorable Mention, plus All-American, Gatorade Player of the Year, State Champion, All-City, Hall of Fame, drafted by a pro team, and Olympic or international. Honors can carry a first/second/third-team level; the athlete form has the full list and a Male/Female field.

To fill in gender, honors, accolades, draft and international notes for athletes already loaded, upload the original research sheet (`Arizona_High_School_Athletes_All_Time.csv`) on **admin.html → Import**. The page recognizes it and updates matching athletes (name + sport + high school) without adding new ones. Set up with `supabase/accolades.sql` (after `schema.sql`).

## How updates happen

All three sources feed one **review queue**. An admin approves or rejects each item on `admin.html`, and can edit it first.

1. **AI research (weekly).** Every Monday the worker picks the next 25 schools (configurable) and asks Claude, with web search, for graduated alumni who earned All-State, All-League (All-Region) or Honorable Mention honors, played in college or turned pro, plus recent alumni news. The worker compares what it finds with the database, so the queue only gets *new* athletes, *new* honors and *changed* colleges or pro teams. All 270-odd schools are covered every 11 weeks or so.
2. **Page reading (weekly).** On the admin **Sources** tab you list pages you have permission to read, such as school athletics news pages, booster pages and RSS feeds. The worker checks `robots.txt`, reads each page, skips pages that haven't changed, and queues what it finds.
3. **Visitors (any time).** Visitors with an account (email and password) can add an athlete, suggest a correction, request a removal, post a story or send a team photo for any school, sport and season. Every one of these needs an admin's approval before it appears.

Safeguards built into the worker and the database:
- **Alumni only.** Anyone with a graduation year after the current year is dropped, so current students never appear.
- **Real sources.** Each AI item must cite a page that the search actually returned. Made-up links are discarded before they reach the queue.
- **Athletic facts only.** No contact details, family, health or discipline.
- **No repeats.** Every suggestion has a fingerprint, so the AI never suggests the same thing twice, even after a rejection.
- **Admins only.** Only admins can publish. Visitors' photos sit in a private inbox until they're approved.
- **Removals.** Approving a removal request hides the athlete right away.

## Setup (about 45 minutes)

### 1. Create the database
1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste all of `supabase/schema.sql` and run it. Then do the same with `supabase/storage.sql`.
3. Go to **Authentication → URL Configuration**. Set **Site URL** to your site's address (e.g. `https://alumnileagueaz.com`) and add it to **Redirect URLs**, along with `https://alumnileagueaz.com/admin.html`. Confirmation and password-reset emails link back to these.
4. Set up password accounts under **Authentication → Sign In / Providers → Email**:
   - Keep **Email** turned on.
   - Keep **Confirm email** turned on, so nobody can submit from an address they don't own.
   - Set the **minimum password length** to at least 10. The site asks for 10.
   - If your plan offers **leaked password protection**, turn it on.
5. Supabase's built-in email is meant for testing and sends only a few emails an hour, and every new account and password reset sends one. Before launch, connect your own email service under **Authentication → Emails → SMTP Settings**.

### 2. Connect the website
1. In Supabase go to **Project Settings → API Keys**. Copy the **publishable key** (`sb_publishable_…`) into `site/config.js` as `supabaseAnonKey`, and the **Project URL** (Project Settings → Data API) as `supabaseUrl`. The publishable key is safe to publish, because the access rules protect your data. **Never put a secret key (`sb_secret_…`) in the site.**
2. Put this whole folder in a GitHub repository and push it to `main`.
3. In the repository go to **Settings → Pages** and set **Source** to **GitHub Actions**. The **Deploy site** workflow publishes `site/` every time it changes. To use your own domain, add it under **Settings → Pages → Custom domain** and point your DNS at GitHub (the same steps you used for sunamee.com).

### 3. Make yourself an admin
1. On your site, select **Sign in**, then **Create an account**. Confirm your email from the message you get.
2. Open `https://your-site/admin.html` and sign in with that email and password.
3. The page shows a line of SQL with your account id. Run it in the Supabase SQL editor. It looks like this:
   `insert into admins (user_id, email) values ('…your id…', 'you@example.com');`
4. Reload `admin.html`. You'll see the review queue. Add other admins the same way. Anyone else who signs in can only send things for review.

### 4. Turn on the AI research
1. Get an API key at [console.anthropic.com](https://console.anthropic.com). Web search must be enabled for your organization there.
2. In the GitHub repository go to **Settings → Secrets and variables → Actions** and add three **secrets**:
   - `SUPABASE_URL`: your Project URL
   - `SUPABASE_SECRET_KEY`: a secret key (`sb_secret_…`) from Project Settings → API Keys. It bypasses the access rules, so keep it only here.
   - `ANTHROPIC_API_KEY`
3. Optional **variables** on the same page:
   - `BATCH_SCHOOLS`: schools per week, default 25
   - `MAX_SEARCHES`: web searches per school, default 8
   - `MODEL`: default `claude-sonnet-5-5`
   - `SITE_URL`: shown in the page reader's user agent
4. Open **Actions → AI research → Run workflow**, choose **discover-schools** and run it. This finds the AIA member schools, conference by conference.
5. On `admin.html` the schools appear with an **Approve all** button. Spot-check a few, then approve. The school directory and school pages fill in.
6. From then on, the **weekly** job runs every Monday by itself. Run **discover-schools** again each summer to pick up new schools.

### 5. Team photos
Each school page has sport tabs and a slideshow that moves through that team's photos season by season. Photos come from:
- **Admins:** use **Submit a team photo** or **+ Add a season** on the school page. Admin photos go live right away.
- **Coaches, parents and alumni:** they use the same buttons. Their photos wait in the queue with a permission checkbox.

The AI does not copy photos from other websites, because team photos belong to their photographers and schools. Ask schools and booster clubs for their archives instead.

## Costs and usage
- **Supabase:** the free plan is enough to start. Check Supabase's pricing page for its current limits on database size, photo storage and monthly users.
- **Claude API:** you pay per token and per web search. Every run's searches and tokens are logged on the admin **AI runs** tab. To control cost, change `BATCH_SCHOOLS`, `MAX_SEARCHES` or `MODEL`. Run a small batch first (Run workflow, batch `3`) to see the cost per school.

## Good practice for a public site about real people
- Accounts are only for sending things for review: visitors never need an account to browse. Each submission is tied to the account that sent it (the `submitted_by` column), so admins can follow up or deal with abuse. Visitors never see anyone else's account.
- Publish a short privacy page and a contact address for corrections and removals. Act on removal requests quickly.
- Only list pages on the Sources tab whose terms allow automated reading. Don't add MaxPreps, Hudl or similar sites unless you have their permission. The AI research reads public search results and links to them instead.
- Keep a person approving AI items, especially early on, while you learn how reliable each kind is.

## Testing
- `cd worker && npm install && npm test` runs the worker's cleaning and matching tests.
- Before delivery, everything was also tested end to end on a local Postgres with PostgREST and a stand-in Claude API:
  - access rules for anonymous visitors, signed-in fans and admins
  - accounts: create an account, confirm the email first, wrong password, password reset, sign in, and choosing a new password from the reset email
  - forms ask for sign-in before they open, so nothing typed is lost
  - school discovery, then bulk approval
  - weekly research, with current students and made-up links dropped and no duplicates on repeat runs
  - a visitor's submission, then admin approval, then the record showing on the public site
  - school pages and the team photo slideshow

## Example mode
With `config.js` left blank, the site runs on clearly labeled example athletes, stories and schools, so you can preview the design. After the database is connected, examples show only while it's empty. Set `showExamples: false` to turn them off completely.

## Rivalry games

Run `supabase/rivalry.sql` once (already applied to the live project). Add games on admin.html → Rivalry games: name, sport, date, start time, doors, venue, and home and away teams. Upcoming games appear in the Rivalry Games page's matchup banner (left/right arrows, swipe or keyboard arrows), in its Upcoming rivalry games grid (next 10, 5 across) and in the home page's Upcoming Events (next 3). Played games drop off the next day. With no upcoming games, labeled example games are shown. Ticket reservations and the fundraising meter still belong to the Copper Cup game.

## Team photo tags

Run `supabase/phototags.sql` once (already applied to the live project). Anyone signed in can open a team photo (school page or a player profile), choose Tag a player, click on the player and pick their name. Admin tags show immediately; other tags wait in admin.html → Review → Photo tags waiting for review. Tagged players get a marker that opens their profile and social links, a spotlight when the photo is opened from their profile, and close-ups ("Seen in team photos") in their About section; with no main photo, the newest close-up becomes their profile picture.

## Arizona Republic football import (2022–2026)

`data/imports/arizona-republic-football-2022-2026.csv` was imported on 2026-12-26: 613 players (588 new, 25 existing updated), 31 new schools and 694 honors. First-team and All-Arizona selections are stored as All-State (First Team), honorable mentions as Honorable Mention, Offensive/Defensive Player of the Year as Player of the Year; each note starts "Arizona Republic". Player of the Year finalists went into high school accolades; Coach of the Year rows were not imported. Everything new carries `import_batch = 'azrepublic-football-2022-2026'`, so it can be removed with `delete from awards where note like 'Arizona Republic%'; delete from athletes where import_batch = 'azrepublic-football-2022-2026'; delete from schools where import_batch = 'azrepublic-football-2022-2026';`.
