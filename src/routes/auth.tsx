import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck, Users, Waves } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/app/logo";
import { useAuth } from "@/contexts/auth-context";
import { pageHead } from "@/lib/head";
import { roleLabels } from "@/lib/format";
import type { Role } from "@/types";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => pageHead("Ingresar", "Acceso seguro al sistema de gestión de jornadas de Sudestada Escuela de Surf."),
});

function AuthPage() {
  const { isDemo, switchDemoRole, signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No pudimos ingresar. Revisá el email y la contraseña, y volvé a intentar.");
    } finally {
      setSubmitting(false);
    }
  }

  function enterDemo(role: Role) {
    switchDemoRole(role);
    void navigate({ to: "/inicio" });
  }

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-[1.05fr_0.95fr]">
      <section className="relative hidden overflow-hidden bg-sidebar p-12 text-sidebar-foreground lg:flex lg:flex-col lg:justify-between">
        <Logo inverse />
        <div className="relative z-10 max-w-xl">
          <div className="mb-6 flex size-14 items-center justify-center rounded-2xl bg-sidebar-accent text-sidebar-primary"><Waves className="size-8" /></div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-sidebar-primary">El mar pone las condiciones</p>
          <h1 className="mt-4 font-display text-7xl font-semibold uppercase leading-[0.9] tracking-tight">Nosotros ordenamos<br />todo lo demás.</h1>
          <p className="mt-6 max-w-md text-base leading-relaxed text-sidebar-foreground/65">Propuestas, equipo, profes, guardavidas y números. Una sola mirada para que cada grupo disfrute su jornada.</p>
          <div className="mt-10 flex gap-6 text-xs text-sidebar-foreground/60">
            <span className="flex items-center gap-2"><ShieldCheck className="size-4 text-sidebar-primary" /> Acceso por rol</span>
            <span className="flex items-center gap-2"><Users className="size-4 text-sidebar-primary" /> Recursos finitos</span>
          </div>
        </div>
        <p className="text-[10px] uppercase tracking-[0.2em] text-sidebar-foreground/35">Escuela familiar · Costa atlántica argentina</p>
        <div className="absolute -bottom-28 -right-28 size-96 rounded-full border-[60px] border-sidebar-accent/40" />
        <div className="absolute -bottom-16 -right-16 size-72 rounded-full border-[45px] border-sidebar-accent/30" />
      </section>
      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md animate-rise-in">
          <div className="mb-10 lg:hidden"><Logo /></div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Sistema de gestión</p>
          <h2 className="mt-2 font-display text-5xl font-semibold uppercase leading-none">{isDemo ? "Entrá a la demo" : "Qué bueno verte"}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{isDemo ? "Elegí un rol para recorrer el sistema con datos de prueba. Podés cambiarlo después desde tu perfil." : "Ingresá con la cuenta que te dio coordinación."}</p>
          {isDemo ? (
            <div className="mt-8 space-y-3">
              {(["coordinacion", "responsable", "profe", "equipo"] as Role[]).map((role, index) => (
                <button key={role} onClick={() => enterDemo(role)} className="group flex w-full items-center gap-4 rounded-2xl border bg-card p-4 text-left shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/40">
                  <div className="flex size-10 items-center justify-center rounded-xl bg-secondary text-secondary-foreground">
                    {index === 0 ? <ShieldCheck className="size-5" /> : index === 1 ? <Users className="size-5" /> : index === 2 ? <Waves className="size-5" /> : <LockKeyhole className="size-5" />}
                  </div>
                  <div className="flex-1"><p className="text-sm font-semibold">{roleLabels[role]}</p><p className="mt-0.5 text-xs text-muted-foreground">{index === 0 ? "Control completo de la operación" : index === 1 ? "Propuestas, orden e integrantes" : index === 2 ? "Jornadas y liquidaciones" : "Inventario, reservas y daños"}</p></div>
                  <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" />
                </button>
              ))}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              <div className="space-y-2"><Label htmlFor="email">Email</Label><div className="relative"><Mail className="absolute left-3 top-3.5 size-4 text-muted-foreground" /><Input id="email" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 rounded-xl pl-10" placeholder="nombre@escuela.com" /></div></div>
              <div className="space-y-2"><Label htmlFor="password">Contraseña</Label><div className="relative"><LockKeyhole className="absolute left-3 top-3.5 size-4 text-muted-foreground" /><Input id="password" type={showPassword ? "text" : "password"} required value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 rounded-xl px-10" placeholder="Tu contraseña" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label="Mostrar contraseña" className="absolute right-3 top-3.5 text-muted-foreground">{showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button></div></div>
              <Button type="submit" disabled={submitting} className="h-12 w-full rounded-xl">{submitting ? "Ingresando…" : "Ingresar"}<ArrowRight className="ml-2 size-4" /></Button>
            </form>
          )}
          <p className="mt-8 text-center text-[11px] leading-relaxed text-muted-foreground">Sudestada Escuela de Surf<br />Gestión interna · Acceso seguro</p>
        </div>
      </section>
    </main>
  );
}
