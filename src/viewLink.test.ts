import { copyText, fetchViewLinkUrl, viewLinkRequestUrl } from "./viewLink";

describe("viewLink (milestone 59)", () => {
  it("VL-001: asks each game's match path for the account's view link", () => {
    expect(viewLinkRequestUrl("https://b", "hs", "hs-1", "alice")).toBe("https://b/api/v1/matches/hs-1/view-link?account=alice");
    expect(viewLinkRequestUrl("https://b", "bz", "bz-1", "alice")).toBe("https://b/api/v1/belzoni/matches/bz-1/view-link?account=alice");
    expect(viewLinkRequestUrl("https://b", "pd", "match-1", "alice")).toBe("https://b/api/match/match-1/view-link?account=alice");
  });

  it("VL-002: the view link is the API base plus the path the backend gives", async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ path: "/api/match/m1/shared-view/alice/abc" }), { status: 200 }));
    expect(await fetchViewLinkUrl("https://b", fetcher, "pd", "m1", "alice")).toBe("https://b/api/match/m1/shared-view/alice/abc");
    expect(fetcher).toHaveBeenCalledWith("https://b/api/match/m1/view-link?account=alice");
  });

  it("VL-003: no view link for a refusal, a body without a path, or a failed request", async () => {
    const refused = vi.fn(async () => new Response(JSON.stringify({ error: "NOT_IN_MATCH" }), { status: 403 }));
    expect(await fetchViewLinkUrl("https://b", refused, "hs", "m1", "dave")).toBeNull();
    const noPath = vi.fn(async () => new Response(JSON.stringify({}), { status: 200 }));
    expect(await fetchViewLinkUrl("https://b", noPath, "hs", "m1", "alice")).toBeNull();
    const offSite = vi.fn(async () => new Response(JSON.stringify({ path: "https://evil.example/x" }), { status: 200 }));
    expect(await fetchViewLinkUrl("https://b", offSite, "hs", "m1", "alice")).toBeNull();
    const failed = vi.fn(async () => { throw new Error("offline"); });
    expect(await fetchViewLinkUrl("https://b", failed, "hs", "m1", "alice")).toBeNull();
  });

  it("VL-004: copying says Copied. or Copy failed.", async () => {
    const writeText = vi.fn(async () => undefined);
    expect(await copyText("https://b/api/match/m1/shared-view/alice/abc", { writeText })).toBe("Copied.");
    expect(writeText).toHaveBeenCalledWith("https://b/api/match/m1/shared-view/alice/abc");
    const refused = vi.fn(async () => { throw new Error("denied"); });
    expect(await copyText("x", { writeText: refused })).toBe("Copy failed.");
    expect(await copyText("x", undefined)).toBe("Copy failed.");
  });
});
