import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "@/integrations/supabase/types";
import { isPublishedPhoto, parsePhotoPath } from "./photo-access";

// Public capability issuance: only an exact photo published by its own uploader
// is eligible. Ordinary listing reads use anon RLS, never the privileged client.
export const publishedPhotoUrl = createServerFn({ method: "POST" })
  .validator(
    z
      .object({
        path: z.string().max(512),
        variant: z.enum(["full", "thumbnail"]).default("full"),
      })
      .strict(),
  )
  .handler(async ({ data }) => {
    setResponseHeader("Cache-Control", "no-store");
    const parsed = parsePhotoPath(data.path);
    if (!parsed) return "";
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) return "";
    const publicClient = createClient<Database>(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const headers = new Headers(init?.headers);
          if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
            headers.delete("Authorization");
          }
          headers.set("apikey", key);
          return fetch(input, { ...init, headers });
        },
      },
    });
    let allowed = false;
    if (parsed.folder === "sharing") {
      const result = await publicClient
        .from("room_sharing_posts")
        .select("user_id, status, image_urls")
        .eq("user_id", parsed.ownerId)
        .eq("status", "approved")
        .contains("image_urls", [data.path])
        .limit(1);
      const post = result.data?.[0];
      allowed =
        !result.error &&
        !!post &&
        isPublishedPhoto(data.path, {
          ownerId: post.user_id,
          folder: "sharing",
          status: post.status,
          imagePaths: post.image_urls,
        });
    } else {
      const result = await publicClient
        .from("property_images")
        .select("url, properties!inner(id, owner_id, status)")
        .eq("url", data.path)
        .eq("property_id", parsed.folder)
        .eq("properties.owner_id", parsed.ownerId)
        .eq("properties.status", "approved")
        .limit(1);
      const image = result.data?.[0];
      const listing = image?.properties;
      allowed =
        !result.error &&
        !!image &&
        !!listing &&
        isPublishedPhoto(data.path, {
          ownerId: listing.owner_id,
          folder: listing.id,
          status: listing.status,
          imagePaths: [image.url],
        });
    }
    if (!allowed) return "";
    // Privileged signing is needed because direct storage reads stay private.
    // Import only AFTER exact public publication and uploader authorization.
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const signed = await supabaseAdmin.storage
        .from("property-photos")
        .createSignedUrl(data.variant === "thumbnail" ? `${data.path}.thumb.webp` : data.path, 300);
      if (signed.error || !signed.data) {
        if (signed.error) {
          console.error(
            "[photos] createSignedUrl failed (check SUPABASE_SERVICE_ROLE_KEY in .env):",
            signed.error.message,
          );
        }
        return "";
      }
      const browserUrl = new URL(signed.data.signedUrl);
      const baseUrl = import.meta.env["VITE_SUPABASE_URL"] || process.env["SUPABASE_URL"];
      if (baseUrl) {
        const browserBase = new URL(baseUrl);
        browserUrl.protocol = browserBase.protocol;
        browserUrl.host = browserBase.host;
      }
      return browserUrl.toString();
    } catch (err) {
      console.error("[photos] Server signing failed:", err);
      return "";
    }
  });
