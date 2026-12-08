import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { isPublishedPhoto } from "./photo-access";

export const discoveryFilter = z
  .object({
    location: z.string().max(500).default(""),
    type: z.string().max(50).default(""),
    budget: z.string().max(20).default(""),
    food: z.boolean().default(false),
    ac: z.boolean().default(false),
    furnished: z.boolean().default(false),
  })
  .strict();
export type DiscoveryFilter = z.input<typeof discoveryFilter>;

async function signPhotos(paths: string[]) {
  if (!paths.length) return [] as string[];
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const storage = supabaseAdmin.storage.from("property-photos");
    const { data, error } = await storage.createSignedUrls(paths, 3600);
    const signed =
      !error && data
        ? data.map((item) => item.signedUrl ?? "")
        : await Promise.all(
            paths.map(async (path) => {
              const result = await storage.createSignedUrl(path, 3600);
              return result.data?.signedUrl ?? "";
            }),
          );
    const browserOrigin = new URL(import.meta.env["VITE_SUPABASE_URL"]).origin;
    return signed.map((url) => {
      if (!url) return "";
      const browserUrl = new URL(url);
      browserUrl.protocol = new URL(browserOrigin).protocol;
      browserUrl.host = new URL(browserOrigin).host;
      return browserUrl.toString();
    });
  } catch {
    return paths.map(() => "");
  }
}

export const discoverProperties = createServerFn({ method: "POST" })
  .validator(discoveryFilter)
  .handler(async ({ data }) => {
    const { publicClient } = await import("./public-client.server");
    const client = publicClient();
    let query = client
      .from("properties")
      .select("*,property_images(url)")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(100)
      .order("position", { referencedTable: "property_images", ascending: true })
      .limit(1, { referencedTable: "property_images" });
    const term = data.location
      .trim()
      .replace(/[%_(),.\\"']/g, " ")
      .trim();
    if (term) {
      const institutions = await client
        .from("institutions")
        .select("id")
        .ilike("name", `%${term}%`)
        .limit(100);
      if (institutions.error) throw new Error("Could not search institutions");
      const ids = institutions.data.map((i) => i.id);
      const conditions = [`location.ilike.%${term}%`, `name.ilike.%${term}%`];
      if (ids.length) conditions.push(`institution_id.in.(${ids.join(",")})`);
      query = query.or(conditions.join(","));
    }
    if (data.type) query = query.eq("type", data.type);
    if (data.budget && Number.isFinite(Number(data.budget)) && Number(data.budget) >= 0)
      query = query.lte("rent", Number(data.budget));
    if (data.food) query = query.eq("food", true);
    if (data.ac) query = query.eq("ac", true);
    if (data.furnished) query = query.eq("furnished", true);
    const result = await query;
    if (result.error) throw new Error("Could not load approved accommodation");
    const paths = result.data.map((property) => {
      const path = property.property_images[0]?.url;
      return path &&
        isPublishedPhoto(path, {
          ownerId: property.owner_id,
          folder: property.id,
          status: property.status,
          imagePaths: [path],
        })
        ? path
        : null;
    });
    const allPaths = paths.filter((path): path is string => Boolean(path));
    const signed = await signPhotos(allPaths);
    let imageIndex = 0;
    return result.data.map((property, propertyIndex) => {
      if (!paths[propertyIndex]) return { ...property, property_images: [] };
      const full = signed[imageIndex] ?? "";
      imageIndex += 1;
      return {
        ...property,
        property_images: [{ url: full }],
      };
    });
  });

export const getPublicProperty = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.string().uuid() }).strict())
  .handler(async ({ data }) => {
    const { publicClient } = await import("./public-client.server");
    const client = publicClient();
    const result = await client
      .from("properties")
      .select("*,property_images(*)")
      .eq("id", data.id)
      .eq("status", "approved")
      .maybeSingle();
    if (result.error) throw new Error("Could not load this approved property");
    if (!result.data) return null;
    const property = result.data;
    const publishedImages = property.property_images.filter((image) =>
      isPublishedPhoto(image.url, {
        ownerId: property.owner_id,
        folder: property.id,
        status: property.status,
        imagePaths: [image.url],
      }),
    );
    const [owner, photos] = await Promise.all([
      client.rpc("owner_name", { owner: property.owner_id }),
      signPhotos(publishedImages.map((image) => image.url)),
    ]);
    if (owner.error) throw new Error("Could not load listing owner");
    return {
      ...property,
      property_images: publishedImages.map((image, index) => ({
        ...image,
        url: photos[index] ?? "",
      })),
      owner: owner.data ?? "",
    };
  });
