import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, CalendarCheck, Check, ChevronDown, ClipboardList, LifeBuoy, ShieldCheck, Users, Waves } from "lucide-react";
import { Logo } from "@/components/app/logo";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/")({
  component: PublicHome,
  head: () => pageHead("Escuela de surf para grupos y familias", "Surf, Peque Surf, SUP y aguas abiertas en la costa atlántica argentina. Jornadas cuidadas, equipo preparado y grupos acompañados."),
});

const disciplines = [
  { name: "Surf en grupo", text: "Para colegios, universidades, egresados y equipos que quieren compartir una jornada en el mar.", detail: "Grupos desde 8 integrantes", icon: Users },
  { name: "Surf en familia", text: "Una experiencia para aprender juntos, con acompañamiento adaptado a cada integrante.", detail: "Desde los 6 años", icon: Waves },
  { name: "Peque Surf", text: "Un primer acercamiento al mar con bloques más cortos y material didáctico.", detail: "De 4 a 7 años", icon: LifeBuoy },
  { name: "SUP y aguas abiertas", text: "Clases con equipo específico, profesores según la actividad y condiciones del mar evaluadas.", detail: "Desde los 12 años", icon: ShieldCheck },
];

const steps = [
  { number: "01", title: "Contanos tu idea", text: "Tipo de grupo, cantidad de integrantes, edades y fecha tentativa.", icon: ClipboardList },
  { number: "02", title: "Recibí el presupuesto", text: "Actividad, bloques, equipo y opciones claras antes de confirmar.", icon: CalendarCheck },
  { number: "03", title: "Nos preparamos", text: "Con la seña reservamos tablas, trajes, profes y guardavidas para ese turno.", icon: Check },
];

function PublicHome() {
  return (
    <div className="overflow-x-clip bg-background">
      <header className="absolute inset-x-0 top-0 z-20 flex h-20 items-center justify-between px-4 sm:px-8 lg:px-12">
        <Link to="/" aria-label="Sudestada Escuela de Surf"><span className="hidden min-[420px]:block"><Logo inverse /></span><span className="min-[420px]:hidden"><Logo inverse compact /></span></Link>
        <Button asChild variant="outline" size="sm" className="border-sidebar-border bg-sidebar px-2.5 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground">
          <Link to="/auth" aria-label="Ingresar al portal"><span className="hidden min-[420px]:inline">Ingresar al </span>Portal <ArrowRight className="size-4" /></Link>
        </Button>
      </header>

      <main>
        <section className="relative isolate flex min-h-[720px] items-center overflow-hidden bg-sidebar px-4 pb-28 pt-32 text-sidebar-foreground sm:px-8 lg:min-h-screen lg:px-12">
          <svg aria-hidden="true" className="pointer-events-none absolute -left-24 top-28 -z-10 h-72 w-[130%] text-sidebar-primary/15" viewBox="0 0 1440 320" fill="none" preserveAspectRatio="none">
            <path d="M-40 160C180 40 360 40 580 160C800 280 980 280 1200 160C1320 95 1420 70 1500 80" stroke="currentColor" strokeWidth="3" />
            <path d="M-40 205C180 85 360 85 580 205C800 325 980 325 1200 205C1320 140 1420 115 1500 125" stroke="currentColor" strokeWidth="2" />
          </svg>
          <svg aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-24 w-full text-background sm:h-32" viewBox="0 0 1440 160" preserveAspectRatio="none">
            <path fill="currentColor" d="M0 88C220 8 420 12 650 88C880 164 1120 158 1440 50V160H0Z" />
          </svg>
          <div className="pointer-events-none absolute -right-28 top-20 -z-10 size-80 rounded-full border-[54px] border-sidebar-accent/50 sm:size-[480px] sm:border-[80px]" />
          <div className="pointer-events-none absolute -bottom-44 -left-36 -z-10 size-[430px] rounded-full border-[70px] border-sidebar-primary/10" />
          <div className="mx-auto grid w-full max-w-7xl items-end gap-12 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)]">
            <div className="animate-rise-in">
              <p className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.24em] text-sidebar-primary"><span className="h-2 w-7 rounded-full bg-accent" />Escuela familiar · Costa atlántica argentina</p>
              <h1 className="mt-6 max-w-4xl font-display text-[clamp(3.5rem,13vw,8.5rem)] font-semibold uppercase leading-[0.83] tracking-[-0.055em]">El mar<br />nos mueve.</h1>
              <p className="mt-7 max-w-xl text-base leading-relaxed text-sidebar-foreground/75 sm:text-lg">Surf para grupos, familias y primeras veces. Preparamos el equipo, la cuadrilla y cada detalle para que solo tengas que venir con ganas.</p>
              <div className="mt-8 flex flex-col gap-3 min-[420px]:flex-row">
                <Button asChild size="lg" className="h-13 rounded-xl bg-sidebar-primary px-5 text-sidebar-primary-foreground hover:bg-sidebar-primary/90"><Link to="/auth">Gestionar mi grupo <ArrowRight className="size-4" /></Link></Button>
                <Button asChild size="lg" variant="outline" className="h-13 rounded-xl border-sidebar-border bg-transparent text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"><a href="#disciplinas">Ver disciplinas <ChevronDown className="size-4" /></a></Button>
              </div>
            </div>
            <div className="border-l-2 border-sidebar-primary pl-5 lg:mb-3">
              <Waves className="size-8 text-sidebar-primary" />
              <p className="mt-4 font-display text-2xl font-semibold uppercase leading-tight">El mar decide.<br />Nosotros cuidamos el resto.</p>
              <p className="mt-3 text-sm leading-relaxed text-sidebar-foreground/65">Coordinación revisa las condiciones de cada turno y acompaña cualquier cambio de fecha.</p>
            </div>
          </div>
        </section>

        <section id="disciplinas" className="relative scroll-mt-6 overflow-hidden px-4 py-20 sm:px-8 lg:px-12 lg:py-28">
          <svg aria-hidden="true" className="pointer-events-none absolute -right-20 top-8 h-40 w-[520px] text-secondary" viewBox="0 0 520 160" fill="none">
            <path d="M0 70C80 10 160 10 240 70C320 130 400 130 520 40" stroke="currentColor" strokeWidth="18" strokeLinecap="round" />
            <path d="M30 125C110 65 190 65 270 125C350 185 430 185 550 95" stroke="currentColor" strokeWidth="8" strokeLinecap="round" />
          </svg>
          <div className="relative mx-auto max-w-7xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Una jornada para cada grupo</p>
            <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="max-w-2xl font-display text-4xl font-semibold uppercase leading-none tracking-tight sm:text-6xl">Elegí cómo meterte al agua</h2>
              <p className="max-w-md text-sm leading-relaxed text-muted-foreground">El equipo se asigna por peso y talle. La cantidad de profes y guardavidas se calcula según la disciplina y el grupo.</p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {disciplines.map((item) => {
                const Icon = item.icon;
                return <Card key={item.name} className="border-border/80 py-0 shadow-soft"><CardContent className="flex h-full flex-col p-5"><div className="flex size-11 items-center justify-center rounded-2xl bg-secondary text-secondary-foreground"><Icon className="size-5" /></div><h3 className="mt-6 font-display text-2xl font-semibold uppercase">{item.name}</h3><p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{item.text}</p><p className="mt-6 border-t pt-4 text-xs font-bold text-primary">{item.detail}</p></CardContent></Card>;
              })}
            </div>
          </div>
        </section>

        <section className="bg-secondary/55 px-4 py-20 sm:px-8 lg:px-12">
          <div className="mx-auto max-w-7xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">Del primer mensaje a la playa</p>
            <h2 className="mt-3 font-display text-4xl font-semibold uppercase sm:text-5xl">Todo claro, antes de salir</h2>
            <div className="mt-10 grid gap-8 md:grid-cols-3">
              {steps.map((step) => {
                const Icon = step.icon;
                return <article key={step.number} className="border-t-2 border-primary/25 pt-5"><div className="flex items-center justify-between"><span className="font-display text-sm font-bold text-primary">{step.number}</span><Icon className="size-5 text-primary" /></div><h3 className="mt-5 font-display text-2xl font-semibold uppercase">{step.title}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p></article>;
              })}
            </div>
          </div>
        </section>

        <section className="px-4 py-16 sm:px-8 lg:px-12">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 rounded-3xl border-t-4 border-accent bg-primary p-6 text-primary-foreground shadow-lifted sm:p-10 md:flex-row md:items-center md:justify-between">
            <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-foreground/70">Portal Sudestada</p><h2 className="mt-2 font-display text-3xl font-semibold uppercase sm:text-4xl">Tu propuesta, tu orden y tu lista</h2><p className="mt-3 max-w-xl text-sm text-primary-foreground/75">Si ya sos responsable de un grupo, ingresá para seguir tu jornada.</p></div>
            <Button asChild size="lg" variant="secondary" className="h-12 shrink-0 rounded-xl"><Link to="/auth">Ingresar <ArrowRight className="size-4" /></Link></Button>
          </div>
        </section>
      </main>
      <footer className="border-t px-4 py-8 sm:px-8 lg:px-12"><div className="mx-auto flex max-w-7xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"><Logo /><p className="text-xs text-muted-foreground">Escuela familiar · Argentina</p></div></footer>
    </div>
  );
}
