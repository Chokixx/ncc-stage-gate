import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

function checkPassword(provided: string) {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) throw new Error("ADMIN_PASSWORD no configurado");
  if (provided !== expected) throw new Error("Contraseña incorrecta");
}

export const verifyAdmin = createServerFn({ method: "POST" })
  .inputValidator((i) => z.object({ password: z.string().min(1).max(200) }).parse(i))
  .handler(async ({ data }) => {
    checkPassword(data.password);
    return { ok: true };
  });

// ---------- Sponsors ----------
export const adminListSponsors = createServerFn({ method: "POST" })
  .inputValidator((i) => z.object({ password: z.string().min(1).max(200) }).parse(i))
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { data: rows, error } = await supabaseAdmin
      .from("sponsors")
      .select("id, tier, position, name, logo_url")
      .order("tier")
      .order("position");
    if (error) throw new Error(error.message);
    return { sponsors: rows ?? [] };
  });

const SponsorTier = z.enum(["official", "strategic", "support"]);

export const adminUpsertSponsor = createServerFn({ method: "POST" })
  .inputValidator((i) =>
    z
      .object({
        password: z.string().min(1).max(200),
        id: z.string().uuid().optional(),
        tier: SponsorTier,
        name: z.string().min(1).max(200),
        logo_url: z.string().url().max(2000).nullable().optional(),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    if (data.id) {
      const { error } = await supabaseAdmin
        .from("sponsors")
        .update({ name: data.name, logo_url: data.logo_url ?? null, tier: data.tier })
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      return { ok: true };
    }
    // new: append at next position for tier
    const { data: maxRow } = await supabaseAdmin
      .from("sponsors")
      .select("position")
      .eq("tier", data.tier)
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    const nextPos = (maxRow?.position ?? 0) + 1;
    const { error } = await supabaseAdmin.from("sponsors").insert({
      tier: data.tier,
      position: nextPos,
      name: data.name,
      logo_url: data.logo_url ?? null,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteSponsor = createServerFn({ method: "POST" })
  .inputValidator((i) =>
    z
      .object({ password: z.string().min(1).max(200), id: z.string().uuid() })
      .parse(i),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { error } = await supabaseAdmin.from("sponsors").delete().eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminUploadSponsorLogo = createServerFn({ method: "POST" })
  .inputValidator((i) =>
    z
      .object({
        password: z.string().min(1).max(200),
        sponsorId: z.string().uuid(),
        filename: z.string().min(1).max(200),
        contentType: z.string().min(1).max(100),
        base64: z.string().min(1).max(8_000_000),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const bytes = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
    const safeName = data.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${data.sponsorId}/${Date.now()}_${safeName}`;
    const { error: upErr } = await supabaseAdmin.storage
      .from("sponsor-logos")
      .upload(path, bytes, { contentType: data.contentType, upsert: true });
    if (upErr) throw new Error(upErr.message);
    const { data: pub } = supabaseAdmin.storage.from("sponsor-logos").getPublicUrl(path);
    const { error } = await supabaseAdmin
      .from("sponsors")
      .update({ logo_url: pub.publicUrl })
      .eq("id", data.sponsorId);
    if (error) throw new Error(error.message);
    return { url: pub.publicUrl };
  });

// ---------- GMAT Teams ----------
export const adminListTeams = createServerFn({ method: "POST" })
  .inputValidator((i) => z.object({ password: z.string().min(1).max(200) }).parse(i))
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { data: rows, error } = await supabaseAdmin
      .from("gmat_teams")
      .select("id, position, name")
      .order("position");
    if (error) throw new Error(error.message);
    return { teams: rows ?? [] };
  });

export const adminUpdateTeam = createServerFn({ method: "POST" })
  .inputValidator((i) =>
    z
      .object({
        password: z.string().min(1).max(200),
        id: z.string().uuid(),
        name: z.string().min(1).max(200),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { error } = await supabaseAdmin
      .from("gmat_teams")
      .update({ name: data.name })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminAddTeam = createServerFn({ method: "POST" })
  .inputValidator((i) =>
    z
      .object({
        password: z.string().min(1).max(200),
        name: z.string().min(1).max(200),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { data: maxRow } = await supabaseAdmin
      .from("gmat_teams")
      .select("position")
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    const nextPos = (maxRow?.position ?? 0) + 1;
    const { error } = await supabaseAdmin
      .from("gmat_teams")
      .insert({ position: nextPos, name: data.name });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteTeam = createServerFn({ method: "POST" })
  .inputValidator((i) =>
    z
      .object({ password: z.string().min(1).max(200), id: z.string().uuid() })
      .parse(i),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { error } = await supabaseAdmin
      .from("gmat_teams")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminReplaceTeams = createServerFn({ method: "POST" })
  .inputValidator((i) =>
    z
      .object({
        password: z.string().min(1).max(200),
        names: z.array(z.string().min(1).max(200)).min(1).max(500),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    // Replace all: delete then insert
    const { error: delErr } = await supabaseAdmin
      .from("gmat_teams")
      .delete()
      .gte("position", 0);
    if (delErr) throw new Error(delErr.message);
    const rows = data.names.map((name, i) => ({ position: i + 1, name }));
    const { error } = await supabaseAdmin.from("gmat_teams").insert(rows);
    if (error) throw new Error(error.message);
    return { ok: true, count: rows.length };
  });

// ---------- GMAT Submissions ----------
export const adminListSubmissions = createServerFn({ method: "POST" })
  .inputValidator((i) => z.object({ password: z.string().min(1).max(200) }).parse(i))
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { data: rows, error } = await supabaseAdmin
      .from("gmat_submissions")
      .select("id, team, score, total, started_at, submitted_at, answers")
      .order("score", { ascending: false })
      .order("submitted_at", { ascending: true })
      .limit(500);
    if (error) throw new Error(error.message);
    return { submissions: rows ?? [] };
  });

// ---------- Stage Content ----------
const StageId = z.enum(["alpha", "beta", "delta", "omega"]);
const FileKind = z.enum(["sponsor_logo", "case_pdf", "case_data", "nda"]);

export const adminListStageContent = createServerFn({ method: "POST" })
  .inputValidator((i) => z.object({ password: z.string().min(1).max(200) }).parse(i))
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { data: rows, error } = await supabaseAdmin
      .from("stage_content")
      .select(
        "id, stage, intro, sponsor_enabled, sponsor_name, sponsor_logo_url, sponsor_link, case_pdf_url, case_pdf_name, case_data_enabled, case_data_url, case_data_name, nda_enabled, nda_url, nda_name, updated_at",
      )
      .order("stage");
    if (error) throw new Error(error.message);
    return { stages: rows ?? [] };
  });

export const adminUpdateStageContent = createServerFn({ method: "POST" })
  .inputValidator((i) =>
    z
      .object({
        password: z.string().min(1).max(200),
        stage: StageId,
        intro: z.string().max(5000),
        sponsor_enabled: z.boolean(),
        case_data_enabled: z.boolean(),
        sponsor_name: z.string().max(200),
        sponsor_link: z.string().url().max(2000).nullable(),
        nda_enabled: z.boolean().optional(),
        nda_signing_url: z.string().url().max(2000).refine((value) => value.startsWith("https://"), "El enlace debe comenzar con https://").nullable().optional(),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { error } = await supabaseAdmin
      .from("stage_content")
      .update({
        intro: data.intro,
        sponsor_enabled: data.sponsor_enabled,
        case_data_enabled: data.case_data_enabled,
        sponsor_name: data.sponsor_name,
        sponsor_link: data.sponsor_link,
        ...(data.nda_enabled === undefined ? {} : { nda_enabled: data.nda_enabled }),
        ...(data.nda_signing_url === undefined ? {} : { nda_url: data.nda_signing_url, nda_name: data.nda_signing_url ? "Diligenciar y firmar NDA en línea" : null }),
      })
      .eq("stage", data.stage);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminUploadStageFile = createServerFn({ method: "POST" })
  .inputValidator((i) =>
    z
      .object({
        password: z.string().min(1).max(200),
        stage: StageId,
        kind: FileKind,
        filename: z.string().min(1).max(200),
        contentType: z.string().min(1).max(100),
        base64: z.string().min(1).max(20_000_000),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const bytes = Uint8Array.from(atob(data.base64), (c) => c.charCodeAt(0));
    const safeName = data.filename.replace(/[^a-zA-Z0-9._-]/g, "_");
    const path = `${data.stage}/${data.kind}/${Date.now()}_${safeName}`;
    // Sponsor logos stay public; case material is stored in a private bucket and
    // is only ever served through the protected download endpoint.
    const bucket = data.kind === "sponsor_logo" ? "stage-files" : "case-private";
    const { error: upErr } = await supabaseAdmin.storage
      .from(bucket)
      .upload(path, bytes, { contentType: data.contentType, upsert: true });
    if (upErr) throw new Error(upErr.message);

    const publicUrl =
      data.kind === "sponsor_logo"
        ? supabaseAdmin.storage.from("stage-files").getPublicUrl(path).data.publicUrl
        : `private:${path}`;
    let upd;
    if (data.kind === "sponsor_logo") {
      upd = supabaseAdmin
        .from("stage_content")
        .update({ sponsor_logo_url: publicUrl })
        .eq("stage", data.stage);
    } else if (data.kind === "case_pdf") {
      upd = supabaseAdmin
        .from("stage_content")
        .update({ case_pdf_url: publicUrl, case_pdf_name: data.filename })
        .eq("stage", data.stage);
    } else if (data.kind === "case_data") {
      upd = supabaseAdmin
        .from("stage_content")
        .update({ case_data_url: publicUrl, case_data_name: data.filename })
        .eq("stage", data.stage);
    } else {
      // Subir el NDA activa de una vez su exigencia en la entrega de la etapa.
      upd = supabaseAdmin
        .from("stage_content")
        .update({ nda_url: publicUrl, nda_name: data.filename, nda_enabled: true })
        .eq("stage", data.stage);
    }
    const { error } = await upd;
    if (error) throw new Error(error.message);
    return { url: publicUrl };
  });

export const adminClearStageFile = createServerFn({ method: "POST" })
  .inputValidator((i) =>
    z.object({ password: z.string().min(1).max(200), stage: StageId, kind: FileKind }).parse(i),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    let upd;
    if (data.kind === "sponsor_logo") {
      upd = supabaseAdmin
        .from("stage_content")
        .update({ sponsor_logo_url: null })
        .eq("stage", data.stage);
    } else if (data.kind === "case_pdf") {
      upd = supabaseAdmin
        .from("stage_content")
        .update({ case_pdf_url: null, case_pdf_name: null })
        .eq("stage", data.stage);
    } else if (data.kind === "case_data") {
      upd = supabaseAdmin
        .from("stage_content")
        .update({ case_data_url: null, case_data_name: null })
        .eq("stage", data.stage);
    } else {
      upd = supabaseAdmin
        .from("stage_content")
        .update({ nda_url: null, nda_name: null, nda_enabled: false })
        .eq("stage", data.stage);
    }
    const { error } = await upd;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

// ---------- Equipos inscritos (página pública /equipos) ----------
const MemberSchema = z.object({
  name: z.string().min(1).max(200),
  email: z.string().max(200).default(""),
  phone: z.string().max(60).default(""),
});

export const adminListRegisteredTeams = createServerFn({ method: "POST" })
  .inputValidator((i) => z.object({ password: z.string().min(1).max(200) }).parse(i))
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { data: rows, error } = await supabaseAdmin
      .from("ncc_registered_teams")
      .select("id, position, name, members")
      .order("position");
    if (error) throw new Error(error.message);
    return { teams: rows ?? [] };
  });

export const adminUpsertRegisteredTeam = createServerFn({ method: "POST" })
  .inputValidator((i) =>
    z
      .object({
        password: z.string().min(1).max(200),
        id: z.string().uuid().optional(),
        name: z.string().min(1).max(300),
        members: z.array(MemberSchema).max(10),
      })
      .parse(i),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    if (data.id) {
      const { error } = await supabaseAdmin
        .from("ncc_registered_teams")
        .update({ name: data.name, members: data.members })
        .eq("id", data.id);
      if (error) throw new Error(error.message);
      return { ok: true };
    }
    const { data: maxRow } = await supabaseAdmin
      .from("ncc_registered_teams")
      .select("position")
      .order("position", { ascending: false })
      .limit(1)
      .maybeSingle();
    const { error } = await supabaseAdmin.from("ncc_registered_teams").insert({
      position: (maxRow?.position ?? 0) + 1,
      name: data.name,
      members: data.members,
    });
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminDeleteRegisteredTeam = createServerFn({ method: "POST" })
  .inputValidator((i) =>
    z.object({ password: z.string().min(1).max(200), id: z.string().uuid() }).parse(i),
  )
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { error } = await supabaseAdmin
      .from("ncc_registered_teams")
      .delete()
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const adminSeedRegisteredTeams = createServerFn({ method: "POST" })
  .inputValidator((i) => z.object({ password: z.string().min(1).max(200) }).parse(i))
  .handler(async ({ data }) => {
    checkPassword(data.password);
    const { count } = await supabaseAdmin
      .from("ncc_registered_teams")
      .select("id", { count: "exact", head: true });
    if ((count ?? 0) > 0) return { ok: true, inserted: 0 };
    const { EQUIPOS_NCC_2026 } = await import("@/lib/ncc/equipos-2026");
    const rows = EQUIPOS_NCC_2026.map((t, i) => ({
      position: i + 1,
      name: t.name,
      members: t.members,
    }));
    const { error } = await supabaseAdmin.from("ncc_registered_teams").insert(rows);
    if (error) throw new Error(error.message);
    return { ok: true, inserted: rows.length };
  });
