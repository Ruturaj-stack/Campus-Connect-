import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { publishedPhotoUrl } from "@/lib/photos.functions";
export const propertiesOptions = queryOptions({
  queryKey: ["properties"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("properties")
      .select("*, property_images(*)")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return data;
  },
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
  if (path.startsWith("https://")) return path;
  const publicUrl = await publishedPhotoUrl({ data: { path } });
  if (publicUrl) return publicUrl;
  const { data } = await supabase.storage.from("property-photos").createSignedUrl(path, 3600);
  return data?.signedUrl ?? "";
}
