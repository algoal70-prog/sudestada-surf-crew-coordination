import { useState, type ComponentType } from "react";
import { Link, Outlet, useLocation } from "@tanstack/react-router";
import {
  BarChart3,
  History,
  Bell,
  CalendarDays,
  ChevronDown,
  CircleDollarSign,
  ClipboardList,
  FileText,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  ShieldCheck,
  Users,
  Waves,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Logo } from "@/components/app/logo";
import { LoadingScreen } from "@/components/app/primitives";
import { useAuth } from "@/contexts/auth-context";
import { useOperations } from "@/contexts/operations-context";
import { initials, roleLabels } from "@/lib/format";
import { cn } from "@/lib/utils";
import { demoProfiles } from "@/data/demo";
import type { Role } from "@/types";

interface NavItem {
  label: string;
  to: "/inicio" | "/propuestas" | "/ordenes" | "/equipo" | "/cuadrillas" | "/facturacion" | "/informes" | "/bitacora";
  icon: ComponentType<{ className?: string }>;
  roles: Role[];
}

const navItems: NavItem[] = [
  { label: "Inicio", to: "/inicio", icon: LayoutDashboard, roles: ["coordinacion", "responsable", "profe", "equipo"] },
  { label: "Solicitudes", to: "/propuestas", icon: FileText, roles: ["coordinacion", "responsable"] },
  { label: "Órdenes", to: "/ordenes", icon: ClipboardList, roles: ["coordinacion", "responsable", "profe", "equipo"] },
  { label: "Equipo", to: "/equipo", icon: Waves, roles: ["coordinacion", "equipo"] },
  { label: "Cuadrillas", to: "/cuadrillas", icon: Users, roles: ["coordinacion", "profe"] },
  { label: "Facturación", to: "/facturacion", icon: CircleDollarSign, roles: ["coordinacion", "profe"] },
  { label: "Informes", to: "/informes", icon: BarChart3, roles: ["coordinacion"] },
  { label: "Bitácora", to: "/bitacora", icon: History, roles: ["coordinacion", "responsable", "equipo"] },
];

const sectionNames: Record<string, string> = {
  "/inicio": "Panel general",
  "/propuestas": "Solicitudes y presupuestos",
  "/ordenes": "Órdenes de jornada",
  "/equipo": "Equipo e inventario",
  "/cuadrillas": "Cuadrillas",
  "/facturacion": "Facturación y cobranzas",
  "/informes": "Informes",
  "/bitacora": "Bitácora y cambios",
  "/auth": "Acceso",
};

function isActive(pathname: string, to: string) {
  return to === "/inicio" ? pathname === "/inicio" : pathname.startsWith(to);
}

export function AppShell() {
  const { profile, isDemo, loading: authLoading, switchDemoProfile, signOut } = useAuth();
  const { loading, error } = useOperations();
  const location = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const visibleItems = navItems.filter((item) => item.roles.includes(profile.role));
  const mobileItems = visibleItems.slice(0, 4);
  const overflowItems = visibleItems.slice(4);
  const currentSection = Object.entries(sectionNames).find(([path]) => location.pathname.startsWith(path))?.[1] ?? "Detalle de jornada";

  if (authLoading) return <LoadingScreen label="Verificando tu acceso…" />;

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col bg-sidebar lg:flex">
        <div className="flex h-24 items-center border-b border-sidebar-border px-6">
          <Link to="/inicio" aria-label="Sudestada, panel de gestión"><Logo inverse /></Link>
        </div>
        <div className="px-4 pb-2 pt-7">
          <p className="px-3 text-[9px] font-bold uppercase tracking-[0.2em] text-sidebar-foreground/45">Gestión de jornadas</p>
          <nav className="mt-3 space-y-1">
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const active = isActive(location.pathname, item.to);
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    "group flex h-11 items-center gap-3 rounded-xl px-3 text-[13px] font-medium text-sidebar-foreground/65 transition-all hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                    active && "bg-sidebar-accent font-semibold text-sidebar-accent-foreground",
                  )}
                >
                  <Icon className={cn("size-[18px]", active && "text-sidebar-primary")} />
                  <span>{item.label}</span>
                  {active ? <span className="ml-auto size-1.5 rounded-full bg-sidebar-primary" /> : null}
                </Link>
              );
            })}
          </nav>
        </div>
        <div className="mt-auto p-4">
          <div className="rounded-2xl border border-sidebar-border bg-sidebar-accent/50 p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-sidebar-foreground">
              <ShieldCheck className="size-4 text-sidebar-primary" /> Temporada 2026
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-sidebar-foreground/55">Equipo, mar y personas coordinados en un solo lugar.</p>
          </div>
          <p className="mt-4 text-center text-[9px] uppercase tracking-[0.16em] text-sidebar-foreground/35">Costa atlántica · Argentina</p>
        </div>
      </aside>

      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b-2 border-border bg-background/95 px-4 backdrop-blur-md sm:px-6 lg:h-20 lg:px-8">
          <div className="flex items-center gap-3 lg:hidden">
            <Logo compact />
            <div>
              <p className="font-display text-xl font-semibold uppercase leading-none">Sudestada</p>
              <p className="mt-1 text-[9px] uppercase tracking-wider text-muted-foreground">{currentSection}</p>
            </div>
          </div>
          <div className="hidden lg:block">
            <p className="text-sm font-semibold">{currentSection}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">Escuela de surf · Gestión operativa</p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            {isDemo ? <span className="hidden rounded-full bg-warning-soft px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-warning sm:inline">Modo demo</span> : null}
            <Button variant="ghost" size="icon" aria-label="Notificaciones" className="relative rounded-full">
              <Bell className="size-[18px]" />
              <span className="absolute right-2 top-2 size-1.5 rounded-full bg-accent" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-2 rounded-full p-1 text-left outline-none transition-colors hover:bg-muted sm:pr-2">
                  <Avatar className="size-8 border border-border">
                    <AvatarFallback className="bg-secondary text-[11px] font-bold text-secondary-foreground">{initials(profile.fullName)}</AvatarFallback>
                  </Avatar>
                  <div className="hidden max-w-32 sm:block">
                    <p className="truncate text-xs font-semibold">{profile.fullName}</p>
                    <p className="truncate text-[10px] text-muted-foreground">{roleLabels[profile.role]}</p>
                  </div>
                  <ChevronDown className="hidden size-3 text-muted-foreground sm:block" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64 rounded-xl">
                <DropdownMenuLabel>
                  <span className="block text-sm">{profile.fullName}</span>
                  <span className="block text-xs font-normal text-muted-foreground">{profile.email}</span>
                </DropdownMenuLabel>
                {isDemo ? (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground">Ver la app como</DropdownMenuLabel>
                    {demoProfiles.map((item) => (
                      <DropdownMenuItem key={item.id} onClick={() => switchDemoProfile(item.id)}>
                        <span className={cn("size-2 rounded-full", profile.id === item.id ? "bg-success" : "bg-muted")} />
                        <span className="min-w-0"><span className="block truncate">{item.fullName}</span><span className="block text-[10px] text-muted-foreground">{roleLabels[item.role]}</span></span>
                      </DropdownMenuItem>
                    ))}
                  </>
                ) : null}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => void signOut()}><LogOut className="size-4" /> Cerrar sesión</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {isDemo ? (
          <div className="bg-warning-soft px-4 py-2 text-center text-[11px] text-warning sm:hidden">
            Datos de prueba · Cambiá de rol desde tu foto
          </div>
        ) : null}
        {error ? (
          <div className="border-b bg-destructive/10 px-4 py-3 text-sm text-destructive">
            No pudimos cargar los datos. Revisá tu conexión y volvé a intentar; si sigue, avisale a coordinación.
          </div>
        ) : null}
        <main className="mx-auto w-full max-w-[1500px] px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-10 lg:pt-8">
          {loading ? <LoadingScreen /> : <Outlet />}
        </main>
      </div>

      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 flex h-[70px] items-start justify-around border-t-2 border-border bg-card px-1 pt-2 shadow-lifted lg:hidden">
        {mobileItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(location.pathname, item.to);
          return (
            <Link key={item.to} to={item.to} className={cn("flex min-w-16 flex-col items-center gap-1 rounded-xl px-2 py-1 text-[10px] font-medium text-muted-foreground", active && "bg-secondary font-bold text-primary")}>
              <Icon className={cn("size-5", active && "stroke-[2.5]")} />
              <span className="max-w-16 truncate">{item.label}</span>
            </Link>
          );
        })}
        {overflowItems.length ? (
          <button onClick={() => setMoreOpen(true)} className={cn("flex min-w-16 flex-col items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-medium text-muted-foreground", overflowItems.some((item) => isActive(location.pathname, item.to)) && "text-primary")}>
            <MoreHorizontal className="size-5" /><span>Más</span>
          </button>
        ) : null}
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-3xl pb-8 lg:hidden">
          <SheetHeader><SheetTitle className="font-display text-2xl uppercase">Más herramientas</SheetTitle></SheetHeader>
          <div className="grid grid-cols-3 gap-3 px-4">
            {overflowItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link key={item.to} to={item.to} onClick={() => setMoreOpen(false)} className="flex flex-col items-center gap-2 rounded-2xl bg-muted p-4 text-xs font-medium">
                  <Icon className="size-6 text-primary" />{item.label}
                </Link>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}
