"""Join V45 video segments in order and deliver a verified 1080p60 MP4 below 200 MB."""

import argparse
import hashlib
import json
from pathlib import Path
import os
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime

FPS = 60
FRAMES = 14553
LIMIT = 200_000_000
AUDIO = Path("assets/audio/song.m4a")
FF = ["ffmpeg", "-nostdin", "-v", "error", "-xerror", "-y"]


def run(*args):
    subprocess.run(args, check=True)


def probe(path):
    return json.loads(
        subprocess.check_output(["ffprobe", "-v", "error", "-show_streams", "-of", "json", path])
    )["streams"]


def video_info(path):
    stream = next(s for s in probe(path) if s["codec_type"] == "video")
    if (
        stream["width"],
        stream["height"],
        stream["r_frame_rate"],
        stream["pix_fmt"],
        stream["color_space"],
        float(stream["start_time"]),
    ) != (1920, 1080, "60/1", "yuv420p", "bt709", 0):
        raise ValueError(f"Expected a zero-based BT.709 1080p60 clip: {path}")
    if abs(float(stream["duration"]) - int(stream["nb_frames"]) / FPS) > 0.001:
        raise ValueError(f"Inconsistent frame count: {path}")
    return stream


def audio_hash(path):
    return (
        subprocess.check_output(
            [*FF, "-i", path, "-map", "0:a:0", "-c:a", "copy", "-f", "hash", "-hash", "sha256", "-"]
        )
        .decode()
        .strip()
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "parts", nargs="+", type=Path, help="Full master or ordered, contiguous source clips"
    )
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--version", default="V45", help="Version label written to .qa.json (e.g. V45, V46)")
    args = parser.parse_args()
    dest = args.output
    report = dest.with_suffix(".qa.json")
    if dest.suffix.lower() != ".mp4" or dest.exists() or report.exists():
        parser.error("Choose an unused .mp4 destination and sidecar name")
    dest.parent.mkdir(parents=True, exist_ok=True)
    work = Path("work") / args.version.lower()
    work.mkdir(parents=True, exist_ok=True)
    folder = Path(tempfile.mkdtemp(dir=work, prefix="delivery-")).resolve()

    def log(*items):
        msg = datetime.now().isoformat(timespec="seconds") + " " + " ".join(map(str, items))
        print(msg, flush=True)
        with (folder / "encode.log").open("a", encoding="utf8") as f:
            print(msg, file=f)

    log("Work directory", folder)
    streams = [video_info(path) for path in args.parts]
    counts = [int(s["nb_frames"]) for s in streams]
    if sum(counts) != FRAMES:
        raise ValueError(f"Expected {FRAMES} frames and got {sum(counts)}")
    master = args.parts[0]
    timescale = ["-video_track_timescale", "60000", "-movie_timescale", "60000"]
    if len(args.parts) > 1:
        if len({(s["codec_name"], s["time_base"]) for s in streams}) != 1:
            raise ValueError("Mixed codecs or time bases")
        master = folder / "master.mp4"
        listing = folder / "parts.txt"
        lines = []
        for part, count in zip(args.parts, counts):
            absolute = part.resolve()
            if absolute.drive == folder.drive:
                name = Path(os.path.relpath(absolute, folder)).as_posix()
            else:
                name = "file:" + absolute.as_posix()
            name = name.replace("'", "'\\''")
            if any(c in name for c in "\n\r"):
                raise ValueError("Unsupported newline in clip path")
            lines.append(f"file '{name}'\nduration {count/FPS:.9f}\n")
        listing.write_text("".join(lines), encoding="utf8")
        log("Joining", len(streams), "parts")
        run(
            *FF,
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            listing,
            "-map",
            "0:v:0",
            "-c:v",
            "copy",
            *timescale,
            master,
        )
        log("Checking decoded join frames")
        joins = folder / "joins.json"
        run(
            "node",
            "tools/check_joins.mjs",
            master,
            *[arg for part in args.parts for arg in ("--part", part)],
            "--output",
            joins,
        )
        if not json.loads(joins.read_text())["passed"]:
            raise ValueError("Join verification failed")

    target = folder / "compressed.mp4"
    rate = 6250
    for _ in range(3):
        common = [
            *FF,
            "-i",
            master,
            "-i",
            AUDIO,
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-vf",
            "setpts=N/(60*TB)",
            "-r",
            "60",
            "-fps_mode",
            "cfr",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-preset",
            "medium",
            "-threads",
            "10",
            "-profile:v",
            "high",
            "-level:v",
            "4.2",
            "-b:v",
            f"{rate}k",
            "-x264-params",
            "aq-mode=3:aq-strength=0.85:rc-lookahead=55",
            "-g",
            "180",
            "-color_primaries",
            "bt709",
            "-color_trc",
            "bt709",
            "-colorspace",
            "bt709",
            "-passlogfile",
            folder / "x264",
        ]
        log("Pass 1", rate)
        run(*common, "-pass", "1", "-an", "-progress", folder / "pass1.txt", "-f", "null", os.devnull)
        log("Pass 2", rate)
        run(
            *common,
            "-pass",
            "2",
            "-c:a",
            "copy",
            "-movflags",
            "+faststart",
            *timescale,
            "-progress",
            folder / "pass2.txt",
            target,
        )
        size = target.stat().st_size
        log("File bytes", size)
        if 0 < size < LIMIT:
            break
        rate = int(rate * 0.96 * LIMIT / size)
    else:
        raise ValueError("Exceeded 200 MB")

    video = video_info(target)
    audio = next(s for s in probe(target) if s["codec_type"] == "audio")
    signature = audio_hash(target)
    if (
        int(video["nb_frames"]) != FRAMES
        or audio["codec_name"] != "aac"
        or audio["channels"] != 2
        or float(audio["start_time"]) != 0
        or abs(float(audio["duration"]) - float(video["duration"])) > 1 / FPS
        or signature != audio_hash(AUDIO)
    ):
        raise ValueError("Output frame count, audio packets or A/V sync failed")
    log("Checking full decode and screening flashes")
    run(*FF, "-i", target, "-map", "0:v", "-map", "0:a", "-f", "null", os.devnull)
    screen = folder / "flashes.json"
    subprocess.run(
        [sys.executable, "tools/check_flash.py", target, "--output", screen], stdout=subprocess.DEVNULL
    )
    flash = json.loads(screen.read_text(encoding="utf8"))
    if not flash["decode_passed"] or flash["decoded_frames"] != FRAMES:
        raise ValueError("Incomplete flash screening")
    with target.open("rb") as source, dest.open("xb") as out:
        shutil.copyfileobj(source, out)

    def digest(path):
        with path.open("rb") as f:
            return hashlib.file_digest(f, "sha256").hexdigest()

    checksum = digest(target)
    if digest(dest) != checksum:
        raise ValueError("Copy verification failed")
    qa = dict(
        version=args.version,
        file=dest.name,
        bytes=size,
        sha256=checksum,
        audio_packets_match=signature,
        width=video["width"],
        height=video["height"],
        fps=FPS,
        frames=FRAMES,
        video_duration=video["duration"],
        audio_duration=audio["duration"],
        video_codec=video["codec_name"],
        audio_codec=audio["codec_name"],
        video_bps=video["bit_rate"],
        decoded=True,
        parts=len(streams),
        part_frames=counts,
        master_joins_verified=True if len(streams) > 1 else None,
        flash_screening=dict(
            certification=False,
            flagged_windows=flash["flagged_windows"],
            screening_passed=flash["screening_passed"],
        ),
    )
    with report.open("x", encoding="utf8") as f:
        json.dump(qa, f, indent=2)
    log("Complete", dest, size, len(flash["flagged_windows"]), "flagged windows")


if __name__ == "__main__":
    main()
