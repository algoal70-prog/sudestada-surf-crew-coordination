# Sudestada Escuela de Surf

Sistema mobile first para convertir consultas de colegios, empresas y familias en jornadas presupuestadas, equipadas, rendidas y liquidadas.

## Módulos

- Propuestas y presupuestos por actividad y bloques.
- Órdenes de jornada con grupo, turno, parte del mar, integrantes, WhatsApp e ICS.
- Inventario finito con reservas por turno y daños.
- Cuadrillas con especialidades, reglas de proporción y liquidaciones.
- Facturación interna y cobranzas manuales en un libro inmutable.
- Informes consolidados de solo lectura.

## Ejecutar localmente

```sh
bun install
bun run dev
```

Sin variables de entorno abre en **modo demo**, con datos locales y selector de cuatro roles. Los cambios de la demo se guardan en el navegador.

## Conectar un proyecto gratuito propio de Supabase

1. Creá un proyecto en Supabase y abrí **SQL Editor**.
2. Ejecutá completo `database/schema.sql`. Crea tablas, grants, RLS, triggers y procedimientos atómicos.
3. En **Authentication → Providers → Email**, habilitá email y contraseña.
4. Creá los usuarios desde **Authentication → Users**. El trigger crea su perfil con rol `responsable` por defecto.
5. Cambiá tu propio usuario a coordinación, reemplazando el UUID:

```sql
update public.user_roles
set role = 'coordinacion'
where user_id = 'TU-UUID-DE-AUTH';
```

6. Completá nombre, teléfono y especialidad en `profiles`. Para que un profe vea sus jornadas, vinculá su `profiles.id` con `crew_members.profile_id`.
7. Copiá `.env.example` como `.env.local` y cargá la URL y la clave pública `anon`/`publishable` desde **Settings → API**. Nunca uses `service_role` en variables `VITE_`.

```sh
cp .env.example .env.local
bun run dev
```

La aplicación usa Supabase Auth y el rol almacenado en `user_roles`; los datos personales están en `profiles`. Las políticas RLS aplican la visibilidad de cada rol. Los cobros no tienen UPDATE ni DELETE: las correcciones se cargan como ajustes.

## Reglas de cuadrilla

| Actividad | Profes |
| --- | --- |
| Surf en grupo | 1 cada 6 |
| Surf en familia | 1 cada 4 |
| Peque Surf | 1 cada 2 |
| SUP | 1 cada 4 |
| Aguas abiertas | 1 cada 3 |

Toda orden lleva al menos un guardavidas, más uno por cada 20 participantes. Aguas abiertas solo asigna profes con especialidad `natación` o `guardavidas`.

## Pruebas

```sh
bun test
```

Las pruebas cubren proporciones, guardavidas, habilitación de aguas abiertas, presupuesto, saldos, conflicto de recursos, idempotencia, revisiones y conciliación de informes y CSV.

Para una verificación de base real, `database/acceptance-test.sql` recorre el flujo completo y RLS; `database/atomicity-test.sql` prueba rollback e idempotencia, y `concurrency-session.sql` permite lanzar dos sesiones que compiten por el último recurso antes de `concurrency-verify.sql`. Todos usan Postgres con `local-auth-stub.sql`, sin sustituir la validación pendiente contra el proyecto Supabase del dueño.

La arquitectura y el recorrido operativo están documentados en `ARCHITECTURE.md`.
