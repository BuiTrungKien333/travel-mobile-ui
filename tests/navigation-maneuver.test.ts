import assert from "node:assert/strict";
import { test } from "node:test";
import { formatManeuver, formatMeters } from "../src/features/navigation/utils/vietnamese-maneuver.ts";

test("S2 formatter uses Vietnamese turns and approximate meter distances", () => {
  assert.equal(formatManeuver({ type: "Right", streets: ["Nguyễn Huệ"], roundaboutExit: null }, 124),
    "Sau khoảng 120 mét, rẽ phải vào Nguyễn Huệ.");
  assert.equal(formatManeuver({ type: "DestinationReached", streets: [], roundaboutExit: null }), "Bạn đã đến điểm dừng.");
  assert.equal(formatMeters(1234), "1,2 km");
  assert.equal(formatMeters(120), "120 m");
  assert.equal(formatMeters(1000), "1 km");
  assert.equal(formatMeters(NaN), "—");
  assert.equal(formatManeuver({ type: "DestinationReached", streets: [], roundaboutExit: null }, 100),
    "Điểm dừng ở phía trước, cách khoảng 100 mét.");
});

test("S2 formatter covers every S1 maneuver without exposing English fallbacks", () => {
  const types = ["None", "StartAt", "StartAtRight", "StartAtLeft", "DestinationReached", "DestinationReachedRight",
    "DestinationReachedLeft", "Straight", "SlightRight", "Right", "SharpRight", "TurnAroundRight", "TurnAroundLeft",
    "SharpLeft", "Left", "SlightLeft", "ExitRight", "ExitLeft", "StayRight", "StayLeft", "Merge", "MergeRight", "MergeLeft",
    "Roundabout", "FerryEnter", "FerryExit"];
  for (const type of types) {
    const text = formatManeuver({ type, streets: [], roundaboutExit: null });
    assert.ok(text.length > 5, type);
    assert.doesNotMatch(text, /undefined|null|StartAt|DestinationReached|TurnAround|Merge|Ferry/);
  }
  assert.match(formatManeuver({ type: "Roundabout", streets: [], roundaboutExit: 3 }), /lối ra thứ 3/);
  assert.doesNotMatch(formatManeuver({ type: "Roundabout", streets: [], roundaboutExit: null }), /thứ 1/);
});
