import { createClient } from "@supabase/supabase-js";

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const apply = process.argv.includes("--apply");

if (!url || !serviceKey) {
  throw new Error("Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in your environment.");
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const bucket = supabase.storage.from("property-photos");
const pageSize = 500;
let processed = 0;

for (let from = 0; ; from += pageSize) {
  const { data: rows, error } = await supabase
    .from("property_images")
    .select("url")
    .order("url")
    .range(from, from + pageSize - 1);
  if (error) throw error;
  if (!rows?.length) break;

  for (const { url: path } of rows) {
    const thumbnailPath = `${path}.thumb.webp`;
    const { data: signed, error: signError } = await bucket.createSignedUrl(path, 300, {
      transform: { width: 480, quality: 80 },
    });
    if (apply) {
      let thumbnail;
      if (!signError && signed?.signedUrl) {
        const response = await fetch(signed.signedUrl, { headers: { Accept: "image/webp" } });
        if (response.ok && response.headers.get("content-type")?.includes("image/webp")) {
          thumbnail = Buffer.from(await response.arrayBuffer());
        }
      }

      if (!thumbnail) {
        const { data: original, error: downloadError } = await bucket.download(path);
        if (downloadError || !original) {
          throw downloadError ?? new Error(`Could not download ${path}`);
        }
        let sharp;
        try {
          ({ default: sharp } = await import("sharp"));
        } catch {
          throw new Error(
            `Storage transformations are unavailable for ${path}. Install sharp with npm install --save-dev sharp, then rerun.`,
          );
        }
        thumbnail = await sharp(Buffer.from(await original.arrayBuffer()))
          .resize({ width: 480, withoutEnlargement: true })
          .webp({ quality: 80 })
          .toBuffer();
      }

      const { error: uploadError } = await bucket.upload(thumbnailPath, thumbnail, {
        contentType: "image/webp",
        cacheControl: "31536000",
        upsert: true,
      });
      if (uploadError) throw uploadError;
    }
    processed += 1;
  }
  if (rows.length < pageSize) break;
}

console.log(`${apply ? "Uploaded" : "Checked"} thumbnails for ${processed} listing photos.`);
if (!apply) console.log("Dry run only. Add --apply to upload thumbnails; originals are retained.");
