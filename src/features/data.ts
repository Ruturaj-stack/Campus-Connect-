import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { publishedPhotoUrl } from "@/lib/photos.functions";
import {
  discoverProperties,
  getPublicProperty,
  type DiscoveryFilter,
} from "@/lib/discovery.functions";
export const filteredPropertiesOptions = (filter: DiscoveryFilter = {}) =>
  queryOptions({
    queryKey: ["properties", filter],
    queryFn: () => discoverProperties({ data: filter }),
    staleTime: 5 * 60 * 1000,
  });
export const propertiesOptions = filteredPropertiesOptions();
export const propertyOptions = (id: string) =>
  queryOptions({
    queryKey: ["property", id],
    queryFn: () => getPublicProperty({ data: { id } }),
    staleTime: 5 * 60 * 1000,
  });
export const institutionsOptions = queryOptions({
  queryKey: ["institutions"],
  queryFn: async () => {
    const { data, error } = await supabase.from("institutions").select("*");
    if (error) throw error;
    return data;
  },
});
export async function imageUrl(path: string, thumbnail = false) {
  if (!path) return "";
  if (path.startsWith("https://") || path.startsWith("http://")) return path;
  try {
    const publicUrl = await publishedPhotoUrl({
      data: { path, variant: thumbnail ? "thumbnail" : "full" },
    });
    if (publicUrl) return publicUrl;
  } catch {
    // Fall back to the authenticated uploader or moderator signed URL.
  }
  const target = thumbnail ? `${path}.thumb.webp` : path;
  const { data } = await supabase.storage.from("property-photos").createSignedUrl(target, 3600);
  return data?.signedUrl ?? "";
}
