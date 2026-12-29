# Sudestada — implementación

- [x] Definir arquitectura de los seis módulos y reglas por rol.
- [x] Construir diseño mobile first, navegación y acceso por rol.
- [x] Implementar propuestas, presupuesto y conversión a orden.
- [x] Implementar orden, mar, equipo, cuadrilla, integrantes, WhatsApp e ICS.
- [x] Implementar cobranzas, liquidaciones e informes.
- [x] Dejar esquema SQL, RLS y conexión a Supabase propio.
- [x] Probar reglas de negocio (una prueba por regla y caso de aceptación).
- [x] Probar recorrido principal y vistas mobile/desktop en navegador.
- [ ] Verificar contra un Supabase real (requiere URL, clave pública y usuarios del proyecto propio).

- [x] Aplicar las reglas cruzadas (turnos, mínimos, seña, mar, cancelación, cierre, liquidación quincenal) en pantallas y base de datos.
- [x] Incorporar el catálogo y la configuración inicial que subió el dueño.
- [x] Alcance reforzado: bitácora de comandos con revisiones consecutivas, cambios propuestos con creador y revisor distintos, y su semilla (6 comandos, 2 propuestas, 1 cierre, 1 ajuste sin aplicar).
- [x] Probar el esquema y el caso de aceptación contra un Postgres local.
- [x] Criterios de aceptación nuevos: auditar y completar atomicidad, idempotencia, proporciones, edades, mar, vencimientos, cierre, RLS e historial.
- [x] Probar concurrencia, rollback, comandos repetidos o modificados y revisiones desactualizadas.
- [x] Conciliar informes y CSV, incluidos indicadores sin datos aplicables.
- [x] Verificar a 360 px el sitio público, el portal del responsable y la jornada del profe, además del caso de dominio con reintento.
- [x] Aplicar tono en voseo para grupos, mensajes con acción sugerida y lectura operativa diferenciada para equipo y cuadrilla.

- [x] Asociar accesos a los cinco profes del colegio sin alterar las clases individuales reservadas.
- [x] Diferenciar material secándose de material averiado y probar su disponibilidad.
- [x] Repetir el recorrido móvil con la carga de horas desde cada acceso individual.
- [x] Comprobar solicitudes de colegio, empresa y egresados y cupo efectivo del sábado.
- [x] Ejecutar las 73 pruebas automatizadas y el caso integral, aceptación, atomicidad y concurrencia en PostgreSQL 17 aislado.
- [ ] Verificar el recorrido de la app conectada al proyecto propio con sesiones reales (espera conexión y cuentas sintéticas; la prueba PostgreSQL usa un reemplazo local de Auth).
- [x] Decidir dónde guardar los datos: esperar el Supabase propio, sin activar Lovable Cloud; mantener la demo con datos sintéticos.

- [x] Documentar la conexión futura al Supabase propio, separando preparación, activación, accesos sintéticos y verificación, sin activar Cloud ni salir de demo.

- [ ] Conectar el dominio existente de Sudestada (espera nombre exacto del dueño y confirmación en la tarjeta de conexión).
- [ ] Verificar o configurar la sincronización GitHub desde la interfaz de Lovable para el repositorio indicado por el dueño (espera confirmar el vínculo actual; el agente no puede consultar ni configurar Git sync).

- [x] Revisar el aviso «No hay ninguna copia de seguridad guardada para esta rama» al restaurar trabajo: el proyecto en Lovable está completo y no hay trabajo reemplazado que recuperar.
- [ ] Guardar GITHUB_REVIEW_TOKEN como clave secreta del proyecto (espera que el dueño lo cargue en el formulario seguro).
- [x] Preparar y comprobar pagos de facturas solo de prueba: aprobación, rechazo, reintento, acceso propio del responsable y saldo efectivo, sin cobros reales, claves API ni cambios en movimientos, reservas o confirmaciones (81 pruebas y recorrido a 360 px).
