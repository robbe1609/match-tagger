# YouTube workspace: the project file

The **YouTube** side of Match Tagger (switch at the top left) is a video editor for the
*Into the Half-Space* channel. Since the hands-on overhaul (December 2026) Robbe can make a
long video completely by himself in the browser: graphics, his own voice turned into the
narrator, and the MP4 export. See [HANDS-ON.md](HANDS-ON.md) for the walkthrough. Claude can
still help through requests on the same file.

## Where it lives

Robbe picks one folder once, for example `C:\Users\Robbe\Videos\into-the-half-space`.
Each video is a subfolder:

```
<NN-slug>/project.json   the whole video (below)
<NN-slug>/images/        pictures dropped on a slide (images/<slideId>.<ext>)
<NN-slug>/audio/         voiceover per slide, written by Claude
<NN-slug>/output/        the finished video, written by Claude
```

The page checks `project.json` every 3 seconds and reloads it when it changed on disk.
If Robbe has unsaved edits at that moment he gets a choice: load Claude's version or keep his.

## project.json

```jsonc
{
  "format": "into-the-half-space/video@1",
  "id": "02-arsenal-left-side",          // = folder name
  "title": "Why Arsenal's left side keeps scoring",
  "stage": "brief",                      // brief | slides | script | voice | video | done
  "brief": { "idea": "", "angle": "", "audience": "", "length": "", "sources": "", "notes": "" },
  "voice": { "id": "y9g5VYlYOY31Ojp1bRqg", "speed": 0.97 },   // ElevenLabs
  "slides": [{
    "id": "s1ab2c3",
    "title": "Hook",
    "type": "title",                     // title | board | data | clip | photo | text
    "visual": "What to show (Robbe's instructions)",
    "say": "What the narration should cover (Robbe's instructions)",
    "script": "The narration for this slide",
    "scriptStatus": "empty",             // empty | draft (Claude wrote it) | edited (Robbe changed it) | approved
    "image": "images/s1ab2c3.png",       // optional, relative to the video folder
    "audio": "audio/s01_hook.mp3",       // optional, written by Claude
    "duration": null                     // seconds, optional
  }],
  "requests": [{                         // newest first
    "id": "r9x8y7z",
    "kind": "slides",                    // slides | script | voice | video | note
    "note": "",                          // Robbe's extra words
    "slides": [],                        // slide ids it is about (empty = whole video)
    "at": 1765790000000,
    "status": "open",                    // open | working | done
    "reply": ""                          // Claude's answer, shown under the request
  }],
  "output": "output/video.mp4",          // optional
  "updatedAt": 1765790000000
}
```

## How Claude handles a request

1. Robbe presses a button (for example **Ask Claude to write the script**). The page saves a
   request with `status: "open"` and copies a message like
   `YouTube editor: "<title>" (<id>): Write the script` that he pastes in the Claude project chat.
2. Claude reads `project.json`, sets the request to `working`, does the work, and writes back:
   - `slides`: plan the slides from the brief (fill `title`, `type`, `visual`, `say`).
   - `script`: fill `script` per slide and set `scriptStatus` to `draft`. Never overwrite a slide
     that is `approved` unless the request names it.
   - `voice`: record the approved script with `voice.id` / `voice.speed` in one consistent pass,
     save `audio/` files and fill `audio` (and `duration`) per slide.
   - `video`: build the video into `output/` and set `output`.
3. Claude sets the request to `done`, writes a short `reply`, and moves `stage` on.
   Keep the rest of the file exactly as it was (Robbe may have edited it).

## Shorts

A project can also be a YouTube Short. Pick **Short (vertical, 30 to 45 s)** under *Format*
when creating it. The folder gets `short-` in its name (`07-short-32-goals-one-gap`) and the
file has two differences:

```jsonc
{
  "kind": "short",                       // missing = a normal long video
  "brief": {
    "idea": "",                          // the ONE idea
    "series": "THE GAP",                 // THE GAP | SPOT IT | ROLE IN 30 | WEEKEND IN ONE MOVE | COACH'S EYE
    "hook": "32 GOALS CONCEDED / ONE GAP", // hook text on screen, max 6 words, "/" = new line
    "related": "",                       // the long video the Short links to
    "length": "30 to 45 seconds", "sources": "", "notes": ""
  },
  "slides": [ /* 4 beats: Hook (0 to 2 s), Set-up, The move, Lesson and loop */ ]
}
```

How Claude handles a Short:

- `script`: 100 to 120 words in total (the voice reads about 2.9 words a second). The first
  sentence is the hook; the last line leads back into the first so the Short loops.
- `voice`: one ElevenLabs take for the whole Short (same voice and speed as the long videos),
  saved as `audio/voice.mp3`, with word timings in `audio/words.json`.
- `video`: Claude turns the beats into a `short.toml` for the vertical Shorts maker
  (`shorts/` in the Claude project files, see its README), renders `output/<id>.mp4`
  (1080 x 1920) plus `output/<id>_thumbnail.png`, and sets `output`.


## Hands-on fields (format `into-the-half-space/video@2`)

Long videos made since the overhaul carry the graphics and the voice in the file too. All
fields are optional; an older `@1` file still opens.

```jsonc
{
  "format": "into-the-half-space/video@2",
  "teams": { "us": { "name": "Man United", "color": "#DA291C" }, "them": { "name": "Opponent", "color": "#E8ECEA" } },
  "voice": {
    "id": "y9g5VYlYOY31Ojp1bRqg", "speed": 0.97,
    "pronounce": [{ "name": "Tielemans", "tts": "Teelemans" }]   // written name -> what the narrator reads
  },
  "slides": [{
    // ...the @1 fields, plus:
    "graphics": [ { "kind": "card", "items": [] } ],   // board | card | shot | split | endscreen (same schema as the old TOML kits)
    "hold": 20,                          // seconds, for slides without narration (end screen)
    "recording": "recordings/s01_hook.webm",   // Robbe's own take
    "spoken": "what Robbe said (transcript)",
    "audio": "audio/s01_hook.wav",       // the narrator, cut per slide
    "words": [["Fifteen", 0.12, 0.48]],  // word, start, end in seconds within this slide's audio
    "audioDuration": 25.4,
    "audioScript": "the script the audio was made from (to warn when the text changed)",
    "voiceMode": "narrator"              // narrator (TTS) | mine (voice changer on Robbe's take)
  }],
  "requests": [{ "kind": "polish" }]     // new kind: rewrite slide.spoken into British English
}
```

Timing inside a graphic: `at` / `until` / `start` are seconds or a narration phrase, for
example `"at": "Hull City"`, `"at": "the next #2 +0.5"` (second time the phrase is said, half a
second later). Graphics after the first start at their `start`. The renderer is
`match-tagger-site/yt-render.js` (a port of `anim.py`, `visuals.py` and `endscreen.py` from the
video kits), so graphics look the same as in videos 1 to 3.

Extra folders in a video: `recordings/` (Robbe's takes), `audio/take*_*.mp3` (narrator takes
before cutting). In the videos root: `crests/<CODE>.png` (club crests, used by every video) and
`templates.json` (Robbe's own saved graphics).

Old Python kits (videos 1 to 3) convert with
`python3 youtube/tools/import_kit.py <kit folder> <videos folder>/<NN-slug>`.
