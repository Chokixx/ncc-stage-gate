import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Download, FileText, ExternalLink, Upload, CheckCircle2, Sparkles, Trophy, FileUp } from "lucide-react";
import { OmegaFireworks } from "@/components/ncc/OmegaGate";
import { Navbar } from "@/components/ncc/Navbar";
import { Footer } from "@/components/ncc/Footer";
import { Button } from "@/components/ui/button";
import { getStageContent } from "@/lib/ncc/stage-content.functions";
import { createSubmissionUploads, submitCaseFiles } from "@/lib/ncc/submission.functions";
import { supabase } from "@/integrations/supabase/client";
import { listRegisteredTeams } from "@/lib/ncc/registered-teams.functions";
import type { EquipoNCC } from "@/lib/ncc/equipos-2026";
import {
  OMEGA_MAX_FILE_BYTES,
  STANDARD_MAX_FILE_BYTES,
  omegaPresentationError,
} from "@/lib/ncc/submission-validation";

type StageId = "alpha" | "beta" | "delta" | "omega";

const STAGE_CONFIG: Record<
  StageId,
  { label: string; accent: string; tagline: string }
> = {
  alpha: {
    label: "ALPHA",
    accent: "#598c71",
    tagline: "Primera etapa — Fundamentos & framing.",
  },
  beta: {
    label: "BETA",
    accent: "#125b50",
    tagline: "Segunda etapa — Análisis & profundización.",
  },
  delta: {
    label: "DELTA",
    accent: "#9ebcac",
    tagline: "Etapa Delta — Estrategia & presentación.",
  },
  omega: {
    label: "OMEGA",
    accent: "#e7bd63",
    tagline: "Gran final — Presentación & premiación.",
  },
};


export const Route = createFileRoute("/etapa/$stage")({
  component: StagePage,
  head: ({ params }) => {
    const stage = ["alpha", "beta", "delta", "omega"].includes(params.stage)
      ? params.stage.toUpperCase()
      : "Etapa";
    const title = `${stage} — National Case Competition`;
    const description = stage === "OMEGA"
      ? "Entrega de la presentación final de Omega en PDF o PowerPoint."
      : `Contenido y entregables protegidos de la etapa ${stage}.`;
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
});

type StageContent = {
  intro: string;
  sponsor_enabled: boolean;
  sponsor_name: string;
  sponsor_logo_url: string | null;
  sponsor_link: string | null;
  case_pdf_available: boolean;
  case_pdf_name: string | null;
  case_data_enabled: boolean;
  case_data_available: boolean;
  case_data_name: string | null;
  nda_enabled: boolean;
  nda_available: boolean;
  nda_name: string | null;
  nda_signing_url: string | null;
};

function StagePage() {
  const { stage } = Route.useParams();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [content, setContent] = useState<StageContent | null>(null);
  const [downloading, setDownloading] = useState<"case_pdf" | "case_data" | "nda" | null>(null);
  const [downloadError, setDownloadError] = useState("");
  const [downloadEmail, setDownloadEmail] = useState("");
  const [downloadName, setDownloadName] = useState("");
  const [downloadTeam, setDownloadTeam] = useState("");
  const [upTeam, setUpTeam] = useState("");
  const [upName, setUpName] = useState("");
  const [upEmail, setUpEmail] = useState("");
  const [upPdf, setUpPdf] = useState<File | null>(null);
  const [upData, setUpData] = useState<File | null>(null);
  const [upYoutube, setUpYoutube] = useState("");
  const [annexes, setAnnexes] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadDone, setUploadDone] = useState(false);
  const [registeredTeams, setRegisteredTeams] = useState<EquipoNCC[]>([]);
  const [rosterError, setRosterError] = useState("");
  const [ndaMembers, setNdaMembers] = useState<{ name: string; file: File | null }[]>([
    { name: "", file: null },
  ]);
  const addNdaMember = () => setNdaMembers((members) => [...members, { name: "", file: null }]);
  const removeNdaMember = (index: number) =>
    setNdaMembers((members) => members.filter((_, position) => position !== index));
  const setNdaMemberName = (index: number, name: string) =>
    setNdaMembers((members) =>
      members.map((member, position) => (position === index ? { ...member, name } : member)),
    );
  const setNdaMemberFile = (index: number, file: File | null) =>
    setNdaMembers((members) =>
      members.map((member, position) => (position === index ? { ...member, file } : member)),
    );

  const submitCase = async () => {
    setUploadError("");
    const ndaRequired = stageId !== "omega" && Boolean(content?.nda_enabled);
    const email = upEmail.trim().toLowerCase();
    if (!upTeam.trim()) return setUploadError("Ingresa el nombre de tu equipo.");
    if (upName.trim().length < 3) return setUploadError("Ingresa tu nombre completo.");
    if (!/^\S+@\S+\.\S+$/.test(email)) return setUploadError("Ingresa un correo válido.");
    const youtubeMode = stageId === "delta";
    const omegaMode = stageId === "omega";
    const youtubeUrl = upYoutube.trim();
    if (youtubeMode) {
      if (!/^https:\/\/(www\.|m\.)?(youtube\.com|youtu\.be)\/\S+$/i.test(youtubeUrl))
        return setUploadError("Pega un enlace válido de YouTube (https://youtube.com/... o https://youtu.be/...).");
    } else if (omegaMode) {
      const error = omegaPresentationError(upPdf?.name, upPdf?.size);
      if (error) return setUploadError(error);
    } else {
      if (!upPdf) return setUploadError("Adjunta el caso resuelto en PDF.");
      if (upPdf.type !== "application/pdf") return setUploadError("El caso debe ser un archivo PDF.");
    }
    const pdfFile = youtubeMode ? null : upPdf;
    const dataFile = youtubeMode || omegaMode ? null : upData;
    const limit = omegaMode ? OMEGA_MAX_FILE_BYTES : STANDARD_MAX_FILE_BYTES;
    const ndaRows = ndaRequired
      ? ndaMembers.filter((member) => member.name.trim() || member.file)
      : ndaMembers.filter((member) => member.file);
    if (!ndaRequired) {
      for (const member of ndaRows) {
        if (member.name.trim().length < 3)
          return setUploadError("Escribe el nombre del integrante de cada NDA adjunto.");
      }
    }
    if (annexes.length > 10) return setUploadError("Puedes adjuntar hasta 10 anexos.");
    if (ndaRequired) {
      if (ndaRows.length === 0)
        return setUploadError("Sube el NDA firmado por cada integrante del equipo.");
      for (const member of ndaRows) {
        if (member.name.trim().length < 3)
          return setUploadError("Escribe el nombre completo de cada integrante con NDA.");
        if (!member.file) return setUploadError(`Falta el NDA firmado de ${member.name.trim()}.`);
        if (member.file.type !== "application/pdf")
          return setUploadError("Cada NDA debe ser un archivo PDF.");
      }
    }
    const completeNdaRows: { name: string; file: File }[] = [];
    for (const member of ndaRows) {
      if (!member.file) return setUploadError(`Falta el comprobante de ${member.name.trim()}.`);
      completeNdaRows.push({ name: member.name, file: member.file });
    }
    if (
      (pdfFile && pdfFile.size > limit) ||
      (dataFile && dataFile.size > limit) ||
      completeNdaRows.some((member) => member.file.size > limit) ||
      annexes.some((file) => file.size > limit)
    )
      return setUploadError(omegaMode ? "La presentación final no puede superar los 2 GB." : "Cada archivo debe pesar menos de 100 MB.");
    const password = localStorage.getItem(`ncc_${stageId}_password`);
    if (!password) {
      navigate({ to: "/", hash: stageId });
      return;
    }
    setUploading(true);
    try {
      const slots = !pdfFile && completeNdaRows.length === 0 && annexes.length === 0
        ? { pdf: null, data: null, nda: [] as { path: string; token: string }[], annexes: [] as { path: string; token: string }[] }
        : await createSubmissionUploads({
        data: {
          stage: stageId,
          password,
          team: upTeam.trim(),
          pdfName: pdfFile?.name ?? null,
          pdfSize: pdfFile?.size ?? null,
          dataName: dataFile?.name ?? null,
          ndaNames: completeNdaRows.map((member) => member.file.name),
          ndaMembers: completeNdaRows.map((member) => member.name.trim()),
          annexNames: annexes.map((file) => file.name),
        },
      });
      const put = async (slot: { path: string; token: string }, file: File) => {
        const { error } = await supabase.storage
          .from("case-submissions")
          .uploadToSignedUrl(slot.path, slot.token, file, {
            contentType: file.type || "application/octet-stream",
          });
        if (error) throw new Error(error.message);
      };
      if (slots.pdf && pdfFile) await put(slots.pdf, pdfFile);
      if (slots.data && dataFile) await put(slots.data, dataFile);
      await Promise.all(completeNdaRows.map((member, index) => {
        const slot = slots.nda[index];
        if (!slot) throw new Error("No se pudo preparar el comprobante del NDA.");
        return put(slot, member.file);
      }));
      await Promise.all(annexes.map((file, index) => {
        const slot = slots.annexes[index];
        if (!slot) throw new Error("No se pudo preparar el anexo.");
        return put(slot, file);
      }));
      await submitCaseFiles({
        data: {
          stage: stageId,
          password,
          team: upTeam.trim(),
          fullName: upName.trim(),
          email,
          pdf: slots.pdf && pdfFile ? { path: slots.pdf.path, filename: pdfFile.name, size: pdfFile.size } : null,
          data: slots.data && dataFile ? { path: slots.data.path, filename: dataFile.name } : null,
          youtubeUrl: youtubeMode ? youtubeUrl : null,
          nda: completeNdaRows.map((member, index) => {
            const slot = slots.nda[index];
            if (!slot) throw new Error("No se pudo registrar el comprobante del NDA.");
            return { path: slot.path, filename: member.file.name, member: member.name.trim() };
          }),
          annexes: annexes.map((file, index) => ({ path: slots.annexes[index].path, filename: file.name })),
        },
      });
      setUploadDone(true);
      setUpPdf(null);
      setUpData(null);
      setUpYoutube("");
      setNdaMembers([{ name: "", file: null }]);
      setAnnexes([]);
    } catch (error) {
      setUploadError(
        error instanceof Error ? error.message : "No se pudo enviar la entrega.",
      );
    } finally {
      setUploading(false);
    }
  };

  const stageId = stage as StageId;
  const config = STAGE_CONFIG[stageId];
  const ndaRequired = stageId !== "omega" && Boolean(content?.nda_enabled);
  const useRegisteredRoster = stageId === "delta" && ndaRequired;
  const showNda = stageId !== "omega" && (ndaRequired || Boolean(content?.nda_signing_url) || Boolean(content?.nda_available));
  const ndaComplete = ndaMembers.length > 0 && ndaMembers.every((member) => member.name.trim().length >= 3 && member.file?.type === "application/pdf");

  useEffect(() => {
    if (!ready || !useRegisteredRoster) return;
    void listRegisteredTeams().then(({ teams }) => {
      setRegisteredTeams(teams);
      setRosterError("");
    }).catch(() => setRosterError("No se pudo cargar la lista de equipos. Recarga la página."));
  }, [ready, useRegisteredRoster]);

  const selectDeliveryTeam = (name: string) => {
    setUpTeam(name);
    if (useRegisteredRoster) {
      const team = registeredTeams.find((item) => item.name === name);
      setNdaMembers(team?.members.map((member) => ({ name: member.name, file: null })) ?? []);
    }
  };

  useEffect(() => {
    if (!config) {
      navigate({ to: "/" });
      return;
    }
    const unlocked =
      typeof window !== "undefined" &&
      localStorage.getItem(`ncc_${stageId}_unlocked`) === "true";
    if (!unlocked) {
      navigate({ to: "/", hash: stageId });
      return;
    }
    setReady(true);
    const storedPassword =
      typeof window !== "undefined"
        ? localStorage.getItem(`ncc_${stageId}_password`)
        : null;
    void getStageContent({
      data: { stage: stageId, password: storedPassword },
    }).then((res) => {
      const c = res.content as Partial<StageContent> | null;
      if (!c) return setContent(null);
      setContent({
        intro: c.intro ?? "",
        sponsor_enabled: c.sponsor_enabled ?? false,
        sponsor_name: c.sponsor_name ?? "",
        sponsor_logo_url: c.sponsor_logo_url ?? null,
        sponsor_link: c.sponsor_link ?? null,
        case_pdf_available: c.case_pdf_available ?? false,
        case_pdf_name: c.case_pdf_name ?? null,
        case_data_enabled: c.case_data_enabled ?? true,
        case_data_available: c.case_data_available ?? false,
        case_data_name: c.case_data_name ?? null,
        nda_enabled: c.nda_enabled ?? false,
        nda_available: c.nda_available ?? false,
        nda_name: c.nda_name ?? null,
        nda_signing_url: c.nda_signing_url ?? null,
      });
    });
  }, [stageId, config, navigate]);

  const downloadFile = async (kind: "case_pdf" | "case_data" | "nda", filename: string) => {
    const email = downloadEmail.trim().toLowerCase();
    const fullName = downloadName.trim();
    const team = downloadTeam.trim();
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 254) {
      setDownloadError("Ingresa un correo electrónico válido para descargar.");
      return;
    }
    if (kind !== "nda") {
      if (fullName.length < 3) {
        setDownloadError("Ingresa tu nombre completo para descargar.");
        return;
      }
      if (!team) {
        setDownloadError("Ingresa el nombre de tu equipo para descargar.");
        return;
      }
    }
    const password = localStorage.getItem(`ncc_${stageId}_password`);
    if (!password) {
      navigate({ to: "/", hash: stageId });
      return;
    }
    setDownloading(kind);
    setDownloadError("");
    try {
      const response = await fetch("/api/public/stage-download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: stageId, kind, password, email, fullName, team }),
      });
      if (!response.ok) {
        const result = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(result?.error ?? "No se pudo preparar la descarga.");
      }
      const objectUrl = URL.createObjectURL(await response.blob());
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : "No se pudo preparar la descarga.");
    } finally {
      setDownloading(null);
    }
  };

  if (!ready || !config) {
    return (
      <div
        className="min-h-screen flex items-center justify-center"
        style={{ backgroundColor: "var(--ncc-cream)" }}
      >
        <p className="text-[var(--muted-foreground)] text-sm">Verificando acceso…</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--ncc-cream)] flex flex-col">
      <Navbar />
      <main className={stageId === "omega" ? "relative isolate flex-1 overflow-hidden bg-[var(--omega-night)]" : "flex-1"}>
        {stageId === "omega" && <OmegaFireworks />}
        {/* Hero / header */}
        {stageId === "omega" ? (
          <section className="relative w-full">
            <div className="relative mx-auto max-w-5xl px-6 py-16 text-center md:py-24">
              <Link
                to="/"
                className="mb-8 inline-flex items-center gap-2 text-sm text-primary-foreground/80 transition-colors hover:text-primary-foreground"
              >
                <ArrowLeft className="h-4 w-4" />
                Volver al inicio
              </Link>
              <div className="flex justify-center">
                <div className="inline-flex items-center gap-2 rounded-full border border-[var(--omega-gold)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--omega-gold)]">
                  <Sparkles className="h-4 w-4" />
                  Gran final · NCC 2026
                </div>
              </div>
              <h1 className="mt-6 font-serif text-6xl leading-none text-primary-foreground md:text-8xl">OMEGA</h1>
              <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-primary-foreground/85 md:text-xl">
                Llegó el momento. Sube la presentación final de tu equipo y cierra el National Case Competition en lo más alto.
              </p>
              <div className="mt-7 flex flex-wrap items-center justify-center gap-3 text-sm text-primary-foreground/85">
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--omega-panel)] px-4 py-2">
                  <Trophy className="h-4 w-4 text-[var(--omega-gold)]" />
                  Entrega de la final
                </span>
                <span className="inline-flex items-center gap-2 rounded-full bg-[var(--omega-panel)] px-4 py-2">
                  <FileUp className="h-4 w-4 text-[var(--omega-gold)]" />
                  PDF o PowerPoint · hasta 2 GB
                </span>
              </div>
              <OmegaDeadline />
            </div>
          </section>
        ) : (
        <section
          className="w-full"
          style={{ backgroundColor: "#125b50" }}
        >
          <div className="max-w-5xl mx-auto px-6 py-16 md:py-24 text-white">
            <Link
              to="/"
              className="inline-flex items-center gap-2 text-sm text-white/80 hover:text-white transition-colors mb-6"
            >
              <ArrowLeft className="h-4 w-4" />
              Volver al inicio
            </Link>
            <p className="text-xs uppercase tracking-[0.22em] opacity-80">
              Etapa
            </p>
            <h1 className="font-serif text-5xl md:text-7xl mt-2">
              {config.label}
            </h1>
            <p className="mt-4 text-white/85 max-w-2xl text-lg">
              {config.tagline}
            </p>
          </div>
        </section>
        )}

        {/* Case description */}
        <section className={stageId === "omega" ? "relative w-full" : "w-full"}>
          <div className={stageId === "omega" ? "max-w-3xl mx-auto px-6 pb-20" : "max-w-5xl mx-auto px-6 py-16 md:py-20"}>
            {stageId !== "omega" && (<>
            <div
              className="bg-white rounded-xl border border-[var(--ncc-steel)] p-8 md:p-10 shadow-[0_4px_24px_rgba(18,91,80,0.06)]"
              style={{ borderLeft: `4px solid ${config.accent}` }}
            >
              <p className="text-xs uppercase tracking-[0.18em] text-[var(--ncc-medium)] font-medium">
                Descripción del caso
              </p>
              <h2 className="font-serif text-3xl md:text-4xl text-[var(--ncc-deep)] mt-2">
                {content?.intro
                  ? `Caso ${config.label}`
                  : "Caso pendiente de publicación"}
              </h2>
              {content?.intro ? (
                <p className="mt-4 text-[var(--muted-foreground)] leading-relaxed whitespace-pre-line">
                  {content.intro}
                </p>
              ) : (
                <p className="mt-4 text-[var(--muted-foreground)] leading-relaxed">
                  El caso de esta etapa se publicará próximamente.
                </p>
              )}
            </div>

            {/* Sponsor */}
            {content?.sponsor_enabled && content?.sponsor_logo_url && (
              <div className="mt-8 bg-white rounded-xl border border-[var(--ncc-steel)] overflow-hidden">
                <div className="flex items-center justify-between gap-4 px-6 pt-5 pb-4 flex-wrap">
                  <div>
                    <p className="text-xs uppercase tracking-[0.18em] text-[var(--ncc-medium)] font-medium">
                      Patrocinador oficial del caso
                    </p>
                    <p className="font-serif text-2xl text-[var(--ncc-deep)] mt-1">
                      {content.sponsor_name || "Patrocinador"}
                    </p>
                  </div>
                  {content.sponsor_link && (
                    <a
                      href={content.sponsor_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-sm text-[var(--ncc-deep)] hover:underline"
                    >
                      Visitar sitio <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
                <a
                  href={content.sponsor_link ?? content.sponsor_logo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full bg-[var(--ncc-cream)] border-t border-[var(--ncc-steel)]"
                >
                  <img
                    src={content.sponsor_logo_url}
                    alt={content.sponsor_name || "Patrocinador"}
                    className="w-full h-auto max-h-[460px] object-contain p-2 md:p-4"
                    loading="lazy"
                  />
                </a>
              </div>
              )}

            {/* Downloadables */}
            <div className="mt-10">
              <h3 className="font-serif text-2xl md:text-3xl text-[var(--ncc-deep)]">
                Descargables
              </h3>
              <p className="text-sm text-[var(--muted-foreground)] mt-2">
                Documentos y recursos para trabajar el caso.
              </p>

              <div className="mt-5 max-w-md">
                <label htmlFor="download-email" className="block text-sm font-medium text-[var(--ncc-deep)]">
                  Correo electrónico para la descarga
                </label>
                <input
                  id="download-email"
                  type="email"
                  value={downloadEmail}
                  onChange={(event) => setDownloadEmail(event.target.value)}
                  placeholder="nombre@correo.com"
                  autoComplete="email"
                  required
                  maxLength={254}
                  className="mt-2 w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--ncc-deep)]"
                />
                <label
                  htmlFor="download-name"
                  className="block text-sm font-medium text-[var(--ncc-deep)] mt-4"
                >
                  Nombre completo
                </label>
                <input
                  id="download-name"
                  type="text"
                  value={downloadName}
                  onChange={(event) => setDownloadName(event.target.value)}
                  placeholder="Nombre y apellido"
                  autoComplete="name"
                  required
                  maxLength={120}
                  className="mt-2 w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--ncc-deep)]"
                />
                <label
                  htmlFor="download-team"
                  className="block text-sm font-medium text-[var(--ncc-deep)] mt-4"
                >
                  Equipo
                </label>
                <input
                  id="download-team"
                  type="text"
                  value={downloadTeam}
                  onChange={(event) => setDownloadTeam(event.target.value)}
                  placeholder="Nombre del equipo"
                  autoComplete="organization"
                  required
                  maxLength={120}
                  className="mt-2 w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--ncc-deep)]"
                />
                <p className="mt-1.5 text-xs text-[var(--muted-foreground)]">
                  Estos datos aparecerán en la marca de agua del archivo descargado.
                </p>
              </div>

              <div className="mt-6 grid sm:grid-cols-2 gap-4">
                {[
                  {
                    title: "Brief del caso (PDF)",
                    available: content?.case_pdf_available,
                    name: content?.case_pdf_name,
                    kind: "case_pdf" as const,
                  },
                  ...(content?.case_data_enabled === false ? [] : [{
                    title: "Base de datos del caso",
                    available: content?.case_data_available,
                    name: content?.case_data_name,
                    kind: "case_data" as const,
                  }]),
                ].map((item) => (
                  <div
                    key={item.title}
                    className="flex items-center justify-between gap-4 bg-white rounded-lg border border-[var(--ncc-steel)] p-5 hover:shadow-[0_4px_18px_rgba(18,91,80,0.08)] transition-shadow"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="h-10 w-10 rounded-md flex items-center justify-center shrink-0"
                        style={{ backgroundColor: "var(--ncc-mint)" }}
                      >
                        <FileText className="h-5 w-5 text-[var(--ncc-deep)]" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[var(--ncc-deep)] truncate">
                          {item.title}
                        </p>
                        <p className="text-xs text-[var(--muted-foreground)] truncate">
                          {item.available
                            ? (item.name ?? "Archivo disponible")
                            : "Disponible próximamente"}
                        </p>
                      </div>
                    </div>
                    {item.available ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => void downloadFile(item.kind, item.name ?? "archivo")}
                        disabled={downloading !== null}
                        className="bg-[var(--ncc-deep)] text-primary-foreground hover:opacity-90"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {downloading === item.kind ? "Preparando…" : "Descargar"}
                      </Button>
                    ) : (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled
                        className="border-[var(--ncc-steel)] text-[var(--muted-foreground)]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        Descargar
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              {downloadError && (
                <p className="mt-4 text-sm text-destructive" role="alert">
                  {downloadError}
                </p>
              )}
            </div>

            </>)}
            {/* Entrega del caso */}
            <div className={stageId === "omega" ? "" : "mt-12"}>
              <h3 className={stageId === "omega" ? "sr-only" : "font-serif text-2xl md:text-3xl text-[var(--ncc-deep)]"}>
                Entrega del caso
              </h3>
              <p className={stageId === "omega" ? "text-center text-sm text-primary-foreground/80" : "text-sm text-[var(--muted-foreground)] mt-2"}>
                {stageId === "omega"
                  ? "Sube la presentación final de tu equipo en PDF, PPT o PPTX. Un solo archivo, de máximo 2 GB."
                  : ndaRequired
                    ? "Todos los integrantes deben firmar el NDA y adjuntar su comprobante individual en PDF antes de entregar. El Excel es opcional."
                    : stageId === "delta"
                      ? "Pega aquí el enlace de YouTube con la solución de tu equipo."
                      : "Sube aquí la solución de tu equipo. El PDF es obligatorio; el archivo de Excel es opcional."}
              </p>

              <div className={stageId === "omega" ? "mt-5 mx-auto max-w-2xl rounded-2xl border border-[var(--omega-gold)] bg-card p-7 md:p-10 shadow-[0_24px_80px_rgba(0,0,0,0.28)]" : "mt-5 bg-white rounded-xl border border-[var(--ncc-steel)] p-6 md:p-8 max-w-2xl"}>
                {uploadDone ? (
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="h-6 w-6 text-[var(--ncc-deep)] shrink-0" />
                    <div>
                      <p className="font-medium text-[var(--ncc-deep)]">Entrega recibida</p>
                      <p className="text-sm text-[var(--muted-foreground)] mt-1">
                        Tu entrega quedó registrada correctamente.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-4 border-[var(--ncc-steel)]"
                        onClick={() => setUploadDone(false)}
                      >
                        Enviar otra entrega
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="grid min-w-0 gap-4 [&>div]:min-w-0 [&_input]:min-w-0 [&_input]:max-w-full [&_select]:min-w-0 [&_select]:max-w-full">
                    <div>
                      <label htmlFor="up-team" className="block text-sm font-medium text-[var(--ncc-deep)]">
                        Equipo
                      </label>
                      {useRegisteredRoster ? (
                        <select id="up-team" value={upTeam} onChange={(event) => selectDeliveryTeam(event.target.value)} disabled={uploading} className="mt-2 w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2.5 text-sm">
                          <option value="">Selecciona tu equipo</option>
                          {registeredTeams.map((team, index) => <option key={`${team.name}-${index}`} value={team.name}>{team.name}</option>)}
                        </select>
                      ) : <input
                        id="up-team"
                        type="text"
                        value={upTeam}
                        onChange={(e) => setUpTeam(e.target.value)}
                        placeholder="Nombre del equipo"
                        maxLength={120}
                        className="mt-2 w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--ncc-deep)]"
                      />}
                      {rosterError && <p role="alert" className="mt-2 text-sm text-destructive">{rosterError}</p>}
                    </div>
                    <div>
                      <label htmlFor="up-name" className="block text-sm font-medium text-[var(--ncc-deep)]">
                        Nombre completo
                      </label>
                      <input
                        id="up-name"
                        type="text"
                        value={upName}
                        onChange={(e) => setUpName(e.target.value)}
                        placeholder="Nombre y apellido"
                        maxLength={120}
                        className="mt-2 w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--ncc-deep)]"
                      />
                    </div>
                    <div>
                      <label htmlFor="up-email" className="block text-sm font-medium text-[var(--ncc-deep)]">
                        Correo electrónico
                      </label>
                      <input
                        id="up-email"
                        type="email"
                        value={upEmail}
                        onChange={(e) => setUpEmail(e.target.value)}
                        placeholder="nombre@correo.com"
                        maxLength={254}
                        className="mt-2 w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--ncc-deep)]"
                      />
                    </div>
                    {stageId === "delta" ? (
                      <div>
                        <label htmlFor="up-youtube" className="block text-sm font-medium text-[var(--ncc-deep)]">
                          Enlace de YouTube de la entrega
                        </label>
                        <input
                          id="up-youtube"
                          type="url"
                          value={upYoutube}
                          onChange={(e) => setUpYoutube(e.target.value)}
                          placeholder="https://youtu.be/..."
                          maxLength={500}
                          disabled={uploading || (ndaRequired && !ndaComplete)}
                          className="mt-2 w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--ncc-deep)]"
                        />
                      </div>
                    ) : (
                      <>
                    <div>
                      <label htmlFor="up-pdf" className="block text-sm font-medium text-[var(--ncc-deep)]">
                        {stageId === "omega" ? "Presentación final (PDF o PowerPoint)" : "Caso resuelto (PDF)"}
                      </label>
                      <input
                        id="up-pdf"
                        type="file"
                        accept={stageId === "omega" ? ".pdf,.ppt,.pptx,application/pdf,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation" : "application/pdf"}
                        disabled={uploading || (ndaRequired && !ndaComplete)}
                        onChange={(e) => setUpPdf(e.target.files?.[0] ?? null)}
                        className="mt-2 w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2.5 text-sm file:mr-3 file:rounded file:border-0 file:bg-[var(--ncc-mint)] file:px-3 file:py-1.5 file:text-[var(--ncc-deep)]"
                      />
                    </div>
                    {stageId !== "omega" && (
                      <div>
                        <label htmlFor="up-data" className="block text-sm font-medium text-[var(--ncc-deep)]">
                          Archivo de Excel (opcional)
                        </label>
                        <input
                          id="up-data"
                          type="file"
                          accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                          disabled={uploading || (ndaRequired && !ndaComplete)}
                          onChange={(e) => setUpData(e.target.files?.[0] ?? null)}
                          className="mt-2 w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2.5 text-sm file:mr-3 file:rounded file:border-0 file:bg-[var(--ncc-mint)] file:px-3 file:py-1.5 file:text-[var(--ncc-deep)]"
                        />
                      </div>
                    )}
                      </>
                    )}
                    {showNda && (
                      <div className="rounded-lg border border-[var(--ncc-steel)] bg-[var(--ncc-cream)] p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <p className="text-sm font-medium text-[var(--ncc-deep)]">
                            {ndaRequired ? "NDA firmado por cada integrante" : "NDA firmado (opcional)"}
                          </p>
                          {content?.nda_signing_url ? (
                            <Button asChild size="lg" className="h-auto min-h-14 w-full whitespace-normal px-4 py-4 text-base font-semibold [&_svg]:size-5">
                              <a href={content.nda_signing_url} target="_blank" rel="noopener noreferrer"><ExternalLink />Diligenciar y firmar NDA</a>
                            </Button>
                          ) : content?.nda_available ? <Button
                            type="button"
                            onClick={() =>
                              void downloadFile("nda", content?.nda_name ?? "NDA.pdf")
                            }
                            disabled={downloading !== null}
                            variant="outline" size="sm"
                          >
                            <Download className="h-3.5 w-3.5" />
                            {downloading === "nda" ? "Preparando…" : "Descargar NDA"}
                          </Button> : null}
                        </div>
                        <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                          {!ndaRequired
                            ? "No es obligatorio. Si ya lo firmaron, pueden adjuntar el comprobante en PDF de cada integrante."
                            : content?.nda_signing_url
                            ? "Cada integrante debe diligenciar y firmar en el enlace. Adjunta el PDF firmado o comprobante de firma de cada persona. NCC revisará los comprobantes."
                            : "Sube el NDA firmado en PDF por cada integrante."}
                        </p>
                        <div className="mt-4 space-y-3">
                          {ndaMembers.map((member, index) => (
                            <div
                              key={index}
                              className="grid min-w-0 gap-2 sm:grid-cols-2 sm:items-center"
                            >
                              <input
                                type="text"
                                value={member.name}
                                readOnly={useRegisteredRoster}
                                aria-label={`Nombre del integrante ${index + 1}`}
                                onChange={(e) => setNdaMemberName(index, e.target.value)}
                                placeholder={`Integrante ${index + 1}`}
                                maxLength={120}
                                className="w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2.5 text-sm outline-none focus:border-[var(--ncc-deep)]"
                              />
                              <div className="flex min-w-0 items-center gap-2">
                                <input
                                  type="file"
                                  accept="application/pdf"
                                  aria-label={`Comprobante NDA de ${member.name || `integrante ${index + 1}`}`}
                                  disabled={uploading}
                                  onChange={(e) =>
                                    setNdaMemberFile(index, e.target.files?.[0] ?? null)
                                  }
                                  className="w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2 text-xs file:mr-3 file:rounded file:border-0 file:bg-[var(--ncc-mint)] file:px-3 file:py-1.5 file:text-[var(--ncc-deep)]"
                                />
                                {!useRegisteredRoster && ndaMembers.length > 1 && (
                                  <Button variant="ghost" size="sm"
                                    type="button"
                                    onClick={() => removeNdaMember(index)}
                                    aria-label={`Quitar integrante ${index + 1}`}
                                    className="shrink-0 text-xs text-[var(--muted-foreground)] underline"
                                  >
                                    Quitar
                                  </Button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                        {!useRegisteredRoster && ndaMembers.length < 8 && (
                          <Button variant="ghost" size="sm"
                            type="button"
                            onClick={addNdaMember}
                            className="mt-3 text-xs font-medium text-[var(--ncc-deep)] underline"
                          >
                            + Añadir integrante
                          </Button>
                        )}
                        {useRegisteredRoster && !upTeam && <p className="mt-3 text-sm text-muted-foreground">Selecciona tu equipo para ver sus integrantes.</p>}
                        {ndaRequired && <p className="mt-3 text-xs text-muted-foreground">{ndaComplete ? "Comprobantes adjuntos de todos los integrantes." : "Pendiente: comprobante individual de cada integrante para habilitar la entrega."}</p>}
                      </div>
                    )}
                    {stageId !== "omega" && (
                    <div className="rounded-lg border border-[var(--ncc-steel)] bg-[var(--ncc-cream)] p-4">
                      <label htmlFor="up-annexes" className="block text-sm font-medium text-[var(--ncc-deep)]">
                        Anexos (opcional)
                      </label>
                      <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                        Puedes subir PDF, Excel o cualquier otro archivo de apoyo (hasta 10, máximo 100 MB cada uno).
                      </p>
                      <input
                        id="up-annexes"
                        type="file"
                        multiple
                        disabled={uploading}
                        onChange={(e) => {
                          const files = Array.from(e.target.files ?? []);
                          setAnnexes((current) => [...current, ...files].slice(0, 10));
                          e.target.value = "";
                        }}
                        className="mt-2 w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2.5 text-sm file:mr-3 file:rounded file:border-0 file:bg-[var(--ncc-mint)] file:px-3 file:py-1.5 file:text-[var(--ncc-deep)]"
                      />
                      {annexes.length > 0 && (
                        <ul className="mt-3 space-y-1">
                          {annexes.map((file, index) => (
                            <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-2 text-xs text-[var(--ncc-deep)]">
                              <span className="truncate">{file.name}</span>
                              <Button variant="ghost" size="sm" type="button" disabled={uploading}
                                onClick={() => setAnnexes((current) => current.filter((_, i) => i !== index))}
                                className="shrink-0 text-xs underline">Quitar</Button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    )}
                    {stageId === "omega" && (
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Para archivos grandes, la subida puede tardar varios minutos. No cierres ni recargues esta página hasta ver la confirmación.
                      </p>
                    )}
                    <Button
                      type="button"
                      onClick={() => void submitCase()}
                      disabled={uploading || (ndaRequired && !ndaComplete)}
                      className="bg-[var(--ncc-deep)] text-primary-foreground hover:opacity-90 w-full sm:w-auto"
                    >
                      <Upload className="h-4 w-4" />
                      {uploading ? "Enviando…" : "Enviar entrega"}
                    </Button>
                    {uploadError && (
                      <p className="text-sm text-destructive" role="alert">
                        {uploadError}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

// Hora límite de la entrega final (solo informativa; no bloquea la entrega).
const OMEGA_DEADLINE = new Date("2026-11-28T12:59:00-05:00").getTime();

function OmegaDeadline() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const diff = now === null ? null : Math.max(0, OMEGA_DEADLINE - now);
  const parts = diff === null ? null : [
    { v: Math.floor(diff / 3_600_000), l: "Horas" },
    { v: Math.floor((diff / 60_000) % 60), l: "Minutos" },
    { v: Math.floor((diff / 1000) % 60), l: "Segundos" },
  ];
  return (
    <div className="mx-auto mt-10 max-w-xl rounded-2xl border border-[var(--omega-gold)] bg-[var(--omega-panel)]/70 px-6 py-6 backdrop-blur-sm">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--omega-gold)]">
        Plazo de entrega
      </p>
      <p className="mt-2 font-serif text-2xl text-primary-foreground md:text-3xl">
        Hasta las 12:59 p. m. del 28 de noviembre
      </p>
      {parts && diff! > 0 ? (
        <div className="mt-5 grid grid-cols-3 gap-3">
          {parts.map((p) => (
            <div key={p.l} className="rounded-xl bg-[var(--omega-night)]/80 py-3">
              <p className="font-serif text-3xl tabular-nums text-[var(--omega-gold)] md:text-4xl">
                {String(p.v).padStart(2, "0")}
              </p>
              <p className="mt-1 text-[11px] uppercase tracking-widest text-primary-foreground/70">{p.l}</p>
            </div>
          ))}
        </div>
      ) : parts ? (
        <p className="mt-3 text-sm text-primary-foreground/80">El plazo de entrega terminó.</p>
      ) : null}
    </div>
  );
}
