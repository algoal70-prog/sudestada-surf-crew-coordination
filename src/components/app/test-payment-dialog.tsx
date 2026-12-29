import { useState } from "react";
import { CheckCircle2, CreditCard, FlaskConical, ShieldCheck, XCircle } from "lucide-react";
import { useAuth } from "@/contexts/auth-context";
import { useOperations } from "@/contexts/operations-context";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/app/form-dialog";
import { currency } from "@/lib/format";
import { buildTestAttempt, getPayable, type PayTarget, type TestPaymentAttempt } from "@/lib/test-payments";

/** Simulación local y explícita. Nunca usa Stripe ni escribe datos de operación. */
export function TestPaymentDialog({ target }: { target: PayTarget }) {
  const { profile, isDemo } = useAuth();
  const { data } = useOperations();
  const [open, setOpen] = useState(false);
  const [number, setNumber] = useState("");
  const [expiry, setExpiry] = useState("");
  const [cvc, setCvc] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState<TestPaymentAttempt | null>(null);
  const groupId = "proposalId" in target
    ? data.proposals.find((item) => item.id === target.proposalId)?.groupId
    : data.orders.find((item) => item.id === target.orderId)?.groupId;
  const ownsGroup = data.groups.some((item) => item.id === groupId && item.responsibleId === profile.id);
  if (!isDemo || !(profile.role === "coordinacion" || (profile.role === "responsable" && ownsGroup))) return null;
  const payable = getPayable(data, target, new Date());
  if (!payable || payable.blocker) return null;
  return <>
    <Button variant="outline" className="mt-3 w-full rounded-xl border-primary" onClick={() => { setAttempt(null); setError(""); setNumber(""); setExpiry(""); setCvc(""); setOpen(true); }}>
      <CreditCard className="size-4" /> Probar pago {payable.kind === "sena" ? "de seña" : "de saldo"}
    </Button>
    <Dialog open={open} onOpenChange={(value) => { setOpen(value); if (!value) { setNumber(""); setExpiry(""); setCvc(""); } }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader><DialogTitle className="font-display text-2xl">{attempt ? "Resultado de la prueba" : "Pago de factura · prueba"}</DialogTitle><DialogDescription>Simulación local. No se cobra dinero ni se envían datos a Stripe.</DialogDescription></DialogHeader>
        <div className="flex items-center gap-2 rounded-xl bg-warning-soft p-3 text-sm font-bold text-warning"><FlaskConical className="size-5 shrink-0" /> MODO DE PRUEBA · SIN COBROS REALES</div>
        <div className="rounded-xl border-2 border-primary bg-secondary p-4 text-secondary-foreground"><p className="text-xs font-bold">{payable.groupName} · {payable.reference}</p><p className="mt-1 text-sm">{payable.concept}</p><p className="mt-2 font-display text-4xl font-semibold">{currency.format(payable.amount)}</p><p className="mt-1 text-xs">Importe en pesos argentinos (ARS)</p></div>
        {attempt ? <div className="space-y-4" aria-live="polite">
          <div className={`rounded-xl p-4 ${attempt.result === "aprobado" ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}>
            {attempt.result === "aprobado" ? <CheckCircle2 className="mb-2 size-7" /> : <XCircle className="mb-2 size-7" />}
            <p className="text-lg font-bold">{attempt.result === "aprobado" ? "¡Pago de prueba aprobado!" : "Pago de prueba rechazado"}</p>
            <p className="mt-2 text-sm">{attempt.result === "aprobado" ? "No se cobró dinero. La seña y el saldo reales siguen iguales; esta prueba no confirma la jornada ni aparta equipo." : "Simulamos que la tarjeta fue rechazada. No hubo cobro; volvé a probar con la tarjeta que termina en 4242."}</p>
            <p className="mt-3 text-xs">Referencia de prueba: {attempt.id} · tarjeta terminada en {attempt.last4}</p>
          </div>
          {attempt.result === "rechazado" ? <Button className="w-full" onClick={() => { setAttempt(null); setNumber(""); }}>Volver a probar</Button> : null}
          <Button variant="outline" className="w-full" onClick={() => setOpen(false)}>Volver a la jornada</Button>
        </div> : <form className="space-y-4" onSubmit={(event) => {
          event.preventDefault();
          // Volver a leer los importes y el estado; nunca aceptar un importe elegido por quien paga.
          const current = getPayable(data, target, new Date());
          if (!current || current.amount !== payable.amount) { setError("Cambió el importe. Cerrá la prueba y abrila de nuevo para ver el saldo actualizado."); return; }
          const result = buildTestAttempt(current, { number, expiry, cvc }, new Date());
          if ("error" in result) { setError(result.error); return; }
          setAttempt(result.attempt); setNumber(""); setExpiry(""); setCvc(""); setError("");
        }}>
          <div className="rounded-xl bg-muted p-3 text-xs leading-relaxed"><p className="font-bold">Usá solo estos datos de prueba. No cargues una tarjeta real.</p><p className="mt-2">Aprobado: <strong>4242 4242 4242 4242</strong></p><p>Rechazado: <strong>4000 0000 0000 0002</strong></p><p>Vencimiento futuro, por ejemplo 12/30, y código 123.</p></div>
          <Field label="Número de tarjeta de prueba"><Input required inputMode="numeric" autoComplete="off" maxLength={19} placeholder="4242 4242 4242 4242" value={number} onChange={(event) => setNumber(event.target.value)} /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Vencimiento (MM/AA)"><Input required autoComplete="off" maxLength={5} placeholder="12/30" value={expiry} onChange={(event) => setExpiry(event.target.value)} /></Field><Field label="Código de seguridad"><Input required inputMode="numeric" autoComplete="off" maxLength={3} placeholder="123" value={cvc} onChange={(event) => setCvc(event.target.value)} /></Field></div>
          {error ? <p role="alert" className="rounded-xl bg-warning-soft p-3 text-sm text-warning">{error}</p> : null}
          <Button type="submit" className="w-full rounded-xl">Simular pago de {currency.format(payable.amount)}</Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => setOpen(false)}>Cancelar prueba</Button>
        </form>}
        <p className="flex gap-2 text-xs leading-relaxed text-muted-foreground"><ShieldCheck className="size-4 shrink-0" /> No guardamos claves ni datos de tarjeta. El resultado dura solo mientras esta pantalla esté abierta. Coordinación sigue registrando los cobros a mano.</p>
      </DialogContent>
    </Dialog>
  </>;
}
