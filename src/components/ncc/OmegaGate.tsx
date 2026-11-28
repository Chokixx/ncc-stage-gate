import { useState, type CSSProperties, type FormEvent } from "react";
import { ArrowRight, FileUp, Lock, Sparkles, Trophy } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { verifyStagePassword } from "@/lib/ncc/stage-content.functions";

const FIREWORKS = [
  { left: "7%", top: "20%", delay: "0s", color: "var(--omega-gold)" },
  { left: "85%", top: "16%", delay: "1.1s", color: "var(--ncc-light)" },
  { left: "76%", top: "72%", delay: "2.2s", color: "var(--omega-gold)" },
  { left: "18%", top: "78%", delay: "2.8s", color: "var(--ncc-mist)" },
];

export function OmegaFireworks() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {FIREWORKS.map((firework, index) => (
        <div
          key={index}
          className="omega-firework"
          style={{ left: firework.left, top: firework.top, animationDelay: firework.delay, "--omega-spark": firework.color } as CSSProperties}
        >
          {Array.from({ length: 12 }, (_, spark) => (
            <span key={spark} style={{ "--omega-angle": `${spark * 30}deg` } as CSSProperties} />
          ))}
        </div>
      ))}
      <div className="absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-[var(--ncc-medium)] opacity-20 blur-3xl" />
      <div className="absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-[var(--omega-gold)] opacity-10 blur-3xl" />
    </div>
  );
}

export function OmegaGate() {
  const navigate = useNavigate();
  const verify = useServerFn(verifyStagePassword);
  const [value, setValue] = useState("");
  const [error, setError] = useState(false);
  const [animating, setAnimating] = useState(false);
  const [checking, setChecking] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!value) {
      setError(true);
      return;
    }
    setChecking(true);
    setError(false);
    try {
      const result = await verify({ data: { stage: "omega", password: value } });
      if (!result.ok) {
        setError(true);
        return;
      }
      localStorage.setItem("ncc_omega_unlocked", "true");
      localStorage.setItem("ncc_omega_password", value);
      setAnimating(true);
      setTimeout(() => {
        void navigate({ to: "/etapa/$stage", params: { stage: "omega" } });
      }, 350);
    } catch {
      setError(true);
    } finally {
      setChecking(false);
    }
  };

  return (
    <section id="omega" className="relative isolate w-full overflow-hidden bg-[var(--omega-night)]">
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {FIREWORKS.map((firework, index) => (
          <div
            key={index}
            className="omega-firework"
            style={{
              left: firework.left,
              top: firework.top,
              animationDelay: firework.delay,
              "--omega-spark": firework.color,
            } as CSSProperties}
          >
            {Array.from({ length: 12 }, (_, spark) => (
              <span
                key={spark}
                style={{ "--omega-angle": `${spark * 30}deg` } as CSSProperties}
              />
            ))}
          </div>
        ))}
        <div className="absolute -left-24 top-1/3 h-72 w-72 rounded-full bg-[var(--ncc-medium)] opacity-20 blur-3xl" />
        <div className="absolute -right-20 bottom-0 h-80 w-80 rounded-full bg-[var(--omega-gold)] opacity-10 blur-3xl" />
      </div>

      <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-6 py-16 md:py-24 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
        <div className="text-center lg:text-left">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--omega-gold)] px-4 py-2 text-xs font-semibold uppercase tracking-[0.2em] text-[var(--omega-gold)]">
            <Sparkles className="h-4 w-4" />
            Gran final · NCC 2026
          </div>
          <h1 className="mt-6 font-serif text-6xl leading-none text-primary-foreground md:text-8xl">
            OMEGA
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-primary-foreground/85 lg:mx-0 md:text-xl">
            El último desafío está aquí. Presenta el caso que llevará a tu equipo a lo más alto del National Case Competition.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3 text-sm text-primary-foreground/85 lg:justify-start">
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--omega-panel)] px-4 py-2">
              <Trophy className="h-4 w-4 text-[var(--omega-gold)]" />
              Entrega de la final
            </span>
            <span className="inline-flex items-center gap-2 rounded-full bg-[var(--omega-panel)] px-4 py-2">
              <FileUp className="h-4 w-4 text-[var(--omega-gold)]" />
              PDF o PowerPoint · hasta 2 GB
            </span>
          </div>
        </div>

        <div
          className={`mx-auto w-full max-w-md rounded-2xl border border-[var(--omega-gold)] bg-card p-7 shadow-[0_24px_80px_rgba(0,0,0,0.24)] transition-all duration-300 md:p-8 ${animating ? "-translate-y-4 opacity-0" : "translate-y-0 opacity-100"}`}
        >
          <div className="flex justify-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--omega-gold-soft)]">
              <Lock className="h-6 w-6 text-[var(--omega-night)]" />
            </div>
          </div>
          <h2 className="mt-4 text-center font-serif text-3xl text-[var(--ncc-deep)]">
            Acceso a la gran final
          </h2>
          <p className="mt-2 text-center text-sm text-muted-foreground">
            Ingresa la clave privada de Omega para entregar la presentación de tu equipo.
          </p>
          <form onSubmit={onSubmit} className="mt-6 space-y-3">
            <label htmlFor="omega-password" className="sr-only">
              Clave de acceso a Omega
            </label>
            <input
              id="omega-password"
              type="password"
              value={value}
              onChange={(event) => {
                setValue(event.target.value);
                setError(false);
              }}
              placeholder="Clave de acceso"
              autoComplete="current-password"
              maxLength={200}
              className="w-full rounded-md border border-input bg-background px-4 py-3 text-sm outline-none transition-colors focus:border-[var(--ncc-deep)]"
            />
            {error && (
              <p className="text-sm text-destructive" role="alert">
                Clave incorrecta. Intenta de nuevo.
              </p>
            )}
            <button
              type="submit"
              disabled={checking}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[var(--omega-gold)] px-4 py-3 text-sm font-semibold text-[var(--omega-night)] transition-transform hover:-translate-y-0.5 disabled:opacity-60"
            >
              {checking ? "Verificando…" : "Entrar a Omega"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
