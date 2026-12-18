# Conectar el Supabase propio de Sudestada

## Estado y límite de esta guía

Esta guía prepara una conexión futura. **No activa Lovable Cloud, no conecta ningún servicio y no cambia hoy el modo demo.** Seguí las etapas 1 a 4 recién cuando tengas tu proyecto de prueba; la etapa 5 cambia efectivamente el modo de la app y requiere tu decisión explícita.

Usá solamente datos sintéticos, el alias Sudestada y cuentas de prueba. No invites ni contactes al cliente ni a terceros. No cargues datos personales reales.

## 1. Crear un proyecto de prueba independiente

1. Entrá a tu cuenta de Supabase y creá un proyecto nuevo y vacío para Sudestada. Esperá a que esté listo.
2. Guardá la contraseña de la base en tu gestor de contraseñas; no la pegues en el chat ni en archivos de la app.
3. No ejecutes plantillas de otros tutoriales: pueden crear tablas como `profiles` que chocan con este esquema.
4. Todavía **no** conectes el proyecto desde Lovable ni agregues valores reales a `.env`, `.env.local` o cualquier variable `VITE_SUPABASE_*` de la app. Así podés preparar Supabase sin dejar la demo.

## 2. Instalar el esquema de Sudestada

En el proyecto nuevo de Supabase:

1. Abrí **SQL Editor → New query**.
2. Copiá el contenido completo de `database/schema.sql` del repositorio de Sudestada.
3. Ejecutalo **una sola vez**. Incluye tablas, permisos, políticas por rol, procedimientos, el trigger de perfiles y el catálogo sintético inicial.
4. Si aparece un error, detenete y conservá su texto. No vuelvas a ejecutar todo sobre un esquema parcialmente creado: el archivo contiene `CREATE TYPE` y `CREATE TABLE`, no es una migración repetible. Resolvé el punto fallido o usá otro proyecto vacío de prueba, sin borrar datos de un proyecto en uso.
5. Ejecutá estas consultas de solo lectura para revisar la instalación:

```sql
select activity, ratio, price_per_block
from public.activity_rules order by activity;

select category, count(*) as cantidad
from public.inventory_items group by category order by category;

select full_name, specialties, profile_id
from public.crew_members order by full_name;

select tablename, rowsecurity
from pg_tables
where schemaname = 'public' order by tablename;

select to_regprocedure('public.execute_command(uuid,text,jsonb,text,uuid)')
  as procedimiento_de_comandos;
```

Esperado: cinco actividades; 50 tablas, 4 SUP, 100 trajes, 20 chalecos, 15 boyas y 1 material didáctico; nueve profes A–I, inicialmente sin `profile_id`; RLS activada en las tablas de la app; procedimiento de comandos presente.

**El esquema no copia la demo del navegador.** Carga el catálogo, pero no los grupos, solicitudes, órdenes, reservas, movimientos, bitácora ni cambios propuestos del escenario demo. Tampoco reserva recursos al cargar una pantalla. El escenario conectado se debe crear y verificar aparte mediante las acciones de la app.

**No ejecutes en Supabase** `database/local-auth-stub.sql`, `acceptance-test.sql`, `atomicity-test.sql`, `caso-integral-test.sql`, `concurrency-session.sql` ni `concurrency-verify.sql`. Son pruebas para PostgreSQL aislado: usan un reemplazo local de Auth, y algunas insertan en `auth.users`. No prueban sesiones reales de Supabase.

## 3. Crear accesos sintéticos y vincularlos

1. Abrí **Authentication → Providers** (o la sección de proveedores dentro de Authentication) y comprobá que Email con contraseña esté habilitado. No agregues proveedores sociales ni desactives globalmente la confirmación de email para solucionar las pruebas.
2. En **Authentication → Users**, usá la opción de crear un usuario, **no la de invitarlo**. Creá las cuentas sintéticas con contraseñas únicas. Para estas cuentas de prueba, usá la opción de confirmación al crearlas si el formulario la ofrece; no modifiques filas de `auth.users` por SQL. Si esa opción no está disponible, detené este paso y prepará la creación administrativa de cuentas antes de continuar, sin enviar invitaciones.
3. Prepará 14 cuentas: una coordinación, una equipo, tres responsables (colegio, empresa, egresados) y nueve profes A–I. Ejemplos de identificadores sintéticos: `coord@example.test`, `equipo@example.test`, `colegio@example.test`, `empresa@example.test`, `egresados@example.test`, `profe-a@example.test` hasta `profe-i@example.test`. Son direcciones de ejemplo, no destinatarios para enviar mensajes.
4. Crealas **después** de instalar el esquema. El trigger crea `profiles` y `user_roles` con rol inicial `responsable`. Copiá el UUID que Supabase muestra para cada cuenta.
5. En SQL Editor, reemplazá cada marcador del siguiente ejemplo por el UUID real de la **cuenta sintética** correspondiente. Ejecutá un cambio de rol por cuenta; para los tres responsables conservá `responsable`.

```sql
-- Ejemplos: REEMPLAZAR los marcadores antes de ejecutar.
update public.user_roles set role = 'coordinacion'
where user_id = 'UUID-DE-COORDINACION';
update public.user_roles set role = 'equipo'
where user_id = 'UUID-DE-EQUIPO';
update public.user_roles set role = 'profe'
where user_id = 'UUID-DE-PROFE-A';

update public.profiles set full_name = 'Profe A', phone = ''
where id = 'UUID-DE-PROFE-A';
update public.crew_members set profile_id = 'UUID-DE-PROFE-A'
where full_name = 'Profe A';
```

Repetí las tres últimas operaciones para B–I, usando su propio UUID y nombre. No crees nuevamente los nueve `crew_members`: ya están en el catálogo. Vincular `profile_id` no debe tocar reservas, asignaciones ni clases individuales.

6. Revisá que existan perfiles y roles, y que cada profe tenga un acceso diferente:

```sql
select p.id, p.full_name, r.role
from public.profiles p
join public.user_roles r on r.user_id = p.id
order by r.role, p.full_name;

select full_name, profile_id
from public.crew_members order by full_name;
```

7. Creá los tres grupos sintéticos y asociá cada uno a su responsable. Esta preparación administrativa puede hacerse en SQL Editor, antes de conectar la app:

```sql
-- Reemplazar los UUID; ejecutar una sola vez en el proyecto de prueba.
insert into public.groups (name, kind, contact_name, responsible_id)
values
 ('Colegio de prueba', 'Colegio', 'Contacto sintético colegio', 'UUID-RESPONSABLE-COLEGIO'),
 ('Empresa de prueba', 'Equipo de trabajo', 'Contacto sintético empresa', 'UUID-RESPONSABLE-EMPRESA'),
 ('Egresados de prueba', 'Egresados', 'Contacto sintético egresados', 'UUID-RESPONSABLE-EGRESADOS');
```

La relación que habilita el portal del responsable es `groups.responsible_id = profiles.id`. Para el profe es `crew_members.profile_id = profiles.id`. Los roles están en `user_roles`, no en los datos editables del perfil. Esta preparación no autoriza a escribir órdenes, reservas o movimientos directamente: las operaciones con reglas se realizan a través de los comandos de la app.

## 4. Obtener la configuración pública sin aplicarla todavía

1. Abrí **Connect** en el proyecto de Supabase y copiá la Project URL y la Publishable key. Para un proyecto que usa claves antiguas, también sirve la clave pública `anon` desde la sección de claves API.
2. Guardá esos dos valores para el momento de conexión. **No los apliques ahora** si querés seguir en demo.
3. Nunca uses `service_role`, una clave secret, la contraseña de la base ni un connection string en `VITE_*`. Esas variables llegan al navegador.

Sudestada lee exactamente:

```dotenv
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=tu-clave-publica
```

Los valores anteriores son marcadores, no credenciales. También acepta `VITE_SUPABASE_ANON_KEY` en lugar de `VITE_SUPABASE_PUBLISHABLE_KEY`. **Usá solo uno de esos nombres de clave**: si ambos existen, `VITE_SUPABASE_ANON_KEY` tiene prioridad, incluso si está vacío o conserva un marcador.

## 5. Conectar: punto explícito de salida de la demo

**Detenete acá hasta decidir hacer la prueba conectada.** La app no tiene un interruptor independiente para forzar demo: una URL y una clave públicas válidas activan el cliente externo. Una conexión que falla no debe interpretarse como un regreso automático a la demo.

### En Lovable

1. Un owner o admin del workspace abre **Settings → General → External Supabase → Connect**. Si la organización no está vinculada, elige **Add Organization** y autoriza su organización de Supabase.
2. En **Linked Supabase organizations**, pulsa **Continue**.
3. En **Connect project**, elige el proyecto de prueba de Sudestada y pulsa **Connect** junto a ese proyecto. No elijas Enable Cloud.
4. Comprobá nombre y estado en **More → Supabase**.
5. Revisá la configuración pública en el Code Editor. La documentación de Lovable indica `.env` para las variables públicas del proyecto. Verificá que `VITE_SUPABASE_URL` y **una sola** clave pública apunten al proyecto elegido. Si la conexión generó otro cliente, mantené el cliente existente de Sudestada en `src/lib/supabase.ts`: la app ya lo usa y no necesita rehacer módulos.
6. No agregues las variables públicas `VITE_*` como secretos de servidor. No cambies `.gitignore` para esta preparación. Si el editor rechaza un archivo gestionado por la plataforma, seguí la vía de configuración que indique; no la saltees.
7. Abrí la vista previa en otra pestaña, entrá a `/auth` e iniciá sesión con una cuenta sintética. Ya no debería ofrecer el selector de roles de la demo.
8. La vista previa y el sitio publicado son distintos: no publiques para iniciar la prueba. Los cambios de configuración llegan al sitio público al publicar; hacelo solo después de aprobar la verificación.

La conexión desde Settings no copia datos ni instala este esquema automáticamente. Si **Connect** no aparece, verificá si ya hay un servicio conectado antes de hacer cambios; no actives Cloud como alternativa.

### En una copia local del código

Solo al decidir dejar la demo local:

```sh
cp .env.example .env.local
```

Editá `.env.local`: reemplazá la URL y la clave `VITE_SUPABASE_ANON_KEY` por las públicas de tu proyecto. O quitá esa línea y usá `VITE_SUPABASE_PUBLISHABLE_KEY`. Luego iniciá o reiniciá el proceso local:

```sh
bun install
bun run dev
```

No ejecutes otro servidor manual en el entorno de vista previa de Lovable. `.env.local` es la vía local; no la confundas con la configuración que utiliza Lovable para publicar.

## 6. Verificar con sesiones reales antes de considerarlo operativo

Usá navegadores o perfiles separados para cada cuenta y un ancho de 360 px. No uses el selector de roles demo para simular permisos reales.

1. **Accesos y RLS:** cada responsable envía y consulta solo su solicitud, orden y lista; cada profe ve solo sus jornadas y liquidación; equipo accede a inventario, reservas y daños; coordinación puede recorrer todo. Intentá abrir una orden ajena desde otra cuenta y comprobar que no exponga datos. Revisá también lecturas y escrituras de la API con la sesión de cada rol: ocultar botones no prueba RLS.
2. **Consultas y sábado:** enviá colegio de 26, empresa de 14 y egresados de 12 (cantidad sintética de prueba). Verificá disponibilidad efectiva del sábado mediante una confirmación con reservas, no solamente por poder enviar la solicitud.
3. **Recursos finitos:** reservá primero las dos clases individuales de la mañana; poné 14 de los 28 trajes M a secar, sin registrar daños. El colegio debe usar integrantes con pesos y talles sintéticos que permitan comprobar disponibilidad sin alterar talles para forzar el resultado.
4. **Presupuesto y confirmación:** dos bloques de surf para 26, versión 2 por $1.144.000, aprobación del responsable, seña de $457.600; comprobar 52 reservas, cinco profes y dos guardavidas, sin ocupar a quienes ya atienden las clases individuales. Usá fechas futuras que respeten los plazos: no copies enero de un año ya vencido.
5. **Mar y reprogramación:** marcá mañana no apta por viento, verificá alerta, propuesta de otra fecha y revisión por otra cuenta autorizada. La seña debe conservarse, liberarse el turno anterior y reservarse el nuevo sin conflictos.
6. **Horas individuales y cierre:** los siete integrantes de cuadrilla cargan sus propias horas desde su acceso móvil; intentan y no pueden cargar las de otro. Equipo registra un traje roto, confirma devolución, coordinación cierra y verifica costos y liquidación quincenal. Secándose y averiado deben seguir siendo estados distintos.
7. **Persistencia:** recargá y abrí otra sesión autorizada: solicitudes, órdenes, reservas y movimientos deben seguir allí. Comprobá las filas correspondientes en Supabase, no solo la pantalla del primer navegador.
8. **Integridad:** verificar que dos órdenes simultáneas no consuman el último recurso dos veces, que un comando repetido no duplique movimientos, que una revisión vieja se rechace y que un fallo no deje reservas parciales. Estas pruebas conectadas deben usar cuentas sintéticas y comandos con identificadores controlados; los scripts PostgreSQL locales no son su reemplazo.
9. **Informes:** conciliá los movimientos, los siete importes de cuadrilla y las liquidaciones; comprobá que no se dupliquen costos ni se muestren ceros engañosos sin datos.

Antes o durante la prueba conectada, corré las pruebas automatizadas de la copia del proyecto:

```sh
bun run test -- --maxWorkers=2
```

Registrá resultados, cuentas/roles usados, fechas, identificadores de órdenes y comandos, capturas y errores, sin contraseñas ni claves privadas. Haber instalado el esquema no demuestra que la app conectada funcione: hasta aprobar este recorrido, Sudestada sigue siendo una implementación en verificación.

## 7. Volver a demo si la prueba conectada falla

En la copia local, quitá los valores efectivos de `VITE_SUPABASE_URL` y de ambas claves públicas de los archivos de entorno que estén activos, y reiniciá. En Lovable, retiralos por la vía de configuración admitida y comprobá la vista previa recompilada. Cerrar sesión no vuelve a demo; si solo cerrás sesión, la app sigue conectada al mismo proyecto.

Comprobá en `/auth` que volvió la opción de entrar a la demo. No borres la base ni los registros conectados para volver a demo. Los datos locales (`sudestada-demo-data-v4`) y los datos de Supabase son independientes: no se sincronizan automáticamente en ninguna dirección. No publiques durante este diagnóstico ni supongas que la desconexión del conector borra datos externos.

## Referencias

- [Lovable: conectar Supabase externo](https://docs.lovable.dev/integrations/supabase).
- [Lovable: variables públicas y secretos](https://docs.lovable.dev/features/secrets).
- [Supabase: obtener URL y clave pública desde Connect](https://supabase.com/docs/guides/getting-started/tutorials/with-nextjs) — solo referencia de configuración; Sudestada no usa Next.js ni su plantilla.
- [Supabase: acceso con contraseña](https://supabase.com/docs/guides/auth/passwords).
- [Supabase: creación administrativa y confirmación al crear cuentas](https://supabase.com/docs/reference/javascript/auth-admin-createuser).

Los archivos de referencia del proyecto son `database/schema.sql`, `.env.example`, `src/lib/supabase.ts`, `src/contexts/auth-context.tsx` y `src/lib/supabase-repository.ts`. Esta guía no ejecuta ninguno de sus pasos externos.
