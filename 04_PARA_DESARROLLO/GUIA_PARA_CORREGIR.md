# Guía para corregir los hallazgos abiertos

Versión revisada: commit `dbea6d7` (IT-01, 22/12/2026). El detalle y las evidencias están en `HALLAZGOS_ABIERTOS.md` y en el panel.

«Probado en una copia» significa que se aplicó ese cambio y la prueba automática pasó.

## Etapa 1: corregir ahora
OFF-HAL-038 no depende de encender las subidas: la descarga ya está activa y puede borrar lo escrito en el equipo.

### OFF-HAL-014 — En policlínicos SPA la ficha no tiene botón para guardar ni cerrar
**Bloqueante** · corrige: Interfaz
- **Hoy:** Con médico y con paramédico. La tarjeta anterior a «Antecedentes» sale vacía. Son dos fallas: id.vue no entrega medicAvailableForm a AttentionButtons (Cannot read properties of null, reading IsMedicAvailable) y la pregunta de médico disponible no se dibuja, porque la tarjeta solo muestra lo que va en su espacio body.
- **Cambio:** En pages/medicalcares/id.vue, agregar :medic-available-form="medicAvailableForm" a AttentionButtons. En medic-available-module.vue, poner el formulario dentro de <template #body>. Probado en una copia.
- **Verificar:** La ficha muestra la pregunta de médico disponible y el botón de guardar.

### OFF-HAL-012 — En policlínicos sin SAP la atención clínica no se puede cerrar
**Crítica** · corrige: Interfaz
- **Hoy:** La atención queda «Guardada» con «Descargar documentos» deshabilitado para médico, paramédico y administrador; a torre no le aparece el botón. Probado con derivación TENS, presencial, teléfono y video.
- **Cambio:** Confirmar si es intencional sin conexión. Si no lo es, habilitar el botón en attention-buttons.vue.
- **Verificar:** La atención pasa de «Guardada» a «Cerrada».

### OFF-HAL-015 — No se puede crear una prestación de Hipobaria
**Crítica** · corrige: Interfaz y Base de datos local
- **Hoy:** Con datos válidos muestra «Ocurrió un error». La app envía como número la saturación, la frecuencia cardíaca y el puntaje Lake Louise, y la base exige texto.
- **Cambio:** En create.vue, enviar como texto HypobaricEntranceOxygenSaturation, HypobaricEntranceHeartRate y HypobaricEntranceLakeLouisePoints. Corregir solo la saturación no alcanza. Revisar lo mismo en los controles de 24 y 48 horas. Probado en una copia.
- **Verificar:** La prestación se crea y permite los controles de 24 y 48 horas.

### OFF-HAL-016 — Un accidente con «Medio de Prueba» elegido no se crea
**Crítica** · corrige: Base de datos local
- **Hoy:** En accidentes de trabajo y de trayecto muestra «Ocurrió un error». El adaptador de la base falla al insertar esa relación (raw method is only for statements that return data). Sin medio de prueba, sí se crea.
- **Cambio:** En queryRaw de src/database/adapter.ts, si la instrucción preparada no devuelve filas (stmt.reader es false), ejecutar stmt.run(args) y responder con un resultado vacío. Probado en una copia.
- **Verificar:** Un accidente con medio de prueba se crea y conserva el dato.

```ts
const stmt = this.db.prepare(params.sql);
if (!stmt.reader) {
  stmt.run(normalizeGuids(argsToSqliteTypes(params.args)));
  return resolve(ok({ columnNames: [], columnTypes: [], rows: [], lastInsertId: undefined }));
}
const query = stmt.raw();
```

### OFF-HAL-017 — Un evento laboral con «Fecha ingreso trabajo» no se crea
**Crítica** · corrige: Interfaz
- **Hoy:** El campo entrega la fecha sin hora y la base la rechaza (Expected ISO-8601 DateTime). Visto en enfermedad profesional; los tres tipos usan el mismo campo. Con el campo vacío, sí se crea.
- **Cambio:** En create.vue, convertir JobStartDate a fecha con hora antes de enviarla. Probado en una copia.
- **Verificar:** El evento con fecha de ingreso se crea y la conserva.

### OFF-HAL-018 — En eventos laborales no se habilita «Enviar Documentos»
**Crítica** · corrige: Interfaz
- **Hoy:** Se adjuntaron todos los archivos pedidos y el botón siguió deshabilitado. Los botones de DIAT, DIEP, DAT y TAP no procesan el archivo elegido. Para llegar aquí se forzó el estado de la atención en la base local.
- **Cambio:** Agregar :on-change a los botones de DIAT, DIEP, DAT y TAP en reports-module.vue; las funciones ya existen (onDIATChange y las demás). Probado en una copia.
- **Verificar:** Al adjuntar todo, «Enviar Documentos» se habilita y cierra.

### OFF-HAL-021 — Un archivo adjunto a un paciente aparece en la ficha de otro
**Crítica** · corrige: Interfaz
- **Hoy:** El archivo subido en la ficha de Paciente Tres apareció en la de Paciente Dos y habilitó su envío. Para llegar aquí se forzó el estado de la atención en la base local.
- **Cambio:** En preloadForm de reports-module.vue, vaciar las listas y los identificadores de archivo al abrir una ficha. Probado en una copia.
- **Verificar:** Al abrir otra ficha, la lista de archivos está vacía.

### OFF-HAL-023 — El módulo de Torre de Control dice «guardado», pero no guarda nada
**Crítica** · corrige: Interfaz y Base de datos local
- **Hoy:** Se completaron los cuatro campos, apareció «Módulo Torre de control guardado» y al reabrir estaban vacíos; en la base tampoco quedaron.
- **Cambio:** En saveControlTowerForm (store/medicalCare.ts), guardar también en la base con update-medicalcare; hoy solo cambia la memoria. Probado en una copia.
- **Verificar:** Los datos siguen al reabrir la ficha.

### OFF-HAL-026 — El RIAC no se genera en eventos laborales
**Crítica** · corrige: Reportes
- **Hoy:** No se descarga ni avisa. Con horas de entrada y salida, PascalCase.ts convierte las fechas dentro de listas en objetos vacíos y el generador responde Invalid JSON Input. Para llegar aquí se forzó el estado de la atención en la base local.
- **Cambio:** En src/reports/utils/PascalCase.ts, devolver sin cambios las fechas, los textos y los números. Probado en una copia. Avisar además si el informe falla.
- **Verificar:** El RIAC de un evento laboral se descarga e incluye la jornada.

### OFF-HAL-027 — El RIAC sale sin los signos vitales guardados
**Crítica** · corrige: Base de datos local y Reportes
- **Hoy:** La base tenía los 11 valores y el PDF los muestra en blanco. La consulta no trae el nombre de cada signo, y la app y el generador usan nombres distintos y distinguen mayúsculas. Para llegar aquí se forzó el estado de la atención en la base local.
- **Cambio:** 1) En getByIdDetail, incluir VitalSign en MeasuringVitalSign. 2) En parseRiacCSVData, devolver las claves de RiacCSVData (hour, pa, fc…). 3) En Program.cs del generador, usar PropertyNameCaseInsensitive = true. Probado en una copia.
- **Verificar:** El PDF muestra los mismos valores que la ficha.

### OFF-HAL-030 — Los textos clínicos pasan sin protección por la consola del sistema
**Crítica** · corrige: Proceso principal (Electron)
- **Hoy:** Al generar un PDF, el texto se agrega a un comando. Un motivo con $HOME salió en el RIAC reemplazado por una ruta del equipo. Para llegar aquí se forzó el estado de la atención en la base local.
- **Cambio:** En src/reports/Report.ts, usar execFile en vez de exec y pasar el texto como argumento separado. Probado en una copia en Linux. En Windows conviene enviarlo por la entrada estándar, porque la línea de comandos tiene un largo máximo.
- **Verificar:** Un texto con $HOME, %PATH%, comillas y & sale igual en el PDF.

### OFF-HAL-038 — Al descargar, la app borra lo escrito en el equipo
**Crítica** · corrige: Sincronización
- **Hoy:** La descarga reemplaza la atención local con la del servidor sin comparar cuál es más reciente. Una atención descargada y luego completada quedó vacía y en «En proceso» 12 segundos después de reiniciar. Ocurre en la versión recibida, sin cambios en la sincronización.
- **Cambio:** Marcar las atenciones con cambios locales sin subir y saltarlas en startDownloadMedicalCares. Probado en una copia. No depende de encender las subidas: conviene corregirlo ahora.
- **Verificar:** Una atención completada en el equipo sigue igual después de reiniciar.

### OFF-HAL-001 — La verificación de tipos falla y detiene la creación del instalador de Windows
**Normal** · corrige: Proceso principal (Electron) y Interfaz
- **Hoy:** npm run build falla con 124 errores de tipos en el proceso principal y 1 en la interfaz. build:win ejecuta ese paso antes de empaquetar.
- **Cambio:** Corregir los errores de tipos.
- **Verificar:** npm run build termina sin errores.

### OFF-HAL-002 — La app migra la base en cada inicio aunque esté al día
**Normal** · corrige: Base de datos local
- **Hoy:** En 3 de 3 inicios se volvió a migrar. La consulta a _prisma_migrations falla al convertir las fechas (P2010) y se asume que falta migrar. Durante la migración se quita el cifrado y luego se repone.
- **Cambio:** Leer solo el nombre de la última migración, sin convertir fechas (src/database/context.ts).
- **Verificar:** El segundo inicio no migra ni cambia el cifrado.

### OFF-HAL-003 — Las herramientas de desarrollador se abren siempre
**Normal** · corrige: Proceso principal (Electron)
- **Hoy:** src/main/program.ts las abre también fuera del modo de desarrollo. Se vieron en cada inicio de la copia de prueba.
- **Cambio:** Abrirlas solo cuando is.dev sea verdadero.
- **Verificar:** La versión instalada no abre las herramientas.

### OFF-HAL-004 — El login viene con correo y contraseña precargados en el código
**Normal** · corrige: Interfaz
- **Hoy:** src/renderer/src/pages/auth/login.vue trae ambos campos con valor inicial. No se copiaron ni se usaron.
- **Cambio:** Dejar los campos vacíos y cambiar esa contraseña si la cuenta existe.
- **Verificar:** El login abre con los campos vacíos y el código no contiene la clave.

### OFF-HAL-005 — La consola registra los datos de cada consulta a la base
**Normal** · corrige: Base de datos local
- **Hoy:** src/database/adapter.ts imprime los parámetros y resultados de cada consulta.
- **Cambio:** Quitar esos registros o limitarlos a desarrollo sin datos de personas.
- **Verificar:** La consola no muestra valores de pacientes al crear una atención.

### OFF-HAL-007 — Un paciente creado desde «Nueva atención» no aparece en Administrar Pacientes
**Normal** · corrige: Interfaz y Base de datos local
- **Hoy:** El paciente se guarda sin policlínico ni rol, y la lista filtra por ambos.
- **Cambio:** Guardar el policlínico seleccionado y el rol de paciente al crearlo.
- **Verificar:** El paciente nuevo aparece en la lista.

### OFF-HAL-009 — Con una contraseña incorrecta no aparece ningún mensaje
**Normal** · corrige: Interfaz
- **Hoy:** El login vuelve a quedar igual; el error solo se ve en la consola.
- **Cambio:** Mostrar un aviso de correo o contraseña incorrectos.
- **Verificar:** Pasa la prueba automática [OFF-HAL-009].

### OFF-HAL-010 — Un botón de «Nueva atención» rellena el formulario con un paciente al azar
**Normal** · corrige: Interfaz
- **Hoy:** El botón está visible para todos y completa nombre, RUT y demás datos con valores generados.
- **Cambio:** Quitarlo o mostrarlo solo en desarrollo.
- **Verificar:** El botón no aparece en la versión instalada.

### OFF-HAL-013 — La derivación guardada se ve vacía y bloqueada, e impide cerrar
**Normal** · corrige: Interfaz
- **Hoy:** La base tiene la derivación, pero la ficha la muestra vacía, no deja editarla y la exige. Para llegar aquí se forzó el estado de la atención en la base local.
- **Cambio:** Cargar la derivación guardada en el formulario al abrir la ficha.
- **Verificar:** Al abrir la ficha se ve la derivación y se puede cerrar.

### OFF-HAL-022 — El RIAC adjunto figura como cargado, pero no se guarda
**Normal** · corrige: Interfaz y Base de datos local
- **Hoy:** Si la atención no se ha sincronizado, la base lo rechaza (MedicalCareId must not be null) y se pierde al reiniciar. Para llegar aquí se forzó el estado de la atención en la base local.
- **Cambio:** Usar medicalCareDetail.Id en vez de MedicalCareId en reports-module.vue.
- **Verificar:** El archivo sigue en la ficha después de reiniciar sin conexión.

### OFF-HAL-024 — «Profesional a cargo» y la teleconsulta se borran al guardar la atención
**Normal** · corrige: Interfaz
- **Hoy:** Ocurrió en 3 de 3 casos al usar «Guardar atención». No ocurre si antes se guarda el módulo y se reabre la ficha.
- **Cambio:** En saveDetailFields, no enviar los valores antiguos de esos campos.
- **Verificar:** Los datos se conservan después de «Guardar atención».

### OFF-HAL-025 — No se guardan el contacto con Torre, la hora de llamada ni la hora del accidente
**Normal** · corrige: Interfaz
- **Hoy:** El contacto y la hora de llamada quedan vacíos en la base; la hora del accidente queda 00:00. Por código, tampoco se guardan diagnóstico, sucursal ni casa matriz.
- **Cambio:** Agregar los campos a saveDetailFields y completar el pendiente de la hora en store/medicalCare.ts.
- **Verificar:** Los valores se ven al reabrir la ficha y en los informes.

### OFF-HAL-028 — La DIAT y la DIEP salen con datos faltantes o incorrectos
**Normal** · corrige: Base de datos local y Reportes
- **Hoy:** Faltan comuna, nacionalidad y pueblo originario; el teléfono del trabajador sale 0. Sin fecha de ingreso al trabajo se usa la de hoy y la antigüedad sale 0. Para llegar aquí se forzó el estado de la atención en la base local.
- **Cambio:** Traer esas relaciones en la consulta, corregir la lectura del teléfono y dejar en blanco lo que no se conoce.
- **Verificar:** Los PDF muestran los mismos datos del formulario.

### OFF-HAL-029 — El Reporte Empresa sale sin el número de documento del paciente
**Normal** · corrige: Reportes
- **Hoy:** La app envía el campo como Ic y el generador espera IC. Para llegar aquí se forzó el estado de la atención en la base local.
- **Cambio:** Se resuelve con el punto 3 de OFF-HAL-027 (PropertyNameCaseInsensitive = true en Program.cs). Falta comprobarlo.
- **Verificar:** El PDF muestra el número de documento.

### OFF-HAL-031 — El administrador no puede eliminar ni editar una atención
**Normal** · corrige: Interfaz
- **Hoy:** «Eliminar» pide confirmación, falla sin aviso y la atención sigue en la lista si aún no se sincroniza. «Editar» no hace nada, y el botón de edición de la ficha tampoco.
- **Cambio:** Usar el identificador local y mostrar el error cuando falle.
- **Verificar:** La atención se elimina y «Editar» abre la edición.

### OFF-HAL-032 — «Evaluación en terreno» y «Nutricional» no aparecen como opciones
**Normal** · corrige: Interfaz
- **Hoy:** El plan del proyecto los da por implementados, pero no se ofrecen en ningún policlínico probado. Habilitados en la copia de prueba, se crean.
- **Cambio:** Hacer reactiva la lista de tipos y agregar Nutricional a las prestaciones.
- **Verificar:** Terreno aparece en SAP y Nutricional entre las prestaciones.

### OFF-HAL-035 — Con el rol 11 de Torre de Control la app queda sin menú ni cierre de sesión
**Normal** · corrige: Interfaz y Backend (API)
- **Hoy:** El código usa el rol 10 y el catálogo de la app dice 11. Con 11 se ingresa sin usuario y, al reiniciar, no hay cómo salir.
- **Cambio:** Confirmar el número de rol y unificarlo; permitir siempre cerrar sesión.
- **Verificar:** La cuenta de torre entra con su nombre y puede salir.

### OFF-HAL-036 — Enfermería puede crear la atención, pero no completarla
**Normal** · corrige: Interfaz
- **Hoy:** Con el rol 6, los campos obligatorios aparecen bloqueados y «Guardar atención» los exige.
- **Cambio:** Definir los permisos del rol y ajustar los campos o la creación.
- **Verificar:** El rol completa la atención, o no se le ofrece crearla.

### OFF-HAL-037 — La fecha de nacimiento puede mostrarse un día antes
**Normal** · corrige: Interfaz y Backend (API)
- **Hoy:** Con 1990-01-01T00:00:00Z y hora de Chile, la ficha y el formulario muestran 31/12/1989.
- **Cambio:** Confirmar el formato y tratar el dato como fecha sin hora.
- **Verificar:** La ficha muestra 01/01/1990.

### OFF-HAL-042 — La descarga de atenciones queda incompleta
**Normal** · corrige: Sincronización
- **Hoy:** Con 14 atenciones en el servidor, el equipo descargó 10. El número de páginas se calcula con Math.round, que redondea 1,4 a 1; los pacientes usan Math.ceil. Pasa en la versión recibida.
- **Cambio:** Usar Math.ceil en startDownloadMedicalCares; revisar lo mismo en las admisiones.
- **Verificar:** Con 14 atenciones en el servidor, el equipo muestra 14.

### OFF-HAL-045 — La descarga falla cuando una atención existente trae signos vitales
**Normal** · corrige: Sincronización
- **Hoy:** La primera descarga funciona. La siguiente falla (Unknown argument connectOrCreate) y no se actualiza ninguna atención del grupo.
- **Cambio:** En la actualización, reemplazar set por borrar y crear los signos, o por upsert.
- **Verificar:** Reiniciar dos veces con signos en el servidor no da error.

### OFF-HAL-008 — La jornada laboral que aparece por defecto no se guarda
**Menor** · corrige: Interfaz
- **Hoy:** El formulario muestra 08:30 a 18:40, pero si no se modifica, la ficha dice «Sin datos».
- **Cambio:** Guardar el valor visible o dejar el campo vacío.
- **Verificar:** La ficha muestra la jornada del formulario.

### OFF-HAL-033 — Se muestran claves internas en vez de textos en español
**Menor** · corrige: Interfaz
- **Hoy:** Faltan unas 43 traducciones. Se ven, por ejemplo, reports.riac_upload, attributes.category y page.work.edit_attention.
- **Cambio:** Agregar las claves faltantes a locales/es.ts.
- **Verificar:** No se ven claves internas en las pantallas recorridas.

### OFF-HAL-034 — Se guardan dos tomas vacías de signos vitales por atención
**Menor** · corrige: Interfaz
- **Hoy:** Con una toma ingresada, la base queda con tres: una con valores y dos vacías.
- **Cambio:** Guardar solo las tomas con valores.
- **Verificar:** La base guarda una sola toma.

## Etapa 2: subidas al servidor
Quedan para cuando haya un ambiente de desarrollo. Mientras tanto, el servidor local de `03_TESTING/pruebas/simulador` permite probarlas sin tocar producción. No reproduce las reglas del servidor real.

### OFF-HAL-006 — Las cuatro subidas al servidor están apagadas
**Crítica** · corrige: Sincronización
- **Hoy:** Pacientes, atenciones, admisiones y archivos no se suben: cada función startUpload empieza con return true. En 2 minutos con conexión no salió ninguna. Es a propósito: el equipo las apagó porque todavía no tiene un ambiente de desarrollo para probarlas (commit baa547f).
- **Cambio:** Quitar el return true de las cuatro funciones después de resolver OFF-HAL-019 y OFF-HAL-020.
- **Verificar:** Al reconectar, lo creado sin conexión aparece en el servidor.

### OFF-HAL-019 — Lo que se completa después de la primera subida no llega al servidor
**Crítica** · corrige: Sincronización
- **Hoy:** La atención sube vacía a los segundos de crearla. Luego se completó y en 26 segundos no hubo otra subida: el servidor quedó «en proceso», sin motivo, examen ni signos. Probado en la copia con las subidas encendidas, contra un servidor simulado.
- **Cambio:** Marcar los cambios locales como pendientes y volver a subirlos, o subir solo al cerrar.
- **Verificar:** El servidor recibe los mismos datos que muestra el equipo.

### OFF-HAL-039 — Las atenciones sin médico asignado nunca suben
**Crítica** · corrige: Sincronización
- **Hoy:** La subida exige que la atención tenga un médico (MedicalUser). Una creada por paramédico quedó sin subir, aunque su admisión sí subió. Probado en la copia con las subidas encendidas.
- **Cambio:** Quitar MedicalUser de las condiciones de búsqueda en startUploadMedicalCares o incluir las que no tienen médico.
- **Verificar:** Una atención de paramédico llega al servidor.

### OFF-HAL-043 — Los archivos adjuntos nunca llegan al servidor
**Crítica** · corrige: Interfaz y Sincronización
- **Hoy:** Con la dirección configurada y la atención sincronizada, el archivo tampoco sube. Se guarda con el identificador del servidor y la subida lo busca con el del equipo: «No medicalcare found for file to sync». Probado en la copia con las subidas encendidas.
- **Cambio:** En reports-module.vue, usar medicalCareDetail.Id en vez de MedicalCareId. Conviene hacerlo ya, porque también corrige OFF-HAL-022 sin necesidad de servidor. Probado en una copia.
- **Verificar:** Un archivo adjunto aparece en el servidor.

### OFF-HAL-011 — Falta la dirección del servidor de archivos en la configuración
**Normal** · corrige: Sincronización
- **Hoy:** La subida de archivos usa MAIN_VITE_FILE_URL, que no está en .env.development ni en .env.example.
- **Cambio:** Agregar la variable a la configuración y documentarla.
- **Verificar:** Un archivo adjunto llega al servidor de prueba.

### OFF-HAL-020 — Un registro rechazado por el servidor bloquea toda la cola
**Normal** · corrige: Sincronización
- **Hoy:** Con respuestas 500 se reintentó 4 de 4 veces el mismo paciente y no se intentó con los siguientes. Probado en la copia con las subidas encendidas, contra un servidor simulado.
- **Cambio:** Contar los intentos y pasar al siguiente registro; avisar los que fallan.
- **Verificar:** Con un registro rechazado, los otros suben.

### OFF-HAL-040 — La atención y su admisión suben sin referencia entre sí
**Normal** · corrige: Sincronización y Backend (API)
- **Hoy:** El envío de la atención no incluye el identificador de la admisión, y el de la admisión tampoco el de la atención. Es igual en todas las ramas del código recibido. Probado en la copia con las subidas encendidas.
- **Cambio:** Enviar GeneralAdmissionId en MedicalCares/Add/Sync y confirmar que el servidor lo guarda.
- **Verificar:** En el servidor, la atención apunta a su admisión.

### OFF-HAL-041 — Si se pierde la respuesta del servidor, la atención se duplica
**Normal** · corrige: Sincronización y Backend (API)
- **Hoy:** El servidor guardó la atención y la conexión se cortó antes de responder. La app la envió de nuevo y quedaron dos. El envío no lleva un identificador propio para reconocerla. Probado en la copia con las subidas encendidas.
- **Cambio:** Enviar el Id local en cada registro y que el servidor lo use para no repetir.
- **Verificar:** Con la respuesta perdida, queda una sola atención.

### OFF-HAL-044 — Un paciente registrado sin conexión puede quedar repetido y detener la cola
**Normal** · corrige: Sincronización y Base de datos local
- **Hoy:** El paciente ya existía en el servidor. Al reabrir la app quedaron dos fichas con el mismo RUT, y la subida falla con UNIQUE constraint failed: User.UserId. Probado en la copia con las subidas encendidas.
- **Cambio:** Unir las fichas por documento al descargar y al recibir la respuesta.
- **Verificar:** Queda una ficha por RUT y la cola continúa.
