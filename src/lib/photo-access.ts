const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parsePhotoPath(path: string) {
  const [ownerId, folder, filename, extra] = path.split("/");
  if (
    !ownerId ||
    !folder ||
    !filename ||
    extra !== undefined ||
    !uuid.test(ownerId) ||
    (folder !== "sharing" && !uuid.test(folder)) ||
    !/^[a-zA-Z0-9._-]+$/.test(filename) ||
    filename === "." ||
    filename === ".."
  )
    return null;
  return { ownerId, folder };
}

export function isPublishedPhoto(
  path: string,
  publication: {
    ownerId: string;
    folder: string;
    status: string;
    imagePaths: readonly string[];
  },
) {
  const parsed = parsePhotoPath(path);
  return (
    parsed !== null &&
    publication.status === "approved" &&
    parsed.ownerId === publication.ownerId &&
    parsed.folder === publication.folder &&
    publication.imagePaths.includes(path)
  );
}
