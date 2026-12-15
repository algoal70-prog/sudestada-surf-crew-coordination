# Arquitectura — Sudestada Escuela de Surf

## Recorrido operativo

```text
Solicitud → Presupuestada ⇄ Cambios pedidos (nueva versión)
                 ↓ aprobar la última versión (vence a los 7 días)
          Aprobada sin seña (72 h para la seña; no reserva nada)
                 ↓ registrar seña del 40 %  ── una sola operación ──┐
          Orden: Confirmada / Confirmada con faltantes              │ reserva equipo por medida y talle
                 │        └ cambiar talle o mover de turno          │ y cuadrilla por especialidad
                 ├ mar no apto → En alerta → Reprogramada (1 vez sin costo) o devolución 100 % a los 15 días
                 ├ cancelación del grupo → devolución 100 % / 50 % / 0 % de la seña
                 ↓ En curso → Realizada (se deducen de la hora del turno)
          Cierre: presentes + horas reales + devolución controlada
                 ↓ Cerrada → facturación interna por disciplina
          Liquidación quincenal: borrador → emitida → pagada (+ ajuste en la siguiente)
```

La orden es el eje y nace con la seña. Si falta equipo o cuadrilla queda Confirmada con faltantes, conserva el detalle del faltante y no deja ninguna reserva parcial; al resolver y reintentar asigna todo junto. Las clases individuales son órdenes de un integrante sin solicitud previa. Ningún movimiento se borra: una corrección es otro movimiento.

## Módulos

1. **Solicitudes y presupuestos**: versiones por `root_id`, vigencia, aprobación, cambios pedidos y lista de integrantes previa a la seña.
2. **Órdenes de jornada**: turno, bloques, mar por turno, faltantes, reprogramación, cancelación y cierre.
3. **Equipo**: inventario por unidad; el cupo se mira por fecha y turno (cada turno arranca con todo disponible).
4. **Cuadrillas**: profes con especialidades combinadas; quien es guardavidas puede cubrir cualquiera de los dos roles.
5. **Facturación interna y cobranzas**: libro de solo inserción, saldos y liquidaciones quincenales.
6. **Informes**: solo lectura; una fila por jornada cerrada, margen de cobrado menos costos internos y el mismo conjunto de filas en pantalla y CSV.
7. **Bitácora**: un comando por acción (revisión consecutiva y evento si se aplicó; motivo si se rechazó) y cambios propuestos que revisa una persona distinta de quien los pidió.
8. **Sitio público y portal**: `/` presenta la escuela y `/inicio` concentra la experiencia privada de cada rol.

## Dónde viven las reglas

- `src/lib/business.ts`: funciones puras `(datos, entrada, ahora) → datos`. Las usan el modo demo y las pruebas (`business.test.ts`, una por regla, más el caso de aceptación).
- `database/schema.sql`: los mismos pasos como procedimientos. Las tablas con reglas no se escriben desde el navegador: solo por procedimiento, y RLS decide qué filas lee cada rol. Las claves únicas `(unidad, fecha, turno)` y `(profe, fecha, turno)` hacen imposible reservar dos veces en un turno.
- `src/contexts/operations-context.tsx`: cada acción usa `executeCommand` en demo o `execute_command` en Supabase. La operación, su resultado y el comando se confirman juntos; repetir id y datos devuelve el resultado guardado, y cambiar los datos rechaza sin escrituras.
- `src/lib/reports.ts`: fuente única de las filas de margen y del CSV, con filtro por quincena y sin porcentajes cuando no hay datos aplicables.
- `database/acceptance-test.sql`: recorre el caso de aceptación, cierre, liquidación y accesos por rol contra un Postgres local (con `local-auth-stub.sql` en lugar de Supabase Auth).
- `database/atomicity-test.sql`: comprueba idempotencia, reservas incompletas, vencimientos, mar, revisiones y rollback intermedio. `concurrency-session.sql` se ejecuta en dos sesiones simultáneas y `concurrency-verify.sql` verifica que el último recurso se consumió una sola vez.

Los valores de ejemplo (precios, tarifas, proporciones, mínimos, medidas por peso) están en `ACTIVITY_RULES` y las constantes del inicio de `business.ts`, y en la tabla `activity_rules` y los comentarios de los procedimientos.

## Acceso

- `coordinacion`: todo.
- `responsable`: sus solicitudes, sus órdenes y su lista de integrantes; aprueba, pide cambios y propone cambios de talle o turno.
- `profe`: sus jornadas (con la lista para tomar presentes), sus horas y su liquidación.
- `equipo`: inventario, reservas, devoluciones y daños.

Supabase Auth con datos personales en `profiles` y el rol en `user_roles`, consultado por funciones `security definer` para evitar recursión en RLS.

## Conexión

Variables públicas `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Sin ellas la app funciona en modo demostración con datos locales generados recorriendo las mismas reglas. No hay pagos reales, emails, SMS, mapas, pronósticos ni IA: WhatsApp abre un texto armado y la jornada se descarga en `.ics`.
