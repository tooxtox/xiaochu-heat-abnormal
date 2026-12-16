"""Check zero-based CFR replacements using three single-video FFmpeg framemd5 files."""
import argparse
from fractions import Fraction
import json
from pathlib import Path
import re
import sys


def frames(path):
    headers, rows = {}, []
    with path.open(encoding="utf-8-sig") as src:
        for line_no, line in enumerate(src, 1):
            line = line.strip()
            if not line:
                continue
            if line.startswith("#"):
                key, sep, value = line[1:].partition(":")
                if sep:
                    headers[key.strip()] = value.strip()
                continue
            fields = [x.strip() for x in line.split(",")]
            if len(fields) != 6:
                raise ValueError(f"{path}:{line_no} expected six framemd5 fields")
            stream, dts, pts, duration, size = map(int, fields[:5])
            index = len(rows)
            if (stream, dts, pts, duration) != (0, index, index, 1):
                raise ValueError(f"{path}:{line_no} expected stream 0, DTS=PTS={index}, duration=1")
            if size <= 0 or not re.fullmatch(r"[0-9a-fA-F]{32}", fields[5]):
                raise ValueError(f"{path}:{line_no} invalid frame size or MD5")
            rows.append((size, fields[5].lower()))
    if not rows or headers.get("hash") != "MD5" or headers.get("media_type 0") != "video":
        raise ValueError(f"{path} requires nonempty video framemd5")
    tb = Fraction(headers.get("tb 0", "0"))
    dims = headers.get("dimensions 0", "")
    if tb <= 0 or not re.fullmatch(r"[1-9][0-9]*x[1-9][0-9]*", dims):
        raise ValueError(f"{path} missing dimensions or invalid time base")
    return (tb, dims), rows


def verify(base, patches, merged, ranges):
    meta, expected = frames(base)
    patch_meta, replacement = frames(patches)
    merged_meta, actual = frames(merged)
    if meta != patch_meta or meta != merged_meta:
        raise ValueError("Time base or dimensions differ across input manifests")
    if len(expected) != len(actual):
        raise ValueError(f"Expected {len(expected)} output frames, got {len(actual)}")
    jobs = json.loads(ranges.read_text(encoding="utf-8-sig"))
    if not isinstance(jobs, list) or not jobs:
        raise ValueError("Expected a nonempty list of [start, count] pairs")
    end = consumed = 0
    for i, pair in enumerate(jobs):
        if not isinstance(pair, list) or len(pair) != 2 or any(type(n) is not int for n in pair):
            raise ValueError(f"Range {i} must be [integer start, integer count]")
        start, count = pair
        if start < end or count <= 0 or start + count > len(expected):
            raise ValueError(f"Range {i} overlaps, is unordered, empty or out of bounds")
        if consumed + count > len(replacement):
            raise ValueError(f"Missing replacement frames at range {i}")
        end = start + count
        expected[start:end] = replacement[consumed:consumed + count]
        consumed += count
    if consumed != len(replacement):
        raise ValueError(f"Unused patch frames: {len(replacement) - consumed}")
    errors = [i for i, (a, b) in enumerate(zip(expected, actual)) if a != b]
    return dict(frames=len(expected), replaced=consumed, ranges=len(jobs), dimensions=meta[1],
                time_base=str(meta[0]), mismatches=len(errors), first_mismatches=errors[:12])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ("base", "patches", "merged", "ranges"):
        parser.add_argument(key, type=Path)
    args = parser.parse_args()
    try:
        report = verify(args.base, args.patches, args.merged, args.ranges)
    except (OSError, ValueError, ZeroDivisionError) as exc:
        parser.error(str(exc))
    print(json.dumps(report))
    return 1 if report["mismatches"] else 0


if __name__ == "__main__":
    sys.exit(main())
