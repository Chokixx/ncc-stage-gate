import { createFileRoute, Link } from "@tanstack/react-router";
import { Fragment, useEffect, useState, type FormEvent, type ChangeEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Lock,
  ArrowLeft,
  Trash2,
  Plus,
  Upload,
  Save,
  LogOut,
  ShieldOff,
  ShieldCheck,
} from "lucide-react";
import { Navbar } from "@/components/ncc/Navbar";
import { Footer } from "@/components/ncc/Footer";
import {
  verifyAdmin,
  adminListSponsors,
  adminUpsertSponsor,
  adminDeleteSponsor,
  adminUploadSponsorLogo,
  adminListTeams,
  adminUpdateTeam,
  adminReplaceTeams,
  adminAddTeam,
  adminDeleteTeam,
  adminListSubmissions,
  adminListStageContent,
  adminUpdateStageContent,
  adminUploadStageFile,
  adminClearStageFile,
  adminListRegisteredTeams,
  adminUpsertRegisteredTeam,
  adminDeleteRegisteredTeam,
  adminSeedRegisteredTeams,
} from "@/lib/ncc/admin.functions";
import { answersToLetters, durationMinutes } from "@/lib/ncc/gmat-format";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/admin")({
  component: AdminPage,
  head: () => ({
    meta: [
      { title: "Administrador — NCC" },
      { property: "og:title", content: "Administrador — NCC" },
      { property: "og:description", content: "Panel de administración del NCC." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "description", content: "Panel de administración del NCC." },
    ],
  }),
});

const PASS_KEY = "ncc_admin_pass";

type Sponsor = {
  id: string;
  tier: "official" | "strategic" | "support";
  position: number;
  name: string;
  logo_url: string | null;
};
type Team = { id: string; position: number; name: string };

function AdminPage() {
  const [password, setPassword] = useState<string | null>(null);
  const [pwInput, setPwInput] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const verify = useServerFn(verifyAdmin);

  useEffect(() => {
    const saved = sessionStorage.getItem(PASS_KEY);
    if (saved) setPassword(saved);
  }, []);

  const onLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await verify({ data: { password: pwInput } });
      sessionStorage.setItem(PASS_KEY, pwInput);
      setPassword(pwInput);
    } catch {
      setError("Contraseña incorrecta.");
    } finally {
      setLoading(false);
    }
  };

  const onLogout = () => {
    sessionStorage.removeItem(PASS_KEY);
    setPassword(null);
    setPwInput("");
  };

  if (!password) {
    return (
      <div className="min-h-screen bg-[var(--ncc-cream)] flex flex-col">
        <Navbar />
        <main className="flex-1 flex items-center justify-center px-6 py-20">
          <div
            className="w-full max-w-md bg-white rounded-xl border border-[var(--ncc-steel)] p-8 shadow-[0_4px_24px_rgba(18,91,80,0.08)]"
            style={{ borderTop: "4px solid #125b50" }}
          >
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs text-[var(--muted-foreground)] hover:text-[var(--ncc-deep)] mb-4"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Volver al inicio
            </Link>
            <div className="flex justify-center">
              <div className="h-12 w-12 rounded-full bg-[var(--ncc-mint)] flex items-center justify-center">
                <Lock className="h-5 w-5 text-[var(--ncc-deep)]" />
              </div>
            </div>
            <h1 className="font-serif text-2xl text-center mt-4 text-[var(--ncc-deep)]">
              Panel de administrador
            </h1>
            <p className="text-sm text-center text-[var(--muted-foreground)] mt-2">
              Ingresa la contraseña para continuar.
            </p>
            <form onSubmit={onLogin} className="mt-6 space-y-3">
              <input
                type="password"
                value={pwInput}
                onChange={(e) => setPwInput(e.target.value)}
                placeholder="Contraseña"
                className="w-full rounded-md border px-4 py-2.5 text-sm outline-none focus:border-[var(--ncc-deep)]"
                style={{ borderColor: "#9ebcac" }}
                autoFocus
              />
              {error && (
                <p className="text-sm" style={{ color: "#b3471a" }}>
                  {error}
                </p>
              )}
              <button
                type="submit"
                disabled={loading || !pwInput}
                className="w-full rounded-md bg-[var(--ncc-deep)] text-white py-2.5 text-sm font-medium hover:opacity-90 disabled:opacity-50"
              >
                {loading ? "Verificando…" : "Entrar"}
              </button>
            </form>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return <AdminDashboard password={password} onLogout={onLogout} />;
}

type Tab = "sponsors" | "teams" | "registered" | "stages" | "submissions";

function AdminDashboard({
  password,
  onLogout,
}: {
  password: string;
  onLogout: () => void;
}) {
  const [tab, setTab] = useState<Tab>("sponsors");
  const tabs: { key: Tab; label: string }[] = [
    { key: "sponsors", label: "Patrocinadores" },
    { key: "teams", label: "Equipos GMAT" },
    { key: "registered", label: "Equipos inscritos" },
    { key: "stages", label: "Etapas" },
    { key: "submissions", label: "Resultados" },
  ];
  return (
    <div className="min-h-screen bg-[var(--ncc-cream)] flex flex-col">
      <Navbar />
      <main className="flex-1">
        <section className="w-full" style={{ backgroundColor: "#125b50" }}>
          <div className="max-w-6xl mx-auto px-6 py-10 text-white flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-[0.22em] opacity-80">
                Panel
              </p>
              <h1 className="font-serif text-3xl md:text-4xl mt-1">
                Administrador
              </h1>
            </div>
            <div className="flex items-center gap-2">
              <a
                href="https://docs.google.com/spreadsheets/d/1aikPHY5JjuLln1ZjzQOWvSsu-gk4KWRJqu3nUmglcB4/edit"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-sm text-white/85 hover:text-white border border-white/30 hover:border-white/60 rounded-md px-3 py-1.5"
              >
                Google Sheets
              </a>
              <button
                onClick={onLogout}
                className="inline-flex items-center gap-2 text-sm text-white/85 hover:text-white border border-white/30 hover:border-white/60 rounded-md px-3 py-1.5"
              >
                <LogOut className="h-4 w-4" /> Salir
              </button>
            </div>
          </div>
        </section>

        <div className="max-w-6xl mx-auto px-6 pt-8">
          <div className="flex gap-1 border-b border-[var(--ncc-steel)]">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`px-4 py-2.5 text-sm font-medium -mb-px border-b-2 transition-colors ${
                  tab === t.key
                    ? "border-[var(--ncc-deep)] text-[var(--ncc-deep)]"
                    : "border-transparent text-[var(--muted-foreground)] hover:text-[var(--ncc-deep)]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-6 py-8">
          {tab === "sponsors" && <SponsorsAdmin password={password} />}
          {tab === "teams" && <TeamsAdmin password={password} />}
          {tab === "registered" && <RegisteredTeamsAdmin password={password} />}
          {tab === "stages" && <StagesAdmin password={password} />}
          {tab === "submissions" && <SubmissionsAdmin password={password} />}
        </div>
      </main>
      <Footer />
    </div>
  );
}

// ============== SPONSORS ==============
function SponsorsAdmin({ password }: { password: string }) {
  const list = useServerFn(adminListSponsors);
  const upsert = useServerFn(adminUpsertSponsor);
  const remove = useServerFn(adminDeleteSponsor);
  const upload = useServerFn(adminUploadSponsorLogo);

  const [sponsors, setSponsors] = useState<Sponsor[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = async () => {
    setLoading(true);
    try {
      const res = await list({ data: { password } });
      setSponsors(res.sponsors as Sponsor[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onUpdateName = async (s: Sponsor, name: string) => {
    setBusyId(s.id);
    try {
      await upsert({
        data: { password, id: s.id, tier: s.tier, name, logo_url: s.logo_url },
      });
      await reload();
    } finally {
      setBusyId(null);
    }
  };

  const onDelete = async (s: Sponsor) => {
    if (!confirm(`¿Eliminar patrocinador "${s.name}"?`)) return;
    setBusyId(s.id);
    try {
      await remove({ data: { password, id: s.id } });
      await reload();
    } finally {
      setBusyId(null);
    }
  };

  const onAdd = async (tier: Sponsor["tier"]) => {
    await upsert({ data: { password, tier, name: "Por anunciar", logo_url: null } });
    await reload();
  };

  const onUploadFile = async (s: Sponsor, file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      alert("Imagen máx 5MB");
      return;
    }
    setBusyId(s.id);
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = "";
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      const base64 = btoa(bin);
      await upload({
        data: {
          password,
          sponsorId: s.id,
          filename: file.name,
          contentType: file.type || "image/png",
          base64,
        },
      });
      await reload();
    } catch (e) {
      console.error(e);
      alert("Error al subir la imagen");
    } finally {
      setBusyId(null);
    }
  };

  const onClearLogo = async (s: Sponsor) => {
    setBusyId(s.id);
    try {
      await upsert({
        data: { password, id: s.id, tier: s.tier, name: s.name, logo_url: null },
      });
      await reload();
    } finally {
      setBusyId(null);
    }
  };

  const tiers: { key: Sponsor["tier"]; label: string }[] = [
    { key: "official", label: "Patrocinador Oficial" },
    { key: "strategic", label: "Patrocinadores Estratégicos" },
    { key: "support", label: "Patrocinadores de Apoyo" },
  ];

  return (
    <section className="bg-white rounded-xl border border-[var(--ncc-steel)] p-6 md:p-8 shadow-[0_2px_12px_rgba(18,91,80,0.05)]">
      <h2 className="font-serif text-2xl text-[var(--ncc-deep)]">
        Patrocinadores
      </h2>
      <p className="text-sm text-[var(--muted-foreground)] mt-1">
        Edita el nombre, sube el logo o agrega/elimina espacios.
      </p>

      {loading ? (
        <p className="mt-6 text-sm text-[var(--muted-foreground)]">Cargando…</p>
      ) : (
        <div className="mt-6 space-y-8">
          {tiers.map((t) => {
            const items = sponsors.filter((s) => s.tier === t.key);
            return (
              <div key={t.key}>
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs uppercase tracking-[0.18em] text-[var(--ncc-medium)] font-medium">
                    {t.label}
                  </p>
                  <button
                    onClick={() => onAdd(t.key)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ncc-deep)] hover:underline"
                  >
                    <Plus className="h-3.5 w-3.5" /> Agregar
                  </button>
                </div>
                {items.length === 0 ? (
                  <p className="text-sm text-[var(--muted-foreground)]">
                    Sin elementos.
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {items.map((s) => (
                      <SponsorCard
                        key={s.id}
                        sponsor={s}
                        busy={busyId === s.id}
                        onSaveName={(name) => onUpdateName(s, name)}
                        onUpload={(f) => onUploadFile(s, f)}
                        onDelete={() => onDelete(s)}
                        onClearLogo={() => onClearLogo(s)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

function SponsorCard({
  sponsor,
  busy,
  onSaveName,
  onUpload,
  onDelete,
  onClearLogo,
}: {
  sponsor: Sponsor;
  busy: boolean;
  onSaveName: (n: string) => void;
  onUpload: (f: File) => void;
  onDelete: () => void;
  onClearLogo: () => void;
}) {
  const [name, setName] = useState(sponsor.name);
  useEffect(() => setName(sponsor.name), [sponsor.name]);
  const dirty = name !== sponsor.name;

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) onUpload(f);
    e.target.value = "";
  };

  return (
    <div className="border border-[var(--ncc-steel)] rounded-lg p-4 flex flex-col gap-3">
      <div className="aspect-[16/10] bg-[var(--ncc-cream)] rounded-md flex items-center justify-center overflow-hidden border border-[var(--ncc-steel)]">
        {sponsor.logo_url ? (
          <img
            src={sponsor.logo_url}
            alt={sponsor.name}
            className="w-full h-full object-contain p-3"
          />
        ) : (
          <span className="text-xs text-[var(--muted-foreground)]">Sin logo</span>
        )}
      </div>
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="w-full rounded-md border border-[var(--ncc-steel)] px-3 py-2 text-sm focus:border-[var(--ncc-deep)] outline-none"
      />
      <div className="flex flex-wrap gap-2">
        <button
          disabled={!dirty || busy}
          onClick={() => onSaveName(name)}
          className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md bg-[var(--ncc-deep)] text-white disabled:opacity-40"
        >
          <Save className="h-3.5 w-3.5" /> Guardar
        </button>
        <label className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-[var(--ncc-steel)] cursor-pointer hover:bg-[var(--ncc-mint)]">
          <Upload className="h-3.5 w-3.5" /> Logo
          <input
            type="file"
            accept="image/*"
            onChange={onFile}
            className="hidden"
            disabled={busy}
          />
        </label>
        {sponsor.logo_url && (
          <button
            onClick={onClearLogo}
            disabled={busy}
            className="text-xs text-[var(--muted-foreground)] hover:text-[var(--ncc-deep)] underline"
          >
            Quitar logo
          </button>
        )}
        <button
          onClick={onDelete}
          disabled={busy}
          className="ml-auto inline-flex items-center gap-1 text-xs text-[#b3471a] hover:underline"
        >
          <Trash2 className="h-3.5 w-3.5" /> Eliminar
        </button>
      </div>
    </div>
  );
}

// ============== TEAMS ==============
function TeamsAdmin({ password }: { password: string }) {
  const list = useServerFn(adminListTeams);
  const update = useServerFn(adminUpdateTeam);
  const replace = useServerFn(adminReplaceTeams);
  const add = useServerFn(adminAddTeam);
  const del = useServerFn(adminDeleteTeam);

  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [bulk, setBulk] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      const res = await list({ data: { password } });
      setTeams(res.teams as Team[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onSaveOne = async (t: Team, name: string) => {
    if (name === t.name || !name.trim()) return;
    setSavingId(t.id);
    try {
      await update({ data: { password, id: t.id, name: name.trim() } });
      await reload();
    } finally {
      setSavingId(null);
    }
  };

  const onBulkSubmit = async () => {
    const names = bulk
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (names.length === 0) {
      alert("La lista está vacía");
      return;
    }
    if (
      !confirm(
        `Esto reemplazará TODA la lista actual (${teams.length} equipos) por ${names.length} equipos nuevos. ¿Continuar?`,
      )
    )
      return;
    setBulkBusy(true);
    try {
      await replace({ data: { password, names } });
      setBulk("");
      setShowBulk(false);
      await reload();
    } catch (e) {
      console.error(e);
      alert("Error al reemplazar la lista");
    } finally {
      setBulkBusy(false);
    }
  };

  const onAdd = async () => {
    const name = newName.trim();
    if (!name) return;
    setAdding(true);
    try {
      await add({ data: { password, name } });
      setNewName("");
      await reload();
    } catch (e) {
      console.error(e);
      alert("Error al agregar equipo");
    } finally {
      setAdding(false);
    }
  };

  const onDeleteOne = async (t: Team) => {
    if (!confirm(`¿Eliminar equipo "${t.name}"?`)) return;
    setSavingId(t.id);
    try {
      await del({ data: { password, id: t.id } });
      await reload();
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section className="bg-white rounded-xl border border-[var(--ncc-steel)] p-6 md:p-8 shadow-[0_2px_12px_rgba(18,91,80,0.05)]">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="font-serif text-2xl text-[var(--ncc-deep)]">
            Equipos GMAT
          </h2>
          <p className="text-sm text-[var(--muted-foreground)] mt-1">
            Edita un nombre individual o reemplaza la lista completa.
          </p>
        </div>
        <button
          onClick={() => {
            setShowBulk((v) => !v);
            if (!showBulk) setBulk(teams.map((t) => t.name).join("\n"));
          }}
          className="text-xs px-3 py-1.5 rounded-md border border-[var(--ncc-steel)] hover:bg-[var(--ncc-mint)]"
        >
          {showBulk ? "Cerrar lista masiva" : "Pegar lista masiva"}
        </button>
      </div>

      {showBulk && (
        <div className="mt-4 space-y-2">
          <textarea
            value={bulk}
            onChange={(e) => setBulk(e.target.value)}
            rows={10}
            placeholder="Un nombre de equipo por línea…"
            className="w-full rounded-md border border-[var(--ncc-steel)] px-3 py-2 text-sm font-mono focus:border-[var(--ncc-deep)] outline-none"
          />
          <div className="flex justify-end">
            <button
              onClick={onBulkSubmit}
              disabled={bulkBusy}
              className="inline-flex items-center gap-1.5 text-sm px-4 py-2 rounded-md bg-[var(--ncc-deep)] text-white disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              {bulkBusy ? "Guardando…" : "Reemplazar lista"}
            </button>
          </div>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2 items-center border-t border-[var(--ncc-steel)] pt-4">
        <input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void onAdd();
            }
          }}
          placeholder="Nombre del nuevo equipo"
          className="flex-1 min-w-[200px] rounded-md border border-[var(--ncc-steel)] px-3 py-2 text-sm outline-none focus:border-[var(--ncc-deep)]"
        />
        <button
          onClick={onAdd}
          disabled={adding || !newName.trim()}
          className="inline-flex items-center gap-1.5 text-sm px-4 py-2 rounded-md bg-[var(--ncc-deep)] text-white disabled:opacity-50"
        >
          <Plus className="h-4 w-4" /> {adding ? "Agregando…" : "Agregar equipo"}
        </button>
      </div>

      {loading ? (
        <p className="mt-6 text-sm text-[var(--muted-foreground)]">Cargando…</p>
      ) : (
        <div className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {teams.map((t) => (
            <TeamRow
              key={t.id}
              team={t}
              busy={savingId === t.id}
              onSave={(n) => onSaveOne(t, n)}
              onDelete={() => onDeleteOne(t)}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function TeamRow({
  team,
  busy,
  onSave,
  onDelete,
}: {
  team: Team;
  busy: boolean;
  onSave: (n: string) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(team.name);
  useEffect(() => setName(team.name), [team.name]);
  const dirty = name !== team.name;
  return (
    <div className="flex items-center gap-2 border border-[var(--ncc-steel)] rounded-md px-2 py-1.5">
      <span className="text-xs text-[var(--muted-foreground)] w-8 text-right tabular-nums">
        {String(team.position).padStart(3, "0")}
      </span>
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => dirty && onSave(name)}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        }}
        className={`flex-1 rounded px-2 py-1 text-sm outline-none border ${dirty ? "border-[var(--ncc-deep)]" : "border-transparent"} focus:border-[var(--ncc-deep)]`}
        disabled={busy}
      />
      <button
        onClick={onDelete}
        disabled={busy}
        title="Eliminar equipo"
        className="text-[#b3471a] hover:bg-[var(--ncc-cream)] rounded p-1 disabled:opacity-40"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

// ============== SUBMISSIONS ==============
type Submission = {
  id: string;
  team: string;
  score: number;
  total: number;
  started_at: string | null;
  submitted_at: string;
  answers: unknown;
};

function normalizeAnswers(a: unknown): number[] {
  if (Array.isArray(a)) return a as number[];
  const inner = (a as { answers?: unknown } | null)?.answers;
  if (Array.isArray(inner)) return inner as number[];
  return [];
}

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("es-CO", {
      timeZone: "America/Bogota",
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

function SubmissionsAdmin({ password }: { password: string }) {
  const list = useServerFn(adminListSubmissions);
  const [subs, setSubs] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState<string | null>(null);

  const reload = async () => {
    setLoading(true);
    try {
      const res = await list({ data: { password } });
      setSubs(res.submissions as Submission[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="bg-white rounded-xl border border-[var(--ncc-steel)] p-6 md:p-8 shadow-[0_2px_12px_rgba(18,91,80,0.05)]">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="font-serif text-2xl text-[var(--ncc-deep)]">
            Resultados del GMAT
          </h2>
          <p className="text-sm text-[var(--muted-foreground)] mt-1">
            {subs.length} envío{subs.length === 1 ? "" : "s"} · ordenados por puntaje.
          </p>
        </div>
        <button
          onClick={() => void reload()}
          className="text-xs px-3 py-1.5 rounded-md border border-[var(--ncc-steel)] hover:bg-[var(--ncc-mint)]"
        >
          Refrescar
        </button>
      </div>

      {loading ? (
        <p className="mt-6 text-sm text-[var(--muted-foreground)]">Cargando…</p>
      ) : subs.length === 0 ? (
        <p className="mt-6 text-sm text-[var(--muted-foreground)]">
          Aún no hay envíos.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-[0.12em] text-[var(--ncc-medium)] border-b border-[var(--ncc-steel)]">
                <th className="py-2 pr-3">#</th>
                <th className="py-2 pr-3">Equipo</th>
                <th className="py-2 pr-3">Puntaje</th>
                <th className="py-2 pr-3">Tiempo (min)</th>
                <th className="py-2 pr-3">Inicio</th>
                <th className="py-2 pr-3">Envío</th>
                <th className="py-2 pr-3"></th>
              </tr>
            </thead>
            <tbody>
              {subs.map((s, i) => {
                const ans = normalizeAnswers(s.answers);
                const dur = durationMinutes(s.started_at, s.submitted_at) || "—";
                const isOpen = open === s.id;
                return (
                  <Fragment key={s.id}>
                    <tr className="border-b border-[var(--ncc-steel)] hover:bg-[var(--ncc-cream)]/40">
                      <td className="py-2 pr-3 tabular-nums text-[var(--muted-foreground)]">
                        {i + 1}
                      </td>
                      <td className="py-2 pr-3 font-medium text-[var(--ncc-deep)]">
                        {s.team}
                      </td>
                      <td className="py-2 pr-3 tabular-nums">
                        <span className="font-semibold text-[var(--ncc-deep)]">
                          {s.score}
                        </span>
                        <span className="text-[var(--muted-foreground)]">
                          /{s.total}
                        </span>
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{dur}</td>
                      <td className="py-2 pr-3 text-[var(--muted-foreground)]">
                        {fmtDate(s.started_at)}
                      </td>
                      <td className="py-2 pr-3 text-[var(--muted-foreground)]">
                        {fmtDate(s.submitted_at)}
                      </td>
                      <td className="py-2 pr-3 text-right">
                        <button
                          onClick={() => setOpen(isOpen ? null : s.id)}
                          className="text-xs text-[var(--ncc-deep)] hover:underline"
                        >
                          {isOpen ? "Ocultar" : "Ver respuestas"}
                        </button>
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="border-b border-[var(--ncc-steel)]">
                        <td colSpan={7} className="py-3 pr-3">
                          <p className="text-xs text-[var(--muted-foreground)] font-mono break-all">
                            {ans.length > 0
                              ? answersToLetters(ans)
                              : "Sin datos."}
                          </p>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ============== STAGES ==============
type StageRow = {
  id: string;
  stage: "alpha" | "beta" | "delta" | "omega";
  intro: string;
  sponsor_enabled: boolean;
  sponsor_name: string;
  sponsor_logo_url: string | null;
  sponsor_link: string | null;
  case_pdf_url: string | null;
  case_pdf_name: string | null;
  case_data_enabled: boolean;
  case_data_url: string | null;
  case_data_name: string | null;
  nda_enabled: boolean;
  nda_url: string | null;
  nda_name: string | null;
};

const STAGE_LABELS: Record<StageRow["stage"], string> = {
  alpha: "ALPHA",
  beta: "BETA",
  delta: "DELTA",
  omega: "OMEGA",
};

function StagesAdmin({ password }: { password: string }) {
  const list = useServerFn(adminListStageContent);
  const update = useServerFn(adminUpdateStageContent);
  const upload = useServerFn(adminUploadStageFile);
  const clear = useServerFn(adminClearStageFile);

  const [stages, setStages] = useState<StageRow[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = async () => {
    setLoading(true);
    try {
      const res = await list({ data: { password } });
      setStages(res.stages as StageRow[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return <p className="text-sm text-[var(--muted-foreground)]">Cargando…</p>;
  }

  return (
    <div className="space-y-6">
      {stages.map((s) => (
        <StageCard
          key={s.id}
          row={s}
          onSave={async (
            intro,
            sponsor_enabled,
            case_data_enabled,
            sponsor_name,
            sponsor_link,
            nda_enabled,
            nda_signing_url,
          ) => {
            await update({
              data: {
                password,
                stage: s.stage,
                intro,
                sponsor_enabled,
                case_data_enabled,
                nda_enabled,
                nda_signing_url,
                sponsor_name,
                sponsor_link: sponsor_link || null,
              },
            });
            await reload();
          }}
          onUpload={async (kind, file) => {
            // Case briefs are flattened to images before leaving the browser so the
            // stored copy has no text layer at all.
            const bytes =
              kind === "case_pdf"
                ? await (await import("@/lib/ncc/pdf-rasterize")).rasterizePdf(file)
                : new Uint8Array(await file.arrayBuffer());
            let bin = "";
            for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
            const base64 = btoa(bin);
            await upload({
              data: {
                password,
                stage: s.stage,
                kind,
                filename: file.name,
                contentType:
                  kind === "case_pdf"
                    ? "application/pdf"
                    : file.type || "application/octet-stream",
                base64,
              },
            });
            await reload();
          }}
          onClear={async (kind) => {
            await clear({ data: { password, stage: s.stage, kind } });
            await reload();
          }}
        />
      ))}
    </div>
  );
}

type FileKind = "sponsor_logo" | "case_pdf" | "case_data" | "nda";

function StageCard({
  row,
  onSave,
  onUpload,
  onClear,
}: {
  row: StageRow;
  onSave: (intro: string, sponsorEnabled: boolean, caseDataEnabled: boolean, sponsorName: string, sponsorLink: string, ndaEnabled: boolean, ndaSigningUrl?: string | null) => Promise<void>;
  onUpload: (kind: FileKind, file: File) => Promise<void>;
  onClear: (kind: FileKind) => Promise<void>;
}) {
  const [intro, setIntro] = useState(row.intro);
  const [sponsorEnabled, setSponsorEnabled] = useState(row.sponsor_enabled);
  const [caseDataEnabled, setCaseDataEnabled] = useState(row.case_data_enabled);
  const [ndaEnabled, setNdaEnabled] = useState(row.nda_enabled);
  const [ndaSigningUrl, setNdaSigningUrl] = useState(row.nda_url?.startsWith("https://") ? row.nda_url : "");
  const [sponsorName, setSponsorName] = useState(row.sponsor_name);
  const [sponsorLink, setSponsorLink] = useState(row.sponsor_link ?? "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setIntro(row.intro);
    setSponsorEnabled(row.sponsor_enabled);
    setCaseDataEnabled(row.case_data_enabled);
    setNdaEnabled(row.nda_enabled);
    setNdaSigningUrl(row.nda_url?.startsWith("https://") ? row.nda_url : "");
    setSponsorName(row.sponsor_name);
    setSponsorLink(row.sponsor_link ?? "");
  }, [row.id, row.intro, row.sponsor_enabled, row.case_data_enabled, row.nda_enabled, row.nda_url, row.sponsor_name, row.sponsor_link]);

  const dirty =
    intro !== row.intro ||
    sponsorEnabled !== row.sponsor_enabled ||
    caseDataEnabled !== row.case_data_enabled ||
    ndaEnabled !== row.nda_enabled ||
    ndaSigningUrl !== (row.nda_url?.startsWith("https://") ? row.nda_url : "") ||
    sponsorName !== row.sponsor_name ||
    (sponsorLink || "") !== (row.sponsor_link ?? "");

  // El botón del NDA guarda de una vez, sin depender del "Guardar cambios".
  const saveNdaRequirement = (next: boolean) =>
    wrap(() =>
      onSave(
        intro,
        sponsorEnabled,
        caseDataEnabled,
        sponsorName,
        sponsorLink,
        next,
        ndaSigningUrl || undefined,
      ),
    );

  const wrap = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      console.error(e);
      alert((e as Error).message || "Error");
    } finally {
      setBusy(false);
    }
  };

  const fileInput = (kind: FileKind, accept: string, label: string) => (
    <label className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md border border-[var(--ncc-steel)] cursor-pointer hover:bg-[var(--ncc-mint)]">
      <Upload className="h-3.5 w-3.5" />
      {label}
      <input
        type="file"
        accept={accept}
        className="hidden"
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void wrap(() => onUpload(kind, f));
        }}
      />
    </label>
  );

  return (
    <section className="bg-white rounded-xl border border-[var(--ncc-steel)] p-6 md:p-8 shadow-[0_2px_12px_rgba(18,91,80,0.05)]">
      <div className="flex items-center justify-between mb-4">
        <h2 className="font-serif text-2xl text-[var(--ncc-deep)]">
          Etapa {STAGE_LABELS[row.stage]}
        </h2>
      </div>

      <label className="block text-xs uppercase tracking-[0.18em] text-[var(--ncc-medium)] font-medium mb-2">
        Introducción del caso
      </label>
      <textarea
        value={intro}
        onChange={(e) => setIntro(e.target.value)}
        rows={4}
        placeholder="Breve introducción al caso de esta etapa…"
        className="w-full rounded-md border border-[var(--ncc-steel)] px-3 py-2 text-sm focus:border-[var(--ncc-deep)] outline-none"
      />

      <div className="mt-6 grid md:grid-cols-2 gap-6">
        {/* Sponsor */}
        <div className="border border-[var(--ncc-steel)] rounded-lg p-4">
          <div className="flex items-center justify-between mb-3 gap-3">
            <p className="text-xs uppercase tracking-[0.18em] text-[var(--ncc-medium)] font-medium">
              Patrocinador del caso
            </p>
            <label className="inline-flex items-center gap-2 text-xs text-[var(--ncc-deep)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={sponsorEnabled}
                onChange={(e) => setSponsorEnabled(e.target.checked)}
                className="h-4 w-4 accent-[var(--ncc-deep)]"
              />
              {sponsorEnabled ? "Visible" : "Oculto"}
            </label>
          </div>
          {!sponsorEnabled && (
            <p className="text-xs text-[var(--muted-foreground)] mb-3 italic">
              Esta etapa se mostrará sin sección de patrocinador.
            </p>
          )}
          <div className="aspect-[16/9] bg-[var(--ncc-cream)] rounded-md flex items-center justify-center overflow-hidden border border-[var(--ncc-steel)] mb-3">
            {row.sponsor_logo_url ? (
              <img
                src={row.sponsor_logo_url}
                alt={row.sponsor_name || "Patrocinador"}
                className="w-full h-full object-contain p-3"
              />
            ) : (
              <span className="text-xs text-[var(--muted-foreground)]">Sin logo</span>
            )}
          </div>
          <input
            type="text"
            value={sponsorName}
            onChange={(e) => setSponsorName(e.target.value)}
            placeholder="Nombre del patrocinador"
            className="w-full rounded-md border border-[var(--ncc-steel)] px-3 py-2 text-sm mb-2 focus:border-[var(--ncc-deep)] outline-none"
          />
          <input
            type="url"
            value={sponsorLink}
            onChange={(e) => setSponsorLink(e.target.value)}
            placeholder="https://… (enlace del patrocinador)"
            className="w-full rounded-md border border-[var(--ncc-steel)] px-3 py-2 text-sm mb-3 focus:border-[var(--ncc-deep)] outline-none"
          />
          <div className="flex flex-wrap gap-2">
            {fileInput("sponsor_logo", "image/*", "Subir logo")}
            {row.sponsor_logo_url && (
              <button
                onClick={() => void wrap(() => onClear("sponsor_logo"))}
                disabled={busy}
                className="text-xs text-[var(--muted-foreground)] hover:text-[var(--ncc-deep)] underline"
              >
                Quitar logo
              </button>
            )}
          </div>
        </div>

        {/* Case files */}
        <div className="border border-[var(--ncc-steel)] rounded-lg p-4">
          <div className="flex items-center justify-between gap-3 mb-3">
            <p className="text-xs uppercase tracking-[0.18em] text-[var(--ncc-medium)] font-medium">
              Archivos del caso
            </p>
            <label className="inline-flex items-center gap-2 text-xs text-[var(--ncc-deep)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={caseDataEnabled}
                onChange={(e) => setCaseDataEnabled(e.target.checked)}
                className="h-4 w-4 accent-[var(--ncc-deep)]"
              />
              {caseDataEnabled ? "Base visible" : "Base oculta"}
            </label>
          </div>
          <div className="space-y-3">
            <FileSlot
              label="Brief / PDF del caso"
              url={row.case_pdf_url}
              name={row.case_pdf_name}
              uploadBtn={fileInput("case_pdf", "application/pdf", "Subir PDF")}
              onClear={
                row.case_pdf_url
                  ? () => void wrap(() => onClear("case_pdf"))
                  : undefined
              }
              busy={busy}
            />
            <FileSlot
              label="Base de datos del caso"
              url={row.case_data_url}
              name={row.case_data_name}
              uploadBtn={fileInput(
                "case_data",
                ".csv,.xlsx,.xls,.zip,.json,application/octet-stream",
                "Subir dataset",
              )}
              onClear={
                row.case_data_url
                  ? () => void wrap(() => onClear("case_data"))
                  : undefined
              }
              busy={busy}
            />
          </div>
        </div>

        {/* NDA firmado */}
        {row.stage !== "omega" && (
        <div className="border border-[var(--ncc-steel)] rounded-lg p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <p className="text-xs uppercase tracking-[0.18em] text-[var(--ncc-medium)] font-medium">
                NDA de confidencialidad
              </p>
              <span
                className={
                  "rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide " +
                  (ndaEnabled
                    ? "bg-[var(--ncc-mint)] text-[var(--ncc-deep)]"
                    : "bg-[var(--ncc-cream)] text-[var(--ncc-medium)]")
                }
              >
                {ndaEnabled ? "Obligatorio" : "No exigido"}
              </span>
            </div>
            <Button
              type="button"
              variant={ndaEnabled ? "outline" : "default"}
              disabled={busy}
              onClick={() => void saveNdaRequirement(!ndaEnabled)}
              className="h-auto min-h-11 whitespace-normal px-4 py-2.5 text-sm font-semibold"
            >
              {ndaEnabled ? (
                <>
                  <ShieldOff className="h-4 w-4" />
                  Quitar exigencia del NDA
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Volver a exigir NDA
                </>
              )}
            </Button>
          </div>
          {row.stage === "delta" || ndaSigningUrl ? (
            <div>
              <label htmlFor={`nda-link-${row.stage}`} className="block text-sm font-medium text-[var(--ncc-deep)]">Enlace para diligenciar y firmar NDA</label>
              <input id={`nda-link-${row.stage}`} type="url" value={ndaSigningUrl} onChange={(event) => setNdaSigningUrl(event.target.value)} maxLength={2000} className="mt-2 w-full rounded-md border border-[var(--ncc-steel)] bg-background px-3 py-2.5 text-sm" />
              {ndaSigningUrl.startsWith("https://") && <Button asChild variant="link" size="sm"><a href={ndaSigningUrl} target="_blank" rel="noopener noreferrer">Abrir enlace de firma</a></Button>}
            </div>
          ) : <FileSlot
            label="Documento NDA para firmar"
            url={row.nda_url}
            name={row.nda_name}
            uploadBtn={fileInput("nda", "application/pdf", "Subir NDA")}
            onClear={
              row.nda_url
                ? () => void wrap(() => onClear("nda"))
                : undefined
            }
            busy={busy}
          />}
          <p className="mt-2 text-xs text-[var(--muted-foreground)]">
            {ndaEnabled
              ? "Mientras esté obligatorio, la entrega queda bloqueada hasta que cada integrante adjunte su comprobante individual en PDF, y los comprobantes quedan en la hoja Entregas para revisión."
              : "Con la exigencia quitada, los equipos pueden entregar el caso sin adjuntar comprobantes del NDA. El enlace de firma queda guardado para volver a exigirlos cuando quieras."}
          </p>
        </div>
        )}
      </div>

      <div className="mt-6 flex justify-end">
        <button
          disabled={!dirty || busy}
          onClick={() =>
            void wrap(() =>
              onSave(intro, sponsorEnabled, caseDataEnabled, sponsorName, sponsorLink, ndaEnabled, ndaSigningUrl ? ndaSigningUrl : row.nda_url?.startsWith("https://") ? null : undefined),
            )
          }
          className="inline-flex items-center gap-2 text-sm px-4 py-2 rounded-md bg-[var(--ncc-deep)] text-white disabled:opacity-40"
        >
          <Save className="h-4 w-4" /> Guardar cambios
        </button>
      </div>
    </section>
  );
}

function FileSlot({
  label,
  url,
  name,
  uploadBtn,
  onClear,
  busy,
}: {
  label: string;
  url: string | null;
  name: string | null;
  uploadBtn: React.ReactNode;
  onClear?: () => void;
  busy: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border border-[var(--ncc-steel)] rounded-md p-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-[var(--ncc-deep)]">{label}</p>
        {url ? (
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-[var(--ncc-medium)] underline truncate block"
          >
            {name ?? "Archivo"}
          </a>
        ) : (
          <p className="text-xs text-[var(--muted-foreground)]">Sin archivo</p>
        )}
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {uploadBtn}
        {url && onClear && (
          <button
            onClick={onClear}
            disabled={busy}
            className="text-xs text-[var(--muted-foreground)] hover:text-[var(--ncc-deep)] underline"
          >
            Quitar
          </button>
        )}
      </div>
    </div>
  );
}

// ============== EQUIPOS INSCRITOS (página /equipos) ==============
type RegMember = { name: string; email: string; phone: string };
type RegTeam = { id: string; position: number; name: string; members: RegMember[] };

function RegisteredTeamsAdmin({ password }: { password: string }) {
  const list = useServerFn(adminListRegisteredTeams);
  const upsert = useServerFn(adminUpsertRegisteredTeam);
  const remove = useServerFn(adminDeleteRegisteredTeam);
  const seed = useServerFn(adminSeedRegisteredTeams);

  const [teams, setTeams] = useState<RegTeam[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [editing, setEditing] = useState<RegTeam | null>(null);
  const [q, setQ] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      await seed({ data: { password } });
      const r = (await list({ data: { password } })) as { teams: RegTeam[] };
      setTeams(
        (r.teams ?? []).map((t) => ({
          ...t,
          members: Array.isArray(t.members) ? t.members : [],
        })),
      );
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error al cargar");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async (team: RegTeam) => {
    setMsg("");
    try {
      await upsert({
        data: {
          password,
          ...(team.id ? { id: team.id } : {}),
          name: team.name.trim(),
          members: team.members
            .filter((m) => m.name.trim())
            .map((m) => ({
              name: m.name.trim(),
              email: m.email.trim(),
              phone: m.phone.trim(),
            })),
        },
      });
      setEditing(null);
      await load();
      setMsg("Guardado.");
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error al guardar");
    }
  };

  const del = async (id: string, name: string) => {
    if (!confirm(`¿Eliminar el equipo "${name}"?`)) return;
    try {
      await remove({ data: { password, id } });
      await load();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Error al eliminar");
    }
  };

  const filtered = teams.filter((t) => {
    const s = q.trim().toLowerCase();
    if (!s) return true;
    return (
      t.name.toLowerCase().includes(s) ||
      t.members.some((m) => (m.name + m.email).toLowerCase().includes(s))
    );
  });

  if (loading) return <p className="text-sm text-[var(--muted-foreground)]">Cargando…</p>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-[var(--ncc-deep)]">Equipos inscritos</h2>
          <p className="text-xs text-[var(--muted-foreground)] mt-1">
            {teams.length} equipos ·{" "}
            {teams.reduce((a, t) => a + t.members.length, 0)} participantes
          </p>
        </div>
        <button
          onClick={() =>
            setEditing({ id: "", position: 0, name: "", members: [{ name: "", email: "", phone: "" }] })
          }
          className="inline-flex items-center gap-2 rounded-md bg-[var(--ncc-deep)] text-white px-3 py-2 text-sm"
        >
          <Plus className="h-4 w-4" /> Añadir equipo
        </button>
      </div>

      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Buscar equipo o participante…"
        className="w-full max-w-md rounded-md border px-3 py-2 text-sm"
        style={{ borderColor: "#9ebcac" }}
      />

      {msg && <p className="text-sm text-[var(--ncc-deep)]">{msg}</p>}

      {editing && (
        <RegTeamForm
          team={editing}
          onCancel={() => setEditing(null)}
          onSave={save}
        />
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((t) => (
          <div
            key={t.id}
            className="bg-white rounded-xl border border-[var(--ncc-steel)] p-4"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-medium text-[var(--ncc-deep)]">{t.name}</h3>
              <div className="flex gap-1 shrink-0">
                <button
                  onClick={() => setEditing(t)}
                  className="rounded-md border px-2 py-1 text-xs"
                  style={{ borderColor: "#9ebcac" }}
                >
                  Editar
                </button>
                <button
                  onClick={() => del(t.id, t.name)}
                  className="rounded-md border px-2 py-1 text-xs"
                  style={{ borderColor: "#e3b5a3", color: "#b3471a" }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <ul className="mt-2 space-y-0.5 text-xs text-[var(--muted-foreground)]">
              {t.members.map((m, i) => (
                <li key={i}>
                  {m.name} · {m.email} · {m.phone}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

function RegTeamForm({
  team,
  onCancel,
  onSave,
}: {
  team: RegTeam;
  onCancel: () => void;
  onSave: (t: RegTeam) => void | Promise<void>;
}) {
  const [name, setName] = useState(team.name);
  const [members, setMembers] = useState<RegMember[]>(
    team.members.length ? team.members : [{ name: "", email: "", phone: "" }],
  );

  const setM = (i: number, key: keyof RegMember, value: string) =>
    setMembers((ms) => ms.map((m, j) => (j === i ? { ...m, [key]: value } : m)));

  return (
    <div className="bg-white rounded-xl border border-[var(--ncc-steel)] p-5 space-y-3">
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="Nombre del equipo"
        className="w-full rounded-md border px-3 py-2 text-sm"
        style={{ borderColor: "#9ebcac" }}
      />
      {members.map((m, i) => (
        <div key={i} className="flex flex-wrap gap-2 items-center">
          <input
            value={m.name}
            onChange={(e) => setM(i, "name", e.target.value)}
            placeholder="Nombre"
            className="flex-1 min-w-[160px] rounded-md border px-3 py-2 text-sm"
            style={{ borderColor: "#9ebcac" }}
          />
          <input
            value={m.email}
            onChange={(e) => setM(i, "email", e.target.value)}
            placeholder="Correo"
            className="flex-1 min-w-[160px] rounded-md border px-3 py-2 text-sm"
            style={{ borderColor: "#9ebcac" }}
          />
          <input
            value={m.phone}
            onChange={(e) => setM(i, "phone", e.target.value)}
            placeholder="Teléfono"
            className="w-36 rounded-md border px-3 py-2 text-sm"
            style={{ borderColor: "#9ebcac" }}
          />
          <button
            onClick={() => setMembers((ms) => ms.filter((_, j) => j !== i))}
            className="rounded-md border px-2 py-2 text-xs"
            style={{ borderColor: "#e3b5a3", color: "#b3471a" }}
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <button
        onClick={() => setMembers((ms) => [...ms, { name: "", email: "", phone: "" }])}
        className="inline-flex items-center gap-1.5 text-xs text-[var(--ncc-deep)]"
      >
        <Plus className="h-3.5 w-3.5" /> Añadir integrante
      </button>
      <div className="flex gap-2 pt-2">
        <button
          onClick={() => onSave({ ...team, name, members })}
          disabled={!name.trim()}
          className="inline-flex items-center gap-2 rounded-md bg-[var(--ncc-deep)] text-white px-3 py-2 text-sm disabled:opacity-50"
        >
          <Save className="h-4 w-4" /> Guardar
        </button>
        <button
          onClick={onCancel}
          className="rounded-md border px-3 py-2 text-sm"
          style={{ borderColor: "#9ebcac" }}
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}
