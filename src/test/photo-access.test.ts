import { describe, expect, it } from "vitest";
import { isPublishedPhoto, parsePhotoPath } from "@/lib/photo-access";

const owner = "11111111-1111-4111-8111-111111111111";
const stranger = "22222222-2222-4222-8222-222222222222";
const listing = "33333333-3333-4333-8333-333333333333";
const otherListing = "44444444-4444-4444-8444-444444444444";
const path = `${owner}/${listing}/photo.jpg`;
const publication = { ownerId: owner, folder: listing, status: "approved", imagePaths: [path] };

describe("published photo authorization", () => {
  it("allows the exact approved listing photo", () =>
    expect(isPublishedPhoto(path, publication)).toBe(true));
  it("denies unpublished photos", () =>
    expect(isPublishedPhoto(path, { ...publication, status: "pending" })).toBe(false));
  it("denies another uploader's referenced photo", () =>
    expect(isPublishedPhoto(path, { ...publication, ownerId: stranger })).toBe(false));
  it("denies a different property's referenced photo", () =>
    expect(isPublishedPhoto(path, { ...publication, folder: otherListing })).toBe(false));
  it("denies unreferenced files", () =>
    expect(isPublishedPhoto(path, { ...publication, imagePaths: [] })).toBe(false));
  it("allows the exact approved sharing photo", () => {
    const sharingPath = `${owner}/sharing/photo.jpg`;
    expect(
      isPublishedPhoto(sharingPath, {
        ...publication,
        folder: "sharing",
        imagePaths: [sharingPath],
      }),
    ).toBe(true);
  });
  it("denies foreign sharing photos", () => {
    const sharingPath = `${owner}/sharing/photo.jpg`;
    expect(
      isPublishedPhoto(sharingPath, {
        ...publication,
        ownerId: stranger,
        folder: "sharing",
        imagePaths: [sharingPath],
      }),
    ).toBe(false);
  });
  it("rejects arbitrary paths and URLs before any lookup", () => {
    for (const invalid of [
      "private/file",
      "https://example.com/file",
      `${owner}/${listing}/../file`,
      `${owner}/${listing}/..`,
    ]) {
      expect(parsePhotoPath(invalid)).toBeNull();
    }
  });
});
