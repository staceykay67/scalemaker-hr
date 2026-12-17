#!/usr/bin/env python3
"""Build a sample plan artifact JSON (Gantt lane groups + change sheet) from track context.

Input JSON schema (stdin or file path):
{
  "tracks": [
    {
      "trackId": "shared",
      "trackTitle": "Shared track (combined)",
      "companyName": null,
      "tasks": [
        {
          "id": "leadership-accountability-chart",
          "title": "...",
          "defaultOwnerRole": "Owner",
          "hours": 3,
          "phase": "Stabilize",
          "weekStart": 2
        }
      ]
    }
  ]
}

Output: JSON with laneGroups and changeSheet rows including Company and Track columns.
"""

from __future__ import annotations

import json
import sys
from typing import Any


def bar_from_task(task: dict[str, Any], track: dict[str, Any]) -> dict[str, Any]:
    duration = max(2, int((task.get("hours") or 0) // 4) + 1)
    company = track.get("companyName") or "Shared"
    role = task.get("defaultOwnerRole") or "Owner"
    if track.get("companyName"):
        role = f"{role} ({track['companyName']})"
    week = int(task.get("weekStart") or 1)
    return {
        "taskId": task.get("id"),
        "title": task.get("title"),
        "weekStart": week,
        "weekEnd": week + duration - 1,
        "company": company,
        "track": track.get("trackTitle"),
        "ownerRole": role,
    }


def lane_groups(tracks: list[dict[str, Any]]) -> list[dict[str, Any]]:
    groups = []
    for track in tracks:
        tasks = track.get("tasks") or []
        groups.append(
            {
                "laneGroupId": track.get("trackId"),
                "title": track.get("trackTitle"),
                "bars": [bar_from_task(task, track) for task in tasks],
            }
        )
    return groups


def change_sheet(tracks: list[dict[str, Any]]) -> list[dict[str, Any]]:
    rows = []
    for track in tracks:
        company = track.get("companyName") or "Shared"
        for task in track.get("tasks") or []:
            role = task.get("defaultOwnerRole") or "Owner"
            if track.get("companyName"):
                role = f"{role} ({track['companyName']})"
            rows.append(
                {
                    "taskId": task.get("id"),
                    "title": task.get("title"),
                    "company": company,
                    "track": track.get("trackTitle"),
                    "ownerRole": role,
                    "phase": task.get("phase"),
                    "hours": task.get("hours"),
                }
            )
    return rows


def main() -> None:
    raw = sys.argv[1] if len(sys.argv) > 1 else None
    if raw:
        with open(raw, encoding="utf-8") as handle:
            payload = json.load(handle)
    else:
        payload = json.load(sys.stdin)
    tracks = payload.get("tracks") or []
    out = {
        "laneGroups": lane_groups(tracks),
        "changeSheet": change_sheet(tracks),
        "changeSheetColumns": ["Task", "Company", "Track", "Owner", "Phase", "Hours"],
    }
    json.dump(out, sys.stdout, indent=2)
    sys.stdout.write("\n")


if __name__ == "__main__":
    main()