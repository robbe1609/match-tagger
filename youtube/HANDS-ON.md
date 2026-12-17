# Making a video yourself

Everything happens in the YouTube side of the site (Chrome or Edge on your PC). Each video is
a folder in your videos folder, so nothing is lost when you close the browser.

## Once

1. Press **Keys** (top right of a video, or **Voice and AI keys** on the video list) and paste
   your ElevenLabs API key. Press **Check ElevenLabs key** to see your credits. The key stays in this browser
   only; it is never written into the project files.
2. Optional: an Anthropic API key, so the British rewrite runs on the page itself. Without it,
   the **Rewrite** button saves a request that you paste to Claude in the project chat.
3. Put club crests in `crests/` in the videos folder (`ARS.png`, `MUN.png` and so on). The copy
   in the project files has all twenty.

## 1. Brief

Press **+ New video** and choose a starting template:

- **Tactical deep dive** (like video 1): hook, title, problem, three boards, data, fix, verdict, outro, end screen.
- **Big-picture story** (like video 3): hook number, table, club pages, reasons, quote, verdict, outro, end screen.
- **Blank**: just a title and the end screen.

Fill in the brief and the two teams for the boards (name and kit colour).

## 2. Slides

Left: all slides with a live thumbnail. Click one to edit it.

- The tabs above the picture are the graphics of that slide. **+ Graphic** opens the template
  library: every kind of graphic from videos 1 to 3, your own saved ones (**Save as template**),
  and **From your videos** (any graphic from any earlier video).
- Drag players, arrows, zones and the screenshot zoom point straight on the picture. Arrow keys
  nudge the selected thing (Shift = bigger steps), Delete removes it, Ctrl+Z undoes.
- **Place team** puts a whole formation on the board (4-4-2, 4-2-3-1, 4-3-3, 3-5-2, 5-4-1,
  3-2-5) as a low block, mid block or high press.
- Every property is on the right. **Appears** takes seconds or a word: press the target button
  next to it and click a word in the narration under the picture.
- **Edit as text** shows the graphic as text if you want to copy or tweak many values at once.

House rules are built in: square boxes, solid line = pass, dashed line = run, kit colours for dots.

## 3. Script and voice

Per slide:

1. **Record** and say it in your own words, in English or mixed with Dutch. Stop. The site
   writes down what you said.
2. **Rewrite in British English** turns it into narration: same facts, one number per sentence,
   no stretched name spellings. Edit it if you like, then tick **Approved**.
3. When all slides are approved, **Record the narrator** makes the whole video in one consistent
   pass with your narrator voice (speed 0.97, longer pauses kept). It shows the credits first.
   After a change to a few slides, **Only the changed slides** re-records just those.

Prefer to keep your own delivery? **Keep my delivery** runs your recording through the voice
changer instead, so the timing and emphasis stay yours but the voice becomes the narrator.

Names the narrator says wrong go in the **Pronunciation** table (written name, what to read).
Use a plain one-word spelling, never hyphens.

## 4. Preview and export

Play the whole video with sound. Warnings show any word cue that is not in the narration.
**Export MP4** writes `output/<video>.mp4` (1920 x 1080, 30 fps) in the video folder. Keep the
tab open while it runs; it takes about as long as the video.

## Converting an old video

Videos 1 to 3 were made with the Python kits. They convert into this format with
`youtube/tools/import_kit.py`, so their graphics can be reused or edited here.
