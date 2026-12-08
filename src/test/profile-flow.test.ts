import { describe, expect, it } from "vitest";
import { errorMessage, profileNextStep } from "@/lib/campus";

describe("Role-specific profile flow", () => {
  it("saves college administrators without attempting private student preferences", () => {
    expect(profileNextStep("college_admin", "student")).toBe(3);
  });
  it("saves super administrators without attempting private student preferences", () => {
    expect(profileNextStep("super_admin", "student")).toBe(3);
  });
  it("continues to preferences for students", () => {
    expect(profileNextStep("student", "student")).toBe(2);
  });
  it("skips student preferences for owners", () => {
    expect(profileNextStep("owner", "owner")).toBe(3);
  });
  it("shows validation failures returned as structured backend errors", () => {
    expect(errorMessage({ message: "Invalid shared room details" }, "Unable to save room.")).toBe(
      "Invalid shared room details",
    );
  });
});
