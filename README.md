# Match Tagger: website with online storage

Your videos and tags live in your own online storage at Cloudflare. Upload a video once, then watch, tag and cut clips from any computer and any browser. No OneDrive app needed.

The folder setup (a Match Tagger folder in OneDrive) still works too. You choose when you open the site.

## What's in this zip

| Folder | What it is | Where it goes |
|---|---|---|
| `match-tagger-site` | The website | Cloudflare Pages (published from GitHub) |
| `storage-service/worker.js` | The small storage service that guards your videos | Cloudflare (copy and paste) |

## What it costs

- **Cloudflare Workers** (the storage service): free plan.
- **Cloudflare R2** (the storage itself): the first 10 GB are free, then about $0.015 per GB per month. Watching and downloading your own videos costs nothing extra. A season of full matches (around 100 GB) comes to roughly $1.50 a month.
- Cloudflare asks for a payment method before you can turn on R2, even if you stay within the free 10 GB.

---

## Setup part 1: Cloudflare (about 15 minutes)

### 1. Create an account

1. Go to **dash.cloudflare.com/sign-up**, sign up with your email and confirm the email.
2. You do not need to add a website or domain. Skip that if Cloudflare asks.

### 2. Turn on R2 and create the storage bucket

1. In the left menu, open **R2 Object Storage** (it may sit under **Storage & Databases**).
2. Click **Purchase R2 Plan** / **Get started** and add a payment method. You stay on the free tier until you go past 10 GB.
3. Click **Create bucket**.
4. **Bucket name:** `match-tagger`
5. **Location:** leave it on **Automatic**, or pick **Western Europe** as a location hint.
6. Click **Create bucket**. Leave it **private**: do not turn on public access.

### 3. Create the storage service (a "Worker")

1. In the left menu, open **Workers & Pages** (under **Compute**).
2. Click **Create** → **Create Worker** / **Start with Hello World!**.
3. **Name:** `match-tagger-storage` → click **Deploy**.
   - If Cloudflare asks you to pick a **workers.dev subdomain**, choose something short, for example your name.
4. Click **Edit code**.
5. Delete all the example code in the editor.
6. Open `storage-service/worker.js` from this zip in Notepad (Windows) or TextEdit (Mac), select everything, copy it, and paste it into the editor.
7. Click **Deploy** (top right).

### 4. Connect the bucket to the Worker

1. Go back to your Worker `match-tagger-storage` (click its name at the top, or via **Workers & Pages**).
2. Open **Bindings** (or **Settings** → **Bindings**) → **Add binding** → **R2 bucket**.
3. **Variable name:** `BUCKET` (capitals, exactly like that).
4. **R2 bucket:** `match-tagger`.
5. Click **Add binding** / **Deploy**.

### 5. Set your password

1. In your Worker, go to **Settings** → **Variables and Secrets** → **Add**.
2. **Type:** **Secret**.
3. **Variable name:** `ADMIN_PASSWORD` (capitals, exactly like that).
4. **Value:** the password you want to log in with. Make it long, for example four random words. Anyone with this password can see and delete your videos.
5. Click **Deploy**.

### 6. Check it

1. On your Worker's page, find its address. It looks like `match-tagger-storage.yourname.workers.dev`.
2. Open that address in your browser. You should see:
   **"Match Tagger storage is ready."**
3. If it says something is missing, redo step 4 or 5. The names `BUCKET` and `ADMIN_PASSWORD` must match exactly.

Write down the address. You need it to log in.

---

## Setup part 2: the website

1. The website is published by **Cloudflare Pages** straight from the GitHub repository `match-tagger`. Every change pushed to `main` is online about a minute later, free (up to 500 updates a month).
2. Pages settings, in case you ever set it up again (**Workers & Pages** → **Create application** → **Pages** → **Connect to Git**): production branch `main`, framework preset **None**, build command empty, build output directory `match-tagger-site`.
3. The old Netlify site is no longer used (Netlify charges credits for every update).
4. Open your site.
   - **First time on this computer:** choose **Use online storage**.
   - **Already using a folder:** click the status at the top right → **Switch to online storage**.
5. Fill in your storage address (`match-tagger-storage.yourname.workers.dev`) and your password → **Log in**.

At the top right you now see **Saved online**.

### Bring your work over

- **Matches and tags:** if you used this browser before (with the folder or without), all matches in it are uploaded automatically when you log in. On another computer, log in there once as well and its matches are added too.
- **Matches from the Claude version:** **Analyses → Open backup** and choose a backup file you saved there.
- **Videos:** click **Saved online** (top right) → **Upload videos** and select your match videos. You can select many at once. Matches that were tagged on a video with the same file name are linked automatically.

---

## Calendar, week planner and match pages

The site opens on the **Calendar**. From there you plan everything:

- **Month calendar:** every training, day without training and match. Click a day to set training times and location, or to mark it "No training" with a reason. **Standard week** fills a whole month in one go.
- **Export the month:** **Export** gives a PDF or PowerPoint slide (dark, or light for printing) and a calendar file (.ics) for Google, Outlook or Apple Calendar.
- **Week planner:** click a week number (or **Week** at the top). Plan staff, gym, warm-up and kern forms per day, add coaching notes, and download the week as PDF or PowerPoint, with a detail slide per training. Times and locations come from the month calendar and changes go both ways.
- **Matches:** **+ Match** (or click a day) adds a match. Each match has its own page:
  - **Squad:** pick up to 20 players from your squad. The selection becomes the lineup in the tagger, where you choose the starting XI.
  - **Selection slides:** download the selection .pptx in the original YLA template, with times worked out from the kick-off and an optional opponent logo.
  - **Video:** link a video from your storage or upload one, then **Open in tagger** (or **Tag live** during the match).

### Training attendance

Click a training day in the calendar → **Take attendance**. For each player choose **P** (present), **A** (absent: type the reason next to her name, earlier reasons are suggested), **I** (injured) or **NT** (national team). **Mark the rest present** fills in everyone left. Attendance % = present out of all sessions except national team call-ups. Older marks were converted: late → present, excused → absent with the reason "Excused".

### Bringing over the old Week Planner and Wedstrijdplanner

Your old planners' data comes as a file, `planner-import.json`. On the Calendar page, scroll down and click **Import planner data**, then choose that file. It adds your month calendar, your saved week plans and all fixtures with their squads. Matches that are already in the app (same date and opponent) are updated instead of duplicated, and players are matched to your squad by name.

## Player photos

- **One player:** open her page and click the number box (**+ Photo**) at the top left, or drop a photo on it. Click the photo later to change it. **Edit player** → **Remove photo** removes it.
- **Many at once:** on **Players**, click **Add photos** and select all the files. Name each file after the shirt number (`49.jpg`) or the player (`Debaermaeker Emma.jpg`). Files that don't match are listed so you can add them on the player's page.
- Photos are cropped to a portrait (the top of the picture is kept) and shrunk to a small JPG, then saved in your storage (`Data/photos`) so they show on every computer. Each browser also keeps a copy, so they load instantly and work offline.
- Use JPG or PNG. iPhone photos in HEIC format may not open in Chrome: share them as JPG first.

## Matches without video (entered by hand)

For a match you didn't film and didn't tag live, type in what happened.

- **Start:** on the match page click **Enter result by hand** (or, under Video, **No video: enter the result by hand**). For a match that isn't in the calendar yet: **New match** → **Create and enter by hand**.
- **Line-up:** for each player choose **Start**, **Bench** or **–** (not in the squad). Players picked for the matchday squad are already on the bench.
- **Match length:** half length, plus added time if you know it.
- **What happened:** add **Goal** (scorer, assist or own goal by the opponent), **Goal against**, **Substitution** (off and on), **Yellow card** and **Red card**, each with its minute: `23`, `45+2`, or `HT` for a change at half-time. In a 40-minute half the second half starts at minute 41. Rows sort themselves by minute.
- The page checks as you type (a substitute who was already on, a scorer who wasn't on the pitch) and shows each player's minutes straight away.
- The match then counts everywhere: score, report, minutes, goals and assists, the players chart and the 50% line. **Edit match data** on the report or match page opens it again.
- A match that was tagged on video keeps its data from the tagger and can't be entered by hand.

## Overview and menu

- **Landing page:** the site opens on the **Overview**. The Match Tagger logo at the top of the menu also takes you there.
- **Arrange the menu:** click the sliders button at the bottom of the left menu. Drag the pages into the order you want, or use the arrows. The eye hides or shows a page. The pages under **Video** can be reordered within Video. **Reset** brings back the standard menu and **Done** closes it.
- **Overview tiles:** click **Edit tiles** above the tiles. You can rename a tile and change its text, move it left or right, give it the blue highlight (★), remove it (×) or add a tile for any page. **Reset** brings back the standard four.
- The menu and the tiles are saved online, so they look the same on every computer and phone you sign in on.

## Match types

Every match is a **Competition**, **Cup** or **Friendly** match. Pick it in the **Match type** dropdown when you add a match (calendar **+ Match** or **New match**), on the match page (**Edit match**) or in the tagger under **Setup**. Existing matches count as Competition.

- **Colours:** competition yellow, cup purple, friendly teal, in the calendar, its PDF/PowerPoint export, and as a small label in the match lists.
- **Filter:** next to **Season** you find **Matches: All / Competition / Cup / Friendly**. It applies to Analyses, Players (cards, table and chart, including the 50% line and the PDF), each player's page and Team. The choice is remembered in this browser. The Overview always shows all matches.

## Availability and playing time

On a match page, under **Squad**, every squad player who is not selected gets a reason: **Coach's decision** (default), **Injured**, **Streepjes** or **Other, not selectable** (type the reason). You can set the same on the **Match data** page for matches entered by hand. If a player was marked injured at the last training, the list says so.

- **Her 50% target only counts matches she was available for.** Injured, streepjes and other leave the match out; a coach's decision (or sitting on the bench) keeps it in.
- **Players chart, Minutes:** each bar is the length of all the team's minutes and shows minutes played (blue), available but not played (light blue) and not available (striped: red injured, orange streepjes, grey other). The orange tick is her own 50% mark, the % is her share of her available minutes, and **Lowest % first** puts the players who need minutes on top. **Per available match** divides by the matches she was available for. The PDF export shows the same.
- **Player page, Playing time:** her % of available minutes, above or below 50%, and a column per match filled to the minutes she played, with NS / INJ / STR / OTH when she was not selected. Click a column to open that match.

## Several players in one play

A clip can belong to more than one player, so everyone involved in a press, a build-up or a goal finds it on her own page.

- **While tagging:** click the first player, then **+ More players** in the pop-up and tick the others (or Shift-click them on the pitch). Then choose the tag. The extra players stay selected for further tags of the same moment.
- **Afterwards:** in the **Events** list, click the people icon of an event and tick the players involved.
- The first player stays the main player: goals, assists and the other stats count only for her. The others get the clip on their player page as "(involved)", with its own filter, and it is included when you export their clips.

## Player portal (test phase)

Players get their own login page where they watch the matches and clips you share, and comment on clips. It needs **version 3.4 of the storage service** (3.1 added the match timelines, 3.2 the season numbers, 3.3 her photo, 3.4 the practice ranking):

1. Cloudflare → **Workers & Pages** → **match-tagger-storage** → **Edit code**.
2. Select all the code, delete it, paste the new `storage-service/worker.js` from GitHub, click **Deploy**. Your bucket, password and videos stay as they are.

Then open **Portal** in the top menu.

- **Names:** players see names exactly as you typed them in **Players**. Renaming a player never changes her username. Goals on the player's timeline show the scorer and the assist in full.
- **Logins:** every player in your squad (not "other team") gets an account automatically.
  - **Username:** first and last name without spaces, for example `LizDeBlock`. You can change it in the table.
  - **Starting password:** shirt number + username, for example `78LizDeBlock`. She must choose her own password at her first login.
  - **Copy invite** gives a ready WhatsApp message with the link, username and starting password.
  - **Reset password** puts it back to the starting password and logs her out everywhere.
  - Passwords are stored scrambled (salted hashes): nobody can read them, you included.
- **Test account:** username `test`, starting password `test`. It sees everything you share, like a player who is in every batch.
- **Player page:** **Copy player link** / **Open player page**. Players don't need your storage password: their login only opens what you share.
- **Matches players can watch:** tick a match to show its full video to the whole team.
- **Clip batches:** **New batch** → name and optional message → who gets it:
  - **Each player: her own clips** — the main player, the assist and the players involved;
  - **Whole team**;
  - **Choose players**.

  Pick the clips (by match, tag or player) and **Publish batch**. **Edit** and **Unpublish** change it later.
- **Notes:** the note you add to a tag in the tagger shows on the clip for the player (in the list and under the video). Published batches are a snapshot: notes and other changes you make later reach the players the next time you open **Portal**.
- **Match timeline:** each match a player can open shows a timeline under the video: kick-off, half-time and full time, the goals (blue for us, red against, with the minute and scorer) and her own clips as coloured blocks. Below it the same moments as a list with the score after each goal. Tap a moment to jump there. Matches where you only shared her clips (not the full video) are listed too, marked "Your clips only"; there she can play her own clips only.
- **Scoreboard:** the top right of the video shows the score and the match clock as the video plays, also when she watches a clip. It uses your kick-off, half-time and full-time marks from the tagger, so set those for every match you share. After you change a match, open **Portal** once so the players get the new timeline.
- **Her card:** her landing page greets her by her full name and shows her photo (the one you uploaded in **Players**) with her goals, assists and matches this season. Each player only gets her own card. The numbers update every time you open **Portal**.
- **Practice goals and assists:** on a training day in the calendar (Fridays show it automatically, other days via *Keep practice goals and assists*) tap + and − next to each player. Players marked absent, injured or national team are left out. The season standings are under the list, and the player page in **Players** shows her totals and place. Players see their practice goals and assists on their card within a few seconds; tapping a number opens the team ranking with her place highlighted (equal numbers share a place).
- **Comments:** players comment on any clip; each conversation is private between you and that player. Reply under **Comments** on the Portal page; threads waiting for an answer are marked. **Watch and reply** opens the clip she commented on, plays it (it stops at the end of the clip, or keep playing), shows your note and the conversation, and lets you answer right there.

## Players chart

On **Players**, click **Chart** (next to Cards and Table).

- **Show:** minutes played, appearances, starts, training attendance, or any stat you tag (goals, assists, shots, recoveries…).
- **Total / Per match / Per 90 min:** per match divides by appearances; per 90 uses the minutes each player actually played.
- **The dotted line** is the average of the players on the chart, so it moves when you hide or show players.
- **Minutes** use each player's availability: see *Availability and playing time*.
- **Export PDF** saves the chart as an A4 page with both lines and the legend. Long squads continue on a second page.
- **Players x of y:** pick who is on the chart. **All**, **None**, **Only players with minutes** and **Hide other team** are quick filters; click a name to add or remove her. Your choice is remembered in this browser.
- The season picker at the top applies to the chart too.

## Tactics board

Open **Tactics** in the top menu. Every board is saved automatically to your folder or online storage, so it is on every computer you log in from.

- **Add your players:** click a name in **My players** to place her on the pitch, or drag the name onto the spot you want. Each player is a circle with her shirt number and name. A tick shows who is already on the board. Clicking her again selects her on the pitch.
- **Add other things:** under **Add**, click or drag a numbered player, an opponent, a ball, a cone or a mini goal.
- **Shapes:** pick a formation and click **Our team 1–11** or **Opponents 1–11**. Use **Line-up from** to place the starting XI of a tagged match. A shape replaces the players of that team; **Undo** brings them back.
- **Draw:** choose **Pass**, **Run** (dashed), **Dribble** (wavy), **Line**, **Draw** (freehand), **Area** or **Text** and drag on the pitch. Select an arrow and drag its white dot to curve it.
- **Edit:** click anything to select it. Change the number, name, team or colour in the bar above the pitch, drag to move, press Delete to remove. Ctrl+Z / Ctrl+Y undo and redo. Double-click a player or a text to edit it.
- **Pitch:** full pitch, full pitch upright, half pitch or no lines; grass or white (best for printing); small, medium or large players; short, full or no names.
- **Boards:** **New board**, **Duplicate** (handy for step 1, step 2…), **Rename** and **Delete** at the top.
- **Export:** **Export PDF** makes an A4 page with the board and your notes. **All boards PDF** puts every board in one file. **PNG** gives an image for WhatsApp or a slide.

## Presentations

The **Presentations** tab makes PowerPoint-style decks and presents them full screen, with your clips playing in them.

- **From a match…** picks a match, lets you tick the clips (filter by tag) and builds the deck: a title slide with the match, date and score, then one slide per clip. Choose the layout: full-screen clip, clip with a title, or clip with notes beside it. **+ Clips from a match** adds more clips to an existing deck, from any match.
- **Edit like PowerPoint:** slides on the left (drag to reorder, duplicate, delete), the slide in the middle, settings on the right. Insert titles, text, bullets, rectangles, circles, lines, arrows, images and clips. Drag to move (it snaps to the middle and to other items), drag the corners to resize (Shift keeps the shape), double-click text to type. Change size, bold, colour, alignment, fills and outlines; bring to front or send to back. Ctrl+Z / Ctrl+Y, Ctrl+C / Ctrl+V (also to another slide), Ctrl+D, Delete, arrow keys to nudge. Dark or light theme, a background colour per slide, and speaker notes.
- **With or without drawings:** when you pick clips, every clip that has drawings from the video editor gets a choice *With drawings* / *Without*; with drawings is the default. On the slide the clip then shows its drawing on the still and a *With drawings* label, and you can switch it later in the settings on the right (or jump to the video editor to change the drawings). Presenting and the PowerPoint export follow the choice.
- **Clips on a slide:** change the clip, start or end it a second earlier or later, and choose whether it shows its name, the drawings from the video editor, plays by itself, loops or has sound.
- **Present** (or F5) goes full screen. → / space / click: next slide; ←: back; R: play the clip again; K: pause; B: black screen; Esc: leave. Clips start when their slide opens, stop at every drawing for its pause, and hold the last frame at the end. Move the mouse to see the controls.
- **Export PowerPoint** downloads the deck as a .pptx: text, bullets, shapes, arrows, images, backgrounds and speaker notes stay editable in PowerPoint, and every clip is a real video on its slide (cut straight from the match's .mp4, so it is quick and full quality). Clips with drawings from the video editor are recorded with their drawings and pauses (in real time). Or choose *Pictures of the clips only* for a small file to e-mail.
- Decks are saved in your storage (Data/presentations), images in Data/presentations/media.

## Video editor (drawings on clips)

Draw on your clips the way analysis apps do, and export them as video.

- **Open it:** **Video → Video editor** in the top bar, then pick a match (the list shows how many clips are in the editor and how many have drawings). Or in the tagger click **Export…**, tick the clips, then **Open in video editor**. Each clip is cut out of the match on its own (with the start and end you set for it); the list on the left is the order of the final video. **+ Add clips** adds more, ↑ ↓ reorders, × removes. The start and end can be nudged by a second under the video.
- **Draw:** pause where you want to explain something and pick a tool: arrow (dashed for runs without the ball), curved arrow, line, free draw, **mark a player** (a ring at her feet, with an optional name or number), **spotlight** (darkens everything except one player), **formation line** (click the players in a line, double-click to finish), **area** (click the corners of a zone), **vision** (the direction a player looks), **zoom** and **text**. Six colours and three line widths.
- **The pause:** when the clip plays, it stops at every drawing for 5 seconds (change it per drawing), the drawing builds up, then the clip plays on. *Keep on screen* leaves a drawing visible after the pause.
- **Edit:** the Select tool moves an item, Delete removes it, Ctrl+Z undoes. The yellow diamonds under the video are your drawings; click one to jump to it.
- **Export video:** one video with all clips, or a .zip with one video per clip. The export plays everything once in real time while it records (so it takes as long as the video, pauses included), and the video has no sound.
- Drawings are saved with the match, so they are still there next time.

## Meetings

The **Meetings** tab keeps your meeting notes: staff meetings, talks with a player, parents, the club.

- **New meeting** opens an empty note dated today. Give it a title, date, time and type, add the players it was about and who else was there, then write your notes. Everything saves by itself (you see *Saved online* at the top).
- **Action points:** type one and press Enter. Tick them off when done; the list shows how many are still open, and *Open action points* filters to the meetings that still have some.
- **Find notes:** search (title, notes, players, action points) or filter by type. Notes are grouped by month, newest first.
- **Export PDF** makes a clean one-page document of a meeting.
- A player's page in **Players** lists the meetings she was part of.
- Meetings are saved in your storage (Data/meetings) and are only for you: they never go to the player portal.

## Recruitment (SciSports reports)

Benchmark players from other teams against the rest of their league, using the SciSports "Match Analysis – Player Version" PDFs.

- **Upload:** **Recruitment** → **Upload reports**, or drop the PDFs on the page. You can pick many files at once. Each file holds one team's players. Upload the other team's version of the same match too: both teams then count, and possession can be worked out. Uploading the same report twice is detected and skipped.
- **What is read:** every number on each player page (minutes, passing, chance creation, defending, goalkeeping) and the dots of the **Action Distribution** pitch. The competition (e.g. WU16) comes from the team names and the season from the date. You can change the competition per report under **Reports**.
- **Players:** a table of every player with a colour per number: green above the average of her position group, red below. Filter by position, team or name, switch between metric groups (Key metrics, Shooting, Creating, Progressing, Passing, Defending…) and between per-90 values and percentiles. Click a column to sort. **Score** = her average percentile on the key metrics of her role.
- **Player page:** percentile pizza, scores per category, all metrics next to the group average, her share of the team's xG, shots, key passes, passes and defensive actions, an action map of where she gets on the ball, her team's record, every match, the original PDFs and the most similar players. **Compare as** benchmarks her as another position (e.g. a centre midfielder as a defensive midfielder).
- **Shortlist:** give a player a status (Watch list, Scout live, Target, Contacted, Not for us), a star rating, birth year and notes. ☆ in the table adds her to the watch list.
- **Compare:** up to three players on one radar and in one table, all against the same position group.
- **Teams:** a league table built from the uploaded matches, with how many reports each team has.
- **How the benchmark works** (button on the page): everything per 90 minutes; percentages from total attempts; compared within the position group (widened to defenders / midfielders / attackers when a group has fewer than 8 players); a small-sample correction so a 12-minute cameo doesn't top the list; optional possession-adjusted defending. **Benchmark: at least** sets the minutes a player needs to be in the comparison: **Auto** picks 0, 90, 180 or 270 depending on how much data there is.
- **Storage:** reports go to `Data/recruit/reports/`, the original PDFs to `Data/recruit/pdf/`, the shortlist to `Data/recruit/meta.json`. Only you can see them: nothing goes to the player portal. Each browser keeps a copy, so only new reports are downloaded.

## Lock screen

With online storage, the site locks itself after **1 hour without activity** (no mouse, keyboard, touch or scrolling, and no video playing). It also locks when you open it again after more than an hour away. Unlock it with your storage password (`ADMIN_PASSWORD`).

- **Lock now:** click **Saved online** at the top right → **Lock now**. All open tabs lock together and unlock together.
- **No internet** (for example at an away ground): the right password still unlocks. The site keeps a scrambled check of your password in the browser for this.
- **Changed the password in Cloudflare?** The new one works the next time you unlock with internet.
- The lock covers the screen; it is not a replacement for logging out on a shared computer (**Saved online** → **Log out**).



- **New match:** create it, then pick the video from your online storage, or click **Upload from this computer**. The video plays right away and uploads in the background, so you can start tagging immediately.
- **Keep the tab open while uploading.** The status at the top right shows the progress. If an upload stops (internet drop, closed tab), choose the same file again and it continues where it stopped.
- **Live tagging:** works as before. After the match, click **Add video & sync** and upload or pick the video.
- **Another computer:** open the site, choose **Use online storage** and log in. Everything is there. You stay logged in for 30 days per browser.
- **One clip:** the download arrow next to a tag in the events list (bottom right of the tagger) saves just that clip as a video file, with the same timing as when you play it (goals start 15 s early).
- **Exports:** clips and presentations download to your computer. Click **Also save online** to keep a copy in your storage (folder **Exports**).
- **Space used / download / delete videos:** click **Saved online** at the top right. You see every video, its size and which match uses it, with **Download** and **Delete** buttons. In a match you also find **Download video** under **Setup**.
- **Log out:** **Saved online** → **Log out**.
- **Change your password:** change the `ADMIN_PASSWORD` secret in Cloudflare (step 5). Every browser then has to log in again.

## How long uploads take

A full match of 3 GB takes about 20 minutes at an upload speed of 20 Mbps, and about 7 minutes at 60 Mbps. Check your upload speed at **fast.com** (click *Show more info*).

## Updating the storage service

When a new version of `storage-service/worker.js` comes with an update (version 2 added downloads, version 3 the player portal, version 3.1 the match timelines, version 3.2 the season numbers on the player page, version 3.3 the player's photo, version 3.4 the practice ranking):

1. **Workers & Pages** → **match-tagger-storage** → **Edit code**.
2. Select all the code in the editor, delete it, and paste the new `worker.js`.
3. Click **Deploy**. Your bucket, password and videos stay exactly as they are.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Cannot reach …" when logging in | Check the address. Open it in a browser: it must say "Match Tagger storage is ready". |
| "The storage is not finished" | The `BUCKET` binding or the `ADMIN_PASSWORD` secret is missing or misspelled (setup steps 4 and 5). |
| "Wrong password" | Use exactly the value of `ADMIN_PASSWORD`. Changed it? Log in with the new one. |
| A video does not play | Use .mp4 (H.264). Most cameras and Veo export this. Other formats can be stored, but your browser may not play them. |
| Download opens the video in a tab instead of saving it | Your storage service is still version 1. Update it (see *Updating the storage service*). |
| Upload stopped | Click **Try again** in the upload list, or choose the same file again. |
| "Not logged in" at the top right | Your 30 days are over or the password changed. Click it and log in again. Your work in this browser is kept and saved online after you log in. |

## YouTube workspace

The switch at the top left of the menu (**Football** / **YouTube**) opens a second part of the site: a video editor for the *Into the Half-Space* YouTube channel. Use Chrome or Edge on a computer.

1. Switch to **YouTube** and pick your videos folder once (for example `Videos\into-the-half-space`).
2. **New video**: give it a working title. Fill in the brief.
3. **Slides**: one slide per moment, with what to show and what the narration should say. Drop a screenshot or sketch on a slide if it helps.
4. Ask Claude for the next step (plan the slides, write the script, record the voiceover, build the video). The request is saved in the video's `project.json`, and a message is copied for you to paste in the Claude project chat. Claude's work appears on the page by itself.
5. Edit and approve the script per slide, then send it to the voice recording.

The file format is described in `youtube/FORMAT.md`.
