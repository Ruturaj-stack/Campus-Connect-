import { describe, expect, it } from "vitest";
import { refusesOffline } from "@/lib/offline";
describe("offline safety", () => {
  it("never registers in editor previews", () =>
    expect(refusesOffline("id-preview--project.lovable.app", true, false, false)).toBe(true));
  it("never registers in development", () =>
    expect(refusesOffline("localhost", false, false, false)).toBe(true));
  it("never registers inside an iframe", () =>
    expect(refusesOffline("campus.example.com", true, true, false)).toBe(true));
  it("supports the off switch", () =>
    expect(refusesOffline("campus.example.com", true, false, true)).toBe(true));
  it("allows a published custom domain", () =>
    expect(refusesOffline("campus.example.com", true, false, false)).toBe(false));
});
