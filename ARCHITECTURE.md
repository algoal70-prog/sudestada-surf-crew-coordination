# Arquitectura — Sudestada Escuela de Surf

## Recorrido operativo

```text
Consulta → Propuesta → Presupuesto aceptado → Orden de jornada
                                             ├─ Integrantes y reglas de edad
                                             ├─ Reserva de equipo por fecha/turno
                                             ├─ Profes y guardavidas por especialidad
                                             └─ Estado del mar y avisos
                                                   ↓
                                      Jornada realizada → Rendición
                                                   ↓
                              Cobranzas + liquidaciones → Informes
```

La orden es el eje. Ninguna reserva existe sin orden y ningún movimiento financiero se borra: las correcciones se registran como movimientos compensatorios.

## Módulos

1. **Propuestas y presupuestos**: datos del grupo, participantes, edades, fecha, turno, bloques, precio y aceptación.
2. **Órdenes de jornada**: estado operativo, condiciones del mar, integrantes, recursos, avisos y descarga de calendario.
3. **Equipo**: inventario individual, disponibilidad por fecha/turno, reservas y daños.
4. **Cuadrillas**: especialidad, disponibilidad, asignación, conflicto de turno y liquidación.
5. **Facturación interna y cobranzas**: libro de movimientos de solo inserción, saldo de órdenes y liquidaciones.
6. **Informes**: lectura consolidada de actividad, ocupación, recursos y finanzas; sin escritura.

## Acceso

- `coordinacion`: acceso y gestión completa.
- `responsable`: sus propuestas, órdenes e integrantes vinculados por `responsible_id`.
- `profe`: sus asignaciones, jornadas y liquidaciones vinculadas por `profile_id`.
- `equipo`: inventario, reservas y daños.

La autenticación usa Supabase Auth. Los datos personales viven en `profiles` y el rol único en `user_roles`, validado por una función `security definer` para evitar recursión en RLS. La interfaz nunca decide permisos sensibles: las políticas limitan las filas y operaciones en la base.

## Integridad y cálculos

- Requerimiento de profes: `ceil(participantes / proporción)`; Surf en grupo 6, Surf en familia 4, Peque Surf 2, SUP 4 y Aguas abiertas 3.
- Requerimiento de guardavidas: al menos uno, más uno por cada 20 participantes (`ceil(participantes / 20)`).
- Aguas abiertas: todos los profes asignados deben tener especialidad de natación o guardavidas.
- Tablas y trajes: una unidad por participante; el inventario es individual y finito.
- Conflicto: mismo recurso o profesional, misma fecha y turno solapado.
- Saldo: presupuesto − cobros registrados; liquidaciones son egresos separados.
- Los procedimientos `convert_proposal`, `assign_order_resources`, `report_damage` y `settle_crew_assignment` ejecutan operaciones atómicas con la sesión del usuario y RLS.

## Conexión

La aplicación usa las variables públicas `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Sin ellas funciona en modo demostración, claramente identificado, con datos locales realistas. Con ellas utiliza Auth y las tablas reales. `database/schema.sql` contiene tablas, grants, RLS, funciones y datos operativos iniciales para instalar en un proyecto gratuito propio.

No hay pasarela de pagos, envíos automáticos, mapas, pronósticos ni IA. WhatsApp abre un texto preparado y el calendario genera un archivo `.ics` local.
