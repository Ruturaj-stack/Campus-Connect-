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
  });
export const propertiesOptions = filteredPropertiesOptions();
export const propertyOptions = (id: string) =>
  queryOptions({
    queryKey: ["property", id],
    queryFn: () => getPublicProperty({ data: { id } }),
  });
export const institutionsOptions = queryOptions({
  queryKey: ["institutions"],
  queryFn: async () => {
    const { data, error } = await supabase.from("institutions").select("*");
    if (error) throw error;
    return data;
  },
});
export async function imageUrl(path: string) {
  if (!path) return "";
  if (path.startsWith("https://") || path.startsWith("http://")) return path;
  try {
    const publicUrl = await publishedPhotoUrl({ data: { path } });
    if (publicUrl) return publicUrl;
  } catch {
    // Fall back to authenticated uploader/moderator signed URL
  }
  const { data } = await supabase.storage.from("property-photos").createSignedUrl(path, 3600);
  return data?.signedUrl ?? "";
}
