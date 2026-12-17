# YouTube workspace: the project file

The **YouTube** side of Match Tagger (switch at the top left) is a video editor for the
*Into the Half-Space* channel. Robbe plans a video on slides, and Claude writes the
script, records the voiceover and builds the video. Both work on the same file.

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

