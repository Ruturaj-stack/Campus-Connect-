import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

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

export const discoverProperties = createServerFn({ method: "POST" })
  .inputValidator(discoveryFilter)
  .handler(async ({ data }) => {
    const { publicClient } = await import("./public-client.server");
    const client = publicClient();
    let query = client
      .from("properties")
      .select("*,property_images(*)")
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(100);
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
    return result.data;
  });

export const getPublicProperty = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().uuid() }).strict())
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
    const owner = await client.rpc("owner_name", { owner: result.data.owner_id });
    if (owner.error) throw new Error("Could not load listing owner");
    return { ...result.data, owner: owner.data ?? "" };
  });
