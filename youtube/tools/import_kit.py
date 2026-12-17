"""Turn an old Python video kit (videos 1 to 3) into a project the hands-on editor can open.

Usage: python3 import_kit.py <kit folder> <output video folder> [--id ID] [--title TITLE]

Reads build/scenes.py (SCENES), graphics/*.toml, audio/<scene id>.mp3 + audio/words.json and
build/pronounce.py, and writes <output>/project.json in format into-the-half-space/video@2 with
each slide's graphics inline. Audio, screenshots and photos are copied next to it, so the
folder works on its own. An existing project.json in the kit gives the brief and slide notes.
"""
import argparse
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import time
import tomllib


def load_module(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    mod = importlib.util.module_from_spec(spec)
    sys.path.insert(0, os.path.dirname(path))
    spec.loader.exec_module(mod)
    sys.path.pop(0)
    return mod


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("kit")
    ap.add_argument("out")
    ap.add_argument("--id")
    ap.add_argument("--title")
    ap.add_argument("--us", default="Man United")
    a = ap.parse_args()
    kit, out = os.path.abspath(a.kit), os.path.abspath(a.out)
    os.makedirs(os.path.join(out, "audio"), exist_ok=True)
    os.makedirs(os.path.join(out, "images"), exist_ok=True)
    scenes = load_module(os.path.join(kit, "build", "scenes.py"), "scenes").SCENES
    guide = []
    pp = os.path.join(kit, "build", "pronounce.py")
    if os.path.exists(pp):
        g = getattr(load_module(pp, "pronounce"), "GUIDE", [])
        guide = [{"name": n, "say": s, "tts": t} for n, s, t in g]
    words_all = {}
    wp = os.path.join(kit, "audio", "words.json")
    if os.path.exists(wp):
        words_all = json.load(open(wp))
    old = {}
    pj = os.path.join(kit, "project.json")
    if os.path.exists(pj):
        old = json.load(open(pj))
    old_slides = {s["id"]: s for s in old.get("slides", [])}

    def copy_pic(rel, sub):
        """Copy a screenshot/photo into images/ and return its new path (or the old one if missing)."""
        for base in (kit, os.path.join(kit, sub)):
            p = os.path.join(base, rel)
            if os.path.exists(p):
                name = os.path.basename(p)
                shutil.copy(p, os.path.join(out, "images", name))
                return "images/" + name
        return "images/" + os.path.basename(rel)

    def fix_files(o):
        if isinstance(o, dict):
            for k, v in list(o.items()):
                if k == "file" and isinstance(v, str):
                    o[k] = copy_pic(v, "photos")
                else:
                    fix_files(v)
        elif isinstance(o, list):
            for v in o:
                fix_files(v)

    def graphic(name):
        g = tomllib.load(open(os.path.join(kit, "graphics", name + ".toml"), "rb"))
        if g.get("kind") == "shot":
            g["file"] = copy_pic(g["file"], "screenshots")
            fix_files(g.get("notes", []))
        elif g.get("kind") == "split":
            g["left"], g["right"] = graphic(g["left"]), graphic(g["right"])
        else:
            fix_files(g)
        g["name"] = name
        return g

    slides = []
    for sc in scenes:
        sid = sc["id"]
        short = sid.split("_", 1)[1] if "_" in sid else sid
        prev = old_slides.get(short, {})
        gfx = []
        for i, v in enumerate(sc["visuals"]):
            name, _, at = v.partition("@")
            g = graphic(name)
            if i and at:
                g["start"] = at + " -0.15"
            gfx.append(g)
        mp3 = os.path.join(kit, "audio", sid + ".mp3")
        audio, adur = "", None
        if os.path.exists(mp3):
            adur = round(float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp3],
                                              capture_output=True, text=True).stdout), 3)
            shutil.copy(mp3, os.path.join(out, "audio", sid + ".mp3"))
            audio = "audio/" + sid + ".mp3"
        slides.append({
            "id": short, "title": prev.get("title") or name.replace("_", " "),
            "type": prev.get("type", "data"), "visual": prev.get("visual", ""), "say": prev.get("say", ""),
            "script": sc["text"], "scriptStatus": "approved", "image": "",
            "audio": audio, "audioDuration": adur, "words": [[w, round(s, 3), round(e, 3)] for w, s, e in words_all.get(sid, [])],
            "graphics": gfx,
        })
    es = os.path.join(kit, "graphics", "endscreen.toml")
    if os.path.exists(es):
        g = tomllib.load(open(es, "rb"))
        g["kind"] = "endscreen"
        slides.append({"id": "endscreen", "title": "End screen", "type": "endscreen", "visual": "", "say": "",
                       "script": "", "scriptStatus": "approved", "audio": "", "words": [],
                       "hold": g.get("seconds", 20), "graphics": [g]})
    vid = a.id or old.get("id") or os.path.basename(out)
    now = int(time.time() * 1000)
    proj = {
        "format": "into-the-half-space/video@2", "id": vid, "title": a.title or old.get("title") or vid,
        "stage": "video", "createdAt": old.get("createdAt", now), "updatedAt": now,
        "brief": old.get("brief", {}),
        "voice": dict(old.get("voice", {"id": "y9g5VYlYOY31Ojp1bRqg", "speed": 0.97}), pronounce=guide),
        "teams": {"us": {"name": a.us, "colour": "#DA291C"}, "them": {"name": "Opponent", "colour": "#E8ECEA"}},
        "slides": slides, "requests": [], "output": "",
    }
    json.dump(proj, open(os.path.join(out, "project.json"), "w"), indent=2, ensure_ascii=False)
    print("wrote", os.path.join(out, "project.json"), len(slides), "slides")


if __name__ == "__main__":
    main()
