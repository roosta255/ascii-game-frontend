import { describe, it, expect } from "vitest";
import { parentPath } from "./parentPath";

describe("parentPath", () => {
  it.each([
    ["/", null],
    ["/login", null],
    ["/match/abc.json", "/"],
    ["/hs", "/"],
    ["/hs/", "/"],
    ["/hs/m1", "/hs"],
    ["/hs/m1/rack", "/hs/m1"],
    ["/hs/m1/goals", "/hs/m1"],
    ["/hs/m1/goals/g2", "/hs/m1/goals"],
    ["/hs/m1/servers/s3", "/hs/m1/rack"],
    ["/hs/m1/servers/s3/remove", "/hs/m1/servers/s3"],
    ["/hs/m1/servers/s3/actions", "/hs/m1/servers/s3"],
    ["/hs/m1/result", "/hs/m1"],
    ["/nowhere", "/"],
  ])("%s -> %s", (path, expected) => {
    expect(parentPath(path)).toBe(expected);
  });
});
