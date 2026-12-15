import { useEffect, useState } from "react";

/** Hora actual, renovada cada minuto: de ella dependen vencimientos, plazos y estados En curso / Realizada. */
export function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}
