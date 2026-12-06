// @vitest-environment jsdom
import { describe, it, expect } from "vitest";

describe("IntranetPage", () => {
  it("can be imported without errors", async () => {
    // Just verify the component can be imported
    const module = await import("./IntranetPage");
    expect(module).toBeDefined();
  });
});