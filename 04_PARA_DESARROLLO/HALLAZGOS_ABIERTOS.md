# Hallazgos abiertos para corregir

Generado el 22/12/2026 desde `03_TESTING/datos` · última iteración **IT-01** (2026-12-22) sobre 0.1.2 · commit dbea6d7 · 45 hallazgos activos.

Un hallazgo que corrigen dos equipos aparece en los dos. Las evidencias están en `03_TESTING/evidencias/`; el detalle completo y el historial, en el panel (`index.html`, sección Hallazgos).

| Quién corrige | Hallazgos | IDs |
|---|---|---|
| Proceso principal (Electron) | 3 | OFF-HAL-030, OFF-HAL-003, OFF-HAL-001 |
| Base de datos local | 10 | OFF-HAL-015, OFF-HAL-016, OFF-HAL-023, OFF-HAL-027, OFF-HAL-005, OFF-HAL-022, OFF-HAL-028, OFF-HAL-002, OFF-HAL-007, OFF-HAL-044 |
| Sincronización | 12 | OFF-HAL-038, OFF-HAL-006, OFF-HAL-019, OFF-HAL-039, OFF-HAL-043, OFF-HAL-042, OFF-HAL-045, OFF-HAL-011, OFF-HAL-020, OFF-HAL-040, OFF-HAL-041, OFF-HAL-044 |
| Interfaz | 25 | OFF-HAL-014, OFF-HAL-012, OFF-HAL-015, OFF-HAL-017, OFF-HAL-018, OFF-HAL-021, OFF-HAL-023, OFF-HAL-043, OFF-HAL-004, OFF-HAL-010, OFF-HAL-013, OFF-HAL-022, OFF-HAL-024, OFF-HAL-025, OFF-HAL-001, OFF-HAL-007, OFF-HAL-009, OFF-HAL-031, OFF-HAL-032, OFF-HAL-035, OFF-HAL-036, OFF-HAL-037, OFF-HAL-033, OFF-HAL-008, OFF-HAL-034 |
| Reportes | 4 | OFF-HAL-026, OFF-HAL-027, OFF-HAL-028, OFF-HAL-029 |
| Backend (API) | 4 | OFF-HAL-035, OFF-HAL-037, OFF-HAL-040, OFF-HAL-041 |

## Proceso principal (Electron)

### OFF-HAL-030 · Los textos clínicos pasan sin protección por la consola del sistema

**Crítica** · prioridad Alta · Impacto por confirmar · módulo Reportes PDF · detectado en IT-01

- **Qué se observó:** Al generar un PDF, el texto se agrega a un comando. Un motivo con $HOME salió en el RIAC reemplazado por una ruta del equipo. Para llegar aquí se forzó el estado de la atención en la base local.
- **Por qué importa:** Altera lo que se escribió y podría permitir ejecutar comandos en el equipo. Se comprobó el reemplazo en Linux; no se intentó ejecutar comandos y falta probar Windows.
- **Qué hacer:** En src/reports/Report.ts, usar execFile en vez de exec y pasar el texto como argumento separado. Probado en una copia en Linux. En Windows conviene enviarlo por la entrada estándar, porque la línea de comandos tiene un largo máximo. Cierre: Un texto con $HOME, %PATH%, comillas y & sale igual en el PDF.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-030_textos_en_consola.txt`, `EV-IT01-PDF-04_riac_texto_alterado.pdf`, `EV-IT01-PDF-04_riac_texto_alterado.png`
- **Prueba automática:** `modulos/documentos.spec.ts:73` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-030"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-003 · Las herramientas de desarrollador se abren siempre

**Normal** · prioridad Alta · Impacto por confirmar · módulo Seguridad · detectado en IT-01

- **Qué se observó:** src/main/program.ts las abre también fuera del modo de desarrollo. Se vieron en cada inicio de la copia de prueba.
- **Por qué importa:** Quien use el equipo puede ver los datos en memoria y ejecutar código en la app. Falta confirmarlo en el instalador.
- **Qué hacer:** Abrirlas solo cuando is.dev sea verdadero. Cierre: La versión instalada no abre las herramientas.
- **Evidencias recientes:** `EV-IT01-SEGURIDAD-01_revision_inicio.txt`

### OFF-HAL-001 · La verificación de tipos falla y detiene la creación del instalador de Windows

**Normal** · prioridad Media · Confirmado · módulo Compilación · detectado en IT-01 · corrigen: Proceso principal (Electron) y Interfaz

- **Qué se observó:** npm run build falla con 124 errores de tipos en el proceso principal y 1 en la interfaz. build:win ejecuta ese paso antes de empaquetar.
- **Por qué importa:** Con este código no se puede generar el instalador con el comando del proyecto.
- **Qué hacer:** Corregir los errores de tipos. Cierre: npm run build termina sin errores.


## Base de datos local

### OFF-HAL-015 · No se puede crear una prestación de Hipobaria

**Crítica** · prioridad Alta · Confirmado · módulo Prestaciones · detectado en IT-01 · corrigen: Interfaz y Base de datos local

- **Qué se observó:** Con datos válidos muestra «Ocurrió un error». La app envía como número la saturación, la frecuencia cardíaca y el puntaje Lake Louise, y la base exige texto.
- **Por qué importa:** Esta prestación no se puede registrar de ninguna forma.
- **Qué hacer:** En create.vue, enviar como texto HypobaricEntranceOxygenSaturation, HypobaricEntranceHeartRate y HypobaricEntranceLakeLouisePoints. Corregir solo la saturación no alcanza. Revisar lo mismo en los controles de 24 y 48 horas. Probado en una copia. Cierre: La prestación se crea y permite los controles de 24 y 48 horas.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-015_hipobaria.txt`, `EV-IT01-HIPOBARIA-01_error_con_datos_validos.png`
- **Prueba automática:** `modulos/atenciones.spec.ts:26` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-015"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-016 · Un accidente con «Medio de Prueba» elegido no se crea

**Crítica** · prioridad Alta · Confirmado · módulo Evento laboral · detectado en IT-01

- **Qué se observó:** En accidentes de trabajo y de trayecto muestra «Ocurrió un error». El adaptador de la base falla al insertar esa relación (raw method is only for statements that return data). Sin medio de prueba, sí se crea.
- **Por qué importa:** Obliga a omitir un dato de la denuncia, y el mensaje no dice cuál campo falla.
- **Qué hacer:** En queryRaw de src/database/adapter.ts, si la instrucción preparada no devuelve filas (stmt.reader es false), ejecutar stmt.run(args) y responder con un resultado vacío. Probado en una copia. Cierre: Un accidente con medio de prueba se crea y conserva el dato.
- **Evidencias recientes:** `EV-IT01-LABORAL-01_medio_de_prueba_elegido.png`, `EV-IT01-LABORAL-02_error_al_crear.png`, `EV-IT01-BASE-01_medio_de_prueba_con_arreglo.png`
- **Prueba automática:** `modulos/atenciones.spec.ts:40` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-016"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-023 · El módulo de Torre de Control dice «guardado», pero no guarda nada

**Crítica** · prioridad Alta · Confirmado · módulo Torre de Control · detectado en IT-01 · corrigen: Interfaz y Base de datos local

- **Qué se observó:** Se completaron los cuatro campos, apareció «Módulo Torre de control guardado» y al reabrir estaban vacíos; en la base tampoco quedaron.
- **Por qué importa:** Se pierde lo que registra la torre y el aviso dice lo contrario.
- **Qué hacer:** En saveControlTowerForm (store/medicalCare.ts), guardar también en la base con update-medicalcare; hoy solo cambia la memoria. Probado en una copia. Cierre: Los datos siguen al reabrir la ficha.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-023_torre_no_guarda.txt`, `EV-IT01-TORRE-01_modulo_completo.png`, `EV-IT01-TORRE-02_vacio_al_reabrir.png`
- **Prueba automática:** `modulos/atenciones.spec.ts:62` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-023"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-027 · El RIAC sale sin los signos vitales guardados

**Crítica** · prioridad Alta · Confirmado · módulo Reportes PDF · detectado en IT-01 · corrigen: Base de datos local y Reportes

- **Qué se observó:** La base tenía los 11 valores y el PDF los muestra en blanco. La consulta no trae el nombre de cada signo, y la app y el generador usan nombres distintos y distinguen mayúsculas. Para llegar aquí se forzó el estado de la atención en la base local.
- **Por qué importa:** El documento clínico queda incompleto y nadie lo advierte.
- **Qué hacer:** 1) En getByIdDetail, incluir VitalSign en MeasuringVitalSign. 2) En parseRiacCSVData, devolver las claves de RiacCSVData (hour, pa, fc…). 3) En Program.cs del generador, usar PropertyNameCaseInsensitive = true. Probado en una copia. Cierre: El PDF muestra los mismos valores que la ficha.
- **Evidencias recientes:** `EV-IT01-PDF-01_ficha_con_signos_vitales.png`, `EV-IT01-PDF-02_riac_sin_signos_vitales.pdf`, `EV-IT01-PDF-02_riac_sin_signos_vitales.png`
- **Prueba automática:** `modulos/documentos.spec.ts:56` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-027"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-005 · La consola registra los datos de cada consulta a la base

**Normal** · prioridad Alta · Confirmado · módulo Seguridad · detectado en IT-01

- **Qué se observó:** src/database/adapter.ts imprime los parámetros y resultados de cada consulta.
- **Por qué importa:** Con pacientes reales, sus datos quedarían a la vista en la consola.
- **Qué hacer:** Quitar esos registros o limitarlos a desarrollo sin datos de personas. Cierre: La consola no muestra valores de pacientes al crear una atención.
- **Evidencias recientes:** `EV-IT01-SEGURIDAD-01_revision_inicio.txt`

### OFF-HAL-022 · El RIAC adjunto figura como cargado, pero no se guarda

**Normal** · prioridad Alta · Confirmado · módulo Documentos · detectado en IT-01 · corrigen: Interfaz y Base de datos local

- **Qué se observó:** Si la atención no se ha sincronizado, la base lo rechaza (MedicalCareId must not be null) y se pierde al reiniciar. Para llegar aquí se forzó el estado de la atención en la base local.
- **Por qué importa:** La persona cree que el documento quedó guardado.
- **Qué hacer:** Usar medicalCareDetail.Id en vez de MedicalCareId en reports-module.vue. Cierre: El archivo sigue en la ficha después de reiniciar sin conexión.
- **Evidencias recientes:** `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`

### OFF-HAL-028 · La DIAT y la DIEP salen con datos faltantes o incorrectos

**Normal** · prioridad Alta · Confirmado · módulo Reportes PDF · detectado en IT-01 · corrigen: Base de datos local y Reportes

- **Qué se observó:** Faltan comuna, nacionalidad y pueblo originario; el teléfono del trabajador sale 0. Sin fecha de ingreso al trabajo se usa la de hoy y la antigüedad sale 0. Para llegar aquí se forzó el estado de la atención en la base local.
- **Por qué importa:** Son denuncias formales y se entregarían con datos equivocados.
- **Qué hacer:** Traer esas relaciones en la consulta, corregir la lectura del teléfono y dejar en blanco lo que no se conoce. Cierre: Los PDF muestran los mismos datos del formulario.
- **Evidencias recientes:** `EV-IT01-PDF-03_diat_datos_faltantes.pdf`, `EV-IT01-PDF-03_diat_datos_faltantes.png`

### OFF-HAL-002 · La app migra la base en cada inicio aunque esté al día

**Normal** · prioridad Media · Confirmado · módulo Base local · detectado en IT-01

- **Qué se observó:** En 3 de 3 inicios se volvió a migrar. La consulta a _prisma_migrations falla al convertir las fechas (P2010) y se asume que falta migrar. Durante la migración se quita el cifrado y luego se repone.
- **Por qué importa:** Alarga cada inicio y deja la base sin cifrar por un momento; un corte en ese paso podría dañarla.
- **Qué hacer:** Leer solo el nombre de la última migración, sin convertir fechas (src/database/context.ts). Cierre: El segundo inicio no migra ni cambia el cifrado.

### OFF-HAL-007 · Un paciente creado desde «Nueva atención» no aparece en Administrar Pacientes

**Normal** · prioridad Media · Confirmado · módulo Pacientes · detectado en IT-01 · corrigen: Interfaz y Base de datos local

- **Qué se observó:** El paciente se guarda sin policlínico ni rol, y la lista filtra por ambos.
- **Por qué importa:** Quien atiende no puede encontrar ni editar al paciente que acaba de registrar.
- **Qué hacer:** Guardar el policlínico seleccionado y el rol de paciente al crearlo. Cierre: El paciente nuevo aparece en la lista.
- **Evidencias recientes:** `EV-IT01-OFFLINE-02_lista_sin_conexion.png`, `EV-IT01-SYNC-02_paciente_offline_no_aparece.png`

### OFF-HAL-044 · Un paciente registrado sin conexión puede quedar repetido y detener la cola

**Normal** · prioridad Baja · Impacto por confirmar · módulo Sincronización · detectado en IT-01 · corrigen: Sincronización y Base de datos local

- **Qué se observó:** El paciente ya existía en el servidor. Al reabrir la app quedaron dos fichas con el mismo RUT, y la subida falla con UNIQUE constraint failed: User.UserId. Probado en la copia con las subidas encendidas.
- **Por qué importa:** Se divide la información del paciente y no sube nada más. Depende de que el servidor real devuelva el paciente existente.
- **Qué hacer:** Unir las fichas por documento al descargar y al recibir la respuesta. Cierre: Queda una ficha por RUT y la cola continúa.
- **Evidencias recientes:** `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`


## Sincronización

### OFF-HAL-038 · Al descargar, la app borra lo escrito en el equipo

**Crítica** · prioridad Alta · Confirmado · módulo Sincronización · detectado en IT-01

- **Qué se observó:** La descarga reemplaza la atención local con la del servidor sin comparar cuál es más reciente. Una atención descargada y luego completada quedó vacía y en «En proceso» 12 segundos después de reiniciar. Ocurre en la versión recibida, sin cambios en la sincronización.
- **Por qué importa:** Se pierde información clínica sin aviso y no queda copia en ningún lado. Si el servidor omite los campos vacíos, el texto se conserva, pero el estado igual retrocede.
- **Qué hacer:** Marcar las atenciones con cambios locales sin subir y saltarlas en startDownloadMedicalCares. Probado en una copia. No depende de encender las subidas: conviene corregirlo ahora. Cierre: Una atención completada en el equipo sigue igual después de reiniciar.
- **Evidencias recientes:** `EV-IT01-DESCARGA-01_completada_antes_de_reiniciar.png`, `EV-IT01-DESCARGA-02_vacia_despues_de_reiniciar.png`, `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`
- **Prueba automática:** `modulos/descarga.spec.ts:6` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-038"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-006 · Las cuatro subidas al servidor están apagadas

**Crítica** · prioridad Baja · Confirmado · módulo Sincronización · detectado en IT-01

- **Qué se observó:** Pacientes, atenciones, admisiones y archivos no se suben: cada función startUpload empieza con return true. En 2 minutos con conexión no salió ninguna. Es a propósito: el equipo las apagó porque todavía no tiene un ambiente de desarrollo para probarlas (commit baa547f).
- **Por qué importa:** Lo registrado sin conexión se queda solo en el equipo y nunca llega al servidor.
- **Qué hacer:** Quitar el return true de las cuatro funciones después de resolver OFF-HAL-019 y OFF-HAL-020. Cierre: Al reconectar, lo creado sin conexión aparece en el servidor.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-006_subidas_apagadas.txt`, `EV-IT01-SYNC-01_atenciones_tras_reconectar.png`, `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`
- **Prueba automática:** `modulos/sincronizacion.spec.ts:7` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-006" -Sincronizacion` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-019 · Lo que se completa después de la primera subida no llega al servidor

**Crítica** · prioridad Baja · Impacto por confirmar · módulo Sincronización · detectado en IT-01

- **Qué se observó:** La atención sube vacía a los segundos de crearla. Luego se completó y en 26 segundos no hubo otra subida: el servidor quedó «en proceso», sin motivo, examen ni signos. Probado en la copia con las subidas encendidas, contra un servidor simulado.
- **Por qué importa:** La información clínica queda solo en el equipo, aunque la app diga que sincronizó, y puede borrarse al reiniciar (OFF-HAL-038). Falta comprobarlo con el servidor real.
- **Qué hacer:** Marcar los cambios locales como pendientes y volver a subirlos, o subir solo al cerrar. Cierre: El servidor recibe los mismos datos que muestra el equipo.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-019_cambios_no_suben.txt`, `EV-IT01-SYNC-03_atencion_subida_variante.png`, `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`
- **Prueba automática:** `modulos/sincronizacion.spec.ts:21` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-019" -Sincronizacion` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-039 · Las atenciones sin médico asignado nunca suben

**Crítica** · prioridad Baja · Confirmado · módulo Sincronización · detectado en IT-01

- **Qué se observó:** La subida exige que la atención tenga un médico (MedicalUser). Una creada por paramédico quedó sin subir, aunque su admisión sí subió. Probado en la copia con las subidas encendidas.
- **Por qué importa:** Lo que atienden paramédicos sin derivar a un médico quedaría solo en el equipo, sin aviso.
- **Qué hacer:** Quitar MedicalUser de las condiciones de búsqueda en startUploadMedicalCares o incluir las que no tienen médico. Cierre: Una atención de paramédico llega al servidor.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-039_sin_medico_no_sube.txt`, `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`
- **Prueba automática:** `modulos/sincronizacion.spec.ts:37` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-039" -Sincronizacion` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-043 · Los archivos adjuntos nunca llegan al servidor

**Crítica** · prioridad Baja · Confirmado · módulo Sincronización · detectado en IT-01 · corrigen: Interfaz y Sincronización

- **Qué se observó:** Con la dirección configurada y la atención sincronizada, el archivo tampoco sube. Se guarda con el identificador del servidor y la subida lo busca con el del equipo: «No medicalcare found for file to sync». Probado en la copia con las subidas encendidas.
- **Por qué importa:** Los documentos firmados quedarían solo en el equipo. Agregar la dirección (OFF-HAL-011) no basta.
- **Qué hacer:** En reports-module.vue, usar medicalCareDetail.Id en vez de MedicalCareId. Conviene hacerlo ya, porque también corrige OFF-HAL-022 sin necesidad de servidor. Probado en una copia. Cierre: Un archivo adjunto aparece en el servidor.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-043_archivos_no_suben.txt`, `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`
- **Prueba automática:** `modulos/sincronizacion.spec.ts:48` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-043" -Sincronizacion` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-042 · La descarga de atenciones queda incompleta

**Normal** · prioridad Alta · Confirmado · módulo Sincronización · detectado en IT-01

- **Qué se observó:** Con 14 atenciones en el servidor, el equipo descargó 10. El número de páginas se calcula con Math.round, que redondea 1,4 a 1; los pacientes usan Math.ceil. Pasa en la versión recibida.
- **Por qué importa:** Faltan hasta cuatro atenciones en el equipo y nadie lo advierte.
- **Qué hacer:** Usar Math.ceil en startDownloadMedicalCares; revisar lo mismo en las admisiones. Cierre: Con 14 atenciones en el servidor, el equipo muestra 14.
- **Evidencias recientes:** `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`

### OFF-HAL-045 · La descarga falla cuando una atención existente trae signos vitales

**Normal** · prioridad Media · Impacto por confirmar · módulo Sincronización · detectado en IT-01

- **Qué se observó:** La primera descarga funciona. La siguiente falla (Unknown argument connectOrCreate) y no se actualiza ninguna atención del grupo.
- **Por qué importa:** Los equipos dejarían de recibir novedades. Depende de que el servidor real envíe los signos en la descarga.
- **Qué hacer:** En la actualización, reemplazar set por borrar y crear los signos, o por upsert. Cierre: Reiniciar dos veces con signos en el servidor no da error.
- **Evidencias recientes:** `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`

### OFF-HAL-011 · Falta la dirección del servidor de archivos en la configuración

**Normal** · prioridad Baja · Confirmado · módulo Sincronización · detectado en IT-01

- **Qué se observó:** La subida de archivos usa MAIN_VITE_FILE_URL, que no está en .env.development ni en .env.example.
- **Por qué importa:** Aunque se enciendan las subidas, los archivos no saldrían.
- **Qué hacer:** Agregar la variable a la configuración y documentarla. Cierre: Un archivo adjunto llega al servidor de prueba.
- **Evidencias recientes:** `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`

### OFF-HAL-020 · Un registro rechazado por el servidor bloquea toda la cola

**Normal** · prioridad Baja · Impacto por confirmar · módulo Sincronización · detectado en IT-01

- **Qué se observó:** Con respuestas 500 se reintentó 4 de 4 veces el mismo paciente y no se intentó con los siguientes. Probado en la copia con las subidas encendidas, contra un servidor simulado.
- **Por qué importa:** Un solo dato con problemas puede detener la subida de todos los demás.
- **Qué hacer:** Contar los intentos y pasar al siguiente registro; avisar los que fallan. Cierre: Con un registro rechazado, los otros suben.
- **Evidencias recientes:** `EV-IT01-SYNC-05_cola_detenida.png`, `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`

### OFF-HAL-040 · La atención y su admisión suben sin referencia entre sí

**Normal** · prioridad Baja · Impacto por confirmar · módulo Sincronización · detectado en IT-01 · corrigen: Sincronización y Backend (API)

- **Qué se observó:** El envío de la atención no incluye el identificador de la admisión, y el de la admisión tampoco el de la atención. Es igual en todas las ramas del código recibido. Probado en la copia con las subidas encendidas.
- **Por qué importa:** El servidor no tendría cómo saber qué admisión corresponde a cada atención. Falta confirmar si el servidor real las une de otra forma.
- **Qué hacer:** Enviar GeneralAdmissionId en MedicalCares/Add/Sync y confirmar que el servidor lo guarda. Cierre: En el servidor, la atención apunta a su admisión.
- **Evidencias recientes:** `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`

### OFF-HAL-041 · Si se pierde la respuesta del servidor, la atención se duplica

**Normal** · prioridad Baja · Impacto por confirmar · módulo Sincronización · detectado en IT-01 · corrigen: Sincronización y Backend (API)

- **Qué se observó:** El servidor guardó la atención y la conexión se cortó antes de responder. La app la envió de nuevo y quedaron dos. El envío no lleva un identificador propio para reconocerla. Probado en la copia con las subidas encendidas.
- **Por qué importa:** Los cortes son lo habitual en una app para trabajar sin conexión. Falta saber si el servidor real detecta repetidos.
- **Qué hacer:** Enviar el Id local en cada registro y que el servidor lo use para no repetir. Cierre: Con la respuesta perdida, queda una sola atención.
- **Evidencias recientes:** `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`

### OFF-HAL-044 · Un paciente registrado sin conexión puede quedar repetido y detener la cola

**Normal** · prioridad Baja · Impacto por confirmar · módulo Sincronización · detectado en IT-01 · corrigen: Sincronización y Base de datos local

- **Qué se observó:** El paciente ya existía en el servidor. Al reabrir la app quedaron dos fichas con el mismo RUT, y la subida falla con UNIQUE constraint failed: User.UserId. Probado en la copia con las subidas encendidas.
- **Por qué importa:** Se divide la información del paciente y no sube nada más. Depende de que el servidor real devuelva el paciente existente.
- **Qué hacer:** Unir las fichas por documento al descargar y al recibir la respuesta. Cierre: Queda una ficha por RUT y la cola continúa.
- **Evidencias recientes:** `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`


## Interfaz

### OFF-HAL-014 · En policlínicos SPA la ficha no tiene botón para guardar ni cerrar

**Bloqueante** · prioridad Alta · Confirmado · módulo SPA · detectado en IT-01

- **Qué se observó:** Con médico y con paramédico. La tarjeta anterior a «Antecedentes» sale vacía. Son dos fallas: id.vue no entrega medicAvailableForm a AttentionButtons (Cannot read properties of null, reading IsMedicAvailable) y la pregunta de médico disponible no se dibuja, porque la tarjeta solo muestra lo que va en su espacio body.
- **Por qué importa:** En estos policlínicos la atención se crea, pero no se puede terminar.
- **Qué hacer:** En pages/medicalcares/id.vue, agregar :medic-available-form="medicAvailableForm" a AttentionButtons. En medic-available-module.vue, poner el formulario dentro de <template #body>. Probado en una copia. Cierre: La ficha muestra la pregunta de médico disponible y el botón de guardar.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-014_spa_sin_boton.txt`, `EV-IT01-SPA-01_sin_boton_de_cierre.png`
- **Prueba automática:** `modulos/atenciones.spec.ts:16` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-014"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-012 · En policlínicos sin SAP la atención clínica no se puede cerrar

**Crítica** · prioridad Alta · Impacto por confirmar · módulo Cierre de atención · detectado en IT-01

- **Qué se observó:** La atención queda «Guardada» con «Descargar documentos» deshabilitado para médico, paramédico y administrador; a torre no le aparece el botón. Probado con derivación TENS, presencial, teléfono y video.
- **Por qué importa:** Sin este paso no se descargan ni envían los documentos y la atención queda abierta. El código lo bloquea para todos; falta saber si es intencional.
- **Qué hacer:** Confirmar si es intencional sin conexión. Si no lo es, habilitar el botón en attention-buttons.vue. Cierre: La atención pasa de «Guardada» a «Cerrada».
- **Evidencias recientes:** `EV-IT01-OFF-HAL-012_cierre_sin_sap.txt`, `EV-IT01-CIERRE-01_medico_no_puede_descargar_documentos.png`, `EV-IT01-CIERRE-02_admin_no_puede_descargar_documentos.png`
- **Prueba automática:** `modulos/atenciones.spec.ts:3` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-012"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-015 · No se puede crear una prestación de Hipobaria

**Crítica** · prioridad Alta · Confirmado · módulo Prestaciones · detectado en IT-01 · corrigen: Interfaz y Base de datos local

- **Qué se observó:** Con datos válidos muestra «Ocurrió un error». La app envía como número la saturación, la frecuencia cardíaca y el puntaje Lake Louise, y la base exige texto.
- **Por qué importa:** Esta prestación no se puede registrar de ninguna forma.
- **Qué hacer:** En create.vue, enviar como texto HypobaricEntranceOxygenSaturation, HypobaricEntranceHeartRate y HypobaricEntranceLakeLouisePoints. Corregir solo la saturación no alcanza. Revisar lo mismo en los controles de 24 y 48 horas. Probado en una copia. Cierre: La prestación se crea y permite los controles de 24 y 48 horas.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-015_hipobaria.txt`, `EV-IT01-HIPOBARIA-01_error_con_datos_validos.png`
- **Prueba automática:** `modulos/atenciones.spec.ts:26` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-015"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-017 · Un evento laboral con «Fecha ingreso trabajo» no se crea

**Crítica** · prioridad Alta · Confirmado · módulo Evento laboral · detectado en IT-01

- **Qué se observó:** El campo entrega la fecha sin hora y la base la rechaza (Expected ISO-8601 DateTime). Visto en enfermedad profesional; los tres tipos usan el mismo campo. Con el campo vacío, sí se crea.
- **Por qué importa:** Obliga a omitir un dato que aparece en la DIAT y la DIEP, y el mensaje no dice cuál campo falla.
- **Qué hacer:** En create.vue, convertir JobStartDate a fecha con hora antes de enviarla. Probado en una copia. Cierre: El evento con fecha de ingreso se crea y la conserva.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-017_fecha_ingreso.txt`
- **Prueba automática:** `modulos/atenciones.spec.ts:51` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-017"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-018 · En eventos laborales no se habilita «Enviar Documentos»

**Crítica** · prioridad Alta · Impacto por confirmar · módulo Documentos · detectado en IT-01

- **Qué se observó:** Se adjuntaron todos los archivos pedidos y el botón siguió deshabilitado. Los botones de DIAT, DIEP, DAT y TAP no procesan el archivo elegido. Para llegar aquí se forzó el estado de la atención en la base local.
- **Por qué importa:** Un accidente laboral no se podría completar aunque se resuelva el cierre.
- **Qué hacer:** Agregar :on-change a los botones de DIAT, DIEP, DAT y TAP en reports-module.vue; las funciones ya existen (onDIATChange y las demás). Probado en una copia. Cierre: Al adjuntar todo, «Enviar Documentos» se habilita y cierra.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-018_documentos_laborales.txt`, `EV-IT01-ARCHIVO-02_diat_adjunta_envio_deshabilitado.png`
- **Prueba automática:** `modulos/documentos.spec.ts:5` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-018"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-021 · Un archivo adjunto a un paciente aparece en la ficha de otro

**Crítica** · prioridad Alta · Confirmado · módulo Documentos · detectado en IT-01

- **Qué se observó:** El archivo subido en la ficha de Paciente Tres apareció en la de Paciente Dos y habilitó su envío. Para llegar aquí se forzó el estado de la atención en la base local.
- **Por qué importa:** Mezcla documentos clínicos de dos personas y expone datos de salud.
- **Qué hacer:** En preloadForm de reports-module.vue, vaciar las listas y los identificadores de archivo al abrir una ficha. Probado en una copia. Cierre: Al abrir otra ficha, la lista de archivos está vacía.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-021_archivo_otro_paciente.txt`, `EV-IT01-ARCHIVO-01_archivo_en_ficha_de_otro_paciente.png`
- **Prueba automática:** `modulos/documentos.spec.ts:20` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-021"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-023 · El módulo de Torre de Control dice «guardado», pero no guarda nada

**Crítica** · prioridad Alta · Confirmado · módulo Torre de Control · detectado en IT-01 · corrigen: Interfaz y Base de datos local

- **Qué se observó:** Se completaron los cuatro campos, apareció «Módulo Torre de control guardado» y al reabrir estaban vacíos; en la base tampoco quedaron.
- **Por qué importa:** Se pierde lo que registra la torre y el aviso dice lo contrario.
- **Qué hacer:** En saveControlTowerForm (store/medicalCare.ts), guardar también en la base con update-medicalcare; hoy solo cambia la memoria. Probado en una copia. Cierre: Los datos siguen al reabrir la ficha.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-023_torre_no_guarda.txt`, `EV-IT01-TORRE-01_modulo_completo.png`, `EV-IT01-TORRE-02_vacio_al_reabrir.png`
- **Prueba automática:** `modulos/atenciones.spec.ts:62` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-023"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-043 · Los archivos adjuntos nunca llegan al servidor

**Crítica** · prioridad Baja · Confirmado · módulo Sincronización · detectado en IT-01 · corrigen: Interfaz y Sincronización

- **Qué se observó:** Con la dirección configurada y la atención sincronizada, el archivo tampoco sube. Se guarda con el identificador del servidor y la subida lo busca con el del equipo: «No medicalcare found for file to sync». Probado en la copia con las subidas encendidas.
- **Por qué importa:** Los documentos firmados quedarían solo en el equipo. Agregar la dirección (OFF-HAL-011) no basta.
- **Qué hacer:** En reports-module.vue, usar medicalCareDetail.Id en vez de MedicalCareId. Conviene hacerlo ya, porque también corrige OFF-HAL-022 sin necesidad de servidor. Probado en una copia. Cierre: Un archivo adjunto aparece en el servidor.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-043_archivos_no_suben.txt`, `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`
- **Prueba automática:** `modulos/sincronizacion.spec.ts:48` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-043" -Sincronizacion` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-004 · El login viene con correo y contraseña precargados en el código

**Normal** · prioridad Alta · Impacto por confirmar · módulo Seguridad · detectado en IT-01

- **Qué se observó:** src/renderer/src/pages/auth/login.vue trae ambos campos con valor inicial. No se copiaron ni se usaron.
- **Por qué importa:** Cualquiera con la app o el código obtiene esas credenciales. Falta saber si siguen vigentes; relacionado con HAL-010 de la online.
- **Qué hacer:** Dejar los campos vacíos y cambiar esa contraseña si la cuenta existe. Cierre: El login abre con los campos vacíos y el código no contiene la clave.
- **Evidencias recientes:** `EV-IT01-SEGURIDAD-01_revision_inicio.txt`

### OFF-HAL-010 · Un botón de «Nueva atención» rellena el formulario con un paciente al azar

**Normal** · prioridad Alta · Confirmado · módulo Atenciones · detectado en IT-01

- **Qué se observó:** El botón está visible para todos y completa nombre, RUT y demás datos con valores generados.
- **Por qué importa:** Un clic por error puede registrar una atención a un paciente inexistente.
- **Qué hacer:** Quitarlo o mostrarlo solo en desarrollo. Cierre: El botón no aparece en la versión instalada.
- **Evidencias recientes:** `EV-IT01-ATENCION-02_boton_rellena_paciente_al_azar.png`

### OFF-HAL-013 · La derivación guardada se ve vacía y bloqueada, e impide cerrar

**Normal** · prioridad Alta · Impacto por confirmar · módulo Cierre de atención · detectado en IT-01

- **Qué se observó:** La base tiene la derivación, pero la ficha la muestra vacía, no deja editarla y la exige. Para llegar aquí se forzó el estado de la atención en la base local.
- **Por qué importa:** Aunque se resuelva OFF-HAL-012, el cierre podría seguir detenido aquí.
- **Qué hacer:** Cargar la derivación guardada en el formulario al abrir la ficha. Cierre: Al abrir la ficha se ve la derivación y se puede cerrar.
- **Evidencias recientes:** `EV-IT01-CIERRE-03_estado6_forzado_no_cierra.png`

### OFF-HAL-022 · El RIAC adjunto figura como cargado, pero no se guarda

**Normal** · prioridad Alta · Confirmado · módulo Documentos · detectado en IT-01 · corrigen: Interfaz y Base de datos local

- **Qué se observó:** Si la atención no se ha sincronizado, la base lo rechaza (MedicalCareId must not be null) y se pierde al reiniciar. Para llegar aquí se forzó el estado de la atención en la base local.
- **Por qué importa:** La persona cree que el documento quedó guardado.
- **Qué hacer:** Usar medicalCareDetail.Id en vez de MedicalCareId en reports-module.vue. Cierre: El archivo sigue en la ficha después de reiniciar sin conexión.
- **Evidencias recientes:** `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`

### OFF-HAL-024 · «Profesional a cargo» y la teleconsulta se borran al guardar la atención

**Normal** · prioridad Alta · Confirmado · módulo Atenciones · detectado en IT-01

- **Qué se observó:** Ocurrió en 3 de 3 casos al usar «Guardar atención». No ocurre si antes se guarda el módulo y se reabre la ficha.
- **Por qué importa:** Se pierde quién quedó a cargo del paciente.
- **Qué hacer:** En saveDetailFields, no enviar los valores antiguos de esos campos. Cierre: Los datos se conservan después de «Guardar atención».

### OFF-HAL-025 · No se guardan el contacto con Torre, la hora de llamada ni la hora del accidente

**Normal** · prioridad Alta · Confirmado · módulo Atenciones · detectado en IT-01

- **Qué se observó:** El contacto y la hora de llamada quedan vacíos en la base; la hora del accidente queda 00:00. Por código, tampoco se guardan diagnóstico, sucursal ni casa matriz.
- **Por qué importa:** Son datos que pasan a los informes; la DIAT sale con hora 00:00.
- **Qué hacer:** Agregar los campos a saveDetailFields y completar el pendiente de la hora en store/medicalCare.ts. Cierre: Los valores se ven al reabrir la ficha y en los informes.
- **Evidencias recientes:** `EV-IT01-PDF-03_diat_datos_faltantes.pdf`, `EV-IT01-PDF-03_diat_datos_faltantes.png`

### OFF-HAL-001 · La verificación de tipos falla y detiene la creación del instalador de Windows

**Normal** · prioridad Media · Confirmado · módulo Compilación · detectado en IT-01 · corrigen: Proceso principal (Electron) y Interfaz

- **Qué se observó:** npm run build falla con 124 errores de tipos en el proceso principal y 1 en la interfaz. build:win ejecuta ese paso antes de empaquetar.
- **Por qué importa:** Con este código no se puede generar el instalador con el comando del proyecto.
- **Qué hacer:** Corregir los errores de tipos. Cierre: npm run build termina sin errores.

### OFF-HAL-007 · Un paciente creado desde «Nueva atención» no aparece en Administrar Pacientes

**Normal** · prioridad Media · Confirmado · módulo Pacientes · detectado en IT-01 · corrigen: Interfaz y Base de datos local

- **Qué se observó:** El paciente se guarda sin policlínico ni rol, y la lista filtra por ambos.
- **Por qué importa:** Quien atiende no puede encontrar ni editar al paciente que acaba de registrar.
- **Qué hacer:** Guardar el policlínico seleccionado y el rol de paciente al crearlo. Cierre: El paciente nuevo aparece en la lista.
- **Evidencias recientes:** `EV-IT01-OFFLINE-02_lista_sin_conexion.png`, `EV-IT01-SYNC-02_paciente_offline_no_aparece.png`

### OFF-HAL-009 · Con una contraseña incorrecta no aparece ningún mensaje

**Normal** · prioridad Media · Confirmado · módulo Login · detectado en IT-01

- **Qué se observó:** El login vuelve a quedar igual; el error solo se ve en la consola.
- **Por qué importa:** La persona no sabe si se equivocó o si la app falló.
- **Qué hacer:** Mostrar un aviso de correo o contraseña incorrectos. Cierre: Pasa la prueba automática [OFF-HAL-009].
- **Evidencias recientes:** `EV-IT01-LOGIN-02_clave_incorrecta_sin_mensaje.png`
- **Prueba automática:** `modulos/acceso.spec.ts:10` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-009"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-031 · El administrador no puede eliminar ni editar una atención

**Normal** · prioridad Media · Confirmado · módulo Atenciones · detectado en IT-01

- **Qué se observó:** «Eliminar» pide confirmación, falla sin aviso y la atención sigue en la lista si aún no se sincroniza. «Editar» no hace nada, y el botón de edición de la ficha tampoco.
- **Por qué importa:** Tres botones visibles no cumplen su función.
- **Qué hacer:** Usar el identificador local y mostrar el error cuando falle. Cierre: La atención se elimina y «Editar» abre la edición.
- **Evidencias recientes:** `EV-IT01-ADMIN-01_confirmar_eliminar.png`, `EV-IT01-ADMIN-02_tras_eliminar_sin_aviso.png`

### OFF-HAL-032 · «Evaluación en terreno» y «Nutricional» no aparecen como opciones

**Normal** · prioridad Media · Confirmado · módulo Atenciones · detectado en IT-01

- **Qué se observó:** El plan del proyecto los da por implementados, pero no se ofrecen en ningún policlínico probado. Habilitados en la copia de prueba, se crean.
- **Por qué importa:** No se puede llegar a dos funciones ya construidas.
- **Qué hacer:** Hacer reactiva la lista de tipos y agregar Nutricional a las prestaciones. Cierre: Terreno aparece en SAP y Nutricional entre las prestaciones.
- **Evidencias recientes:** `EV-IT01-TERRENO-01_ficha_variante.png`, `EV-IT01-NUTRICIONAL-01_ficha_variante.png`

### OFF-HAL-035 · Con el rol 11 de Torre de Control la app queda sin menú ni cierre de sesión

**Normal** · prioridad Media · Impacto por confirmar · módulo Roles · detectado en IT-01 · corrigen: Interfaz y Backend (API)

- **Qué se observó:** El código usa el rol 10 y el catálogo de la app dice 11. Con 11 se ingresa sin usuario y, al reiniciar, no hay cómo salir.
- **Por qué importa:** Si el servidor envía 11, la torre no podría trabajar sin conexión. Falta saber qué número envía.
- **Qué hacer:** Confirmar el número de rol y unificarlo; permitir siempre cerrar sesión. Cierre: La cuenta de torre entra con su nombre y puede salir.
- **Evidencias recientes:** `EV-IT01-ROL-01_rol11_sin_menu.png`

### OFF-HAL-036 · Enfermería puede crear la atención, pero no completarla

**Normal** · prioridad Media · Impacto por confirmar · módulo Roles · detectado en IT-01

- **Qué se observó:** Con el rol 6, los campos obligatorios aparecen bloqueados y «Guardar atención» los exige.
- **Por qué importa:** La atención queda a medias. Falta definir qué puede hacer este rol sin conexión.
- **Qué hacer:** Definir los permisos del rol y ajustar los campos o la creación. Cierre: El rol completa la atención, o no se le ofrece crearla.

### OFF-HAL-037 · La fecha de nacimiento puede mostrarse un día antes

**Normal** · prioridad Media · Impacto por confirmar · módulo Pacientes · detectado en IT-01 · corrigen: Interfaz y Backend (API)

- **Qué se observó:** Con 1990-01-01T00:00:00Z y hora de Chile, la ficha y el formulario muestran 31/12/1989.
- **Por qué importa:** Se identificaría mal al paciente. Depende del formato que envíe el servidor real.
- **Qué hacer:** Confirmar el formato y tratar el dato como fecha sin hora. Cierre: La ficha muestra 01/01/1990.
- **Evidencias recientes:** `EV-IT01-SYNC-03_atencion_subida_variante.png`

### OFF-HAL-033 · Se muestran claves internas en vez de textos en español

**Menor** · prioridad Media · Confirmado · módulo Idioma · detectado en IT-01

- **Qué se observó:** Faltan unas 43 traducciones. Se ven, por ejemplo, reports.riac_upload, attributes.category y page.work.edit_attention.
- **Por qué importa:** Hay botones y campos que no se entienden.
- **Qué hacer:** Agregar las claves faltantes a locales/es.ts. Cierre: No se ven claves internas en las pantallas recorridas.
- **Evidencias recientes:** `EV-IT01-ARCHIVO-02_diat_adjunta_envio_deshabilitado.png`, `EV-IT01-TORRE-01_modulo_completo.png`

### OFF-HAL-008 · La jornada laboral que aparece por defecto no se guarda

**Menor** · prioridad Baja · Confirmado · módulo Atenciones · detectado en IT-01

- **Qué se observó:** El formulario muestra 08:30 a 18:40, pero si no se modifica, la ficha dice «Sin datos».
- **Por qué importa:** La persona cree haber registrado un dato que no quedó.
- **Qué hacer:** Guardar el valor visible o dejar el campo vacío. Cierre: La ficha muestra la jornada del formulario.
- **Evidencias recientes:** `EV-IT01-ATENCION-03_formulario_con_jornada.png`, `EV-IT01-ATENCION-04_ficha_jornada_sin_datos.png`

### OFF-HAL-034 · Se guardan dos tomas vacías de signos vitales por atención

**Menor** · prioridad Baja · Confirmado · módulo Signos vitales · detectado en IT-01

- **Qué se observó:** Con una toma ingresada, la base queda con tres: una con valores y dos vacías.
- **Por qué importa:** Ensucia los datos y puede confundir a los informes.
- **Qué hacer:** Guardar solo las tomas con valores. Cierre: La base guarda una sola toma.


## Reportes

### OFF-HAL-026 · El RIAC no se genera en eventos laborales

**Crítica** · prioridad Alta · Confirmado · módulo Reportes PDF · detectado en IT-01

- **Qué se observó:** No se descarga ni avisa. Con horas de entrada y salida, PascalCase.ts convierte las fechas dentro de listas en objetos vacíos y el generador responde Invalid JSON Input. Para llegar aquí se forzó el estado de la atención en la base local.
- **Por qué importa:** El registro principal de la atención no se puede obtener en trabajo, trayecto ni enfermedad profesional.
- **Qué hacer:** En src/reports/utils/PascalCase.ts, devolver sin cambios las fechas, los textos y los números. Probado en una copia. Avisar además si el informe falla. Cierre: El RIAC de un evento laboral se descarga e incluye la jornada.
- **Evidencias recientes:** `EV-IT01-OFF-HAL-026_riac_laboral.txt`
- **Prueba automática:** `modulos/documentos.spec.ts:40` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-026"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-027 · El RIAC sale sin los signos vitales guardados

**Crítica** · prioridad Alta · Confirmado · módulo Reportes PDF · detectado en IT-01 · corrigen: Base de datos local y Reportes

- **Qué se observó:** La base tenía los 11 valores y el PDF los muestra en blanco. La consulta no trae el nombre de cada signo, y la app y el generador usan nombres distintos y distinguen mayúsculas. Para llegar aquí se forzó el estado de la atención en la base local.
- **Por qué importa:** El documento clínico queda incompleto y nadie lo advierte.
- **Qué hacer:** 1) En getByIdDetail, incluir VitalSign en MeasuringVitalSign. 2) En parseRiacCSVData, devolver las claves de RiacCSVData (hour, pa, fc…). 3) En Program.cs del generador, usar PropertyNameCaseInsensitive = true. Probado en una copia. Cierre: El PDF muestra los mismos valores que la ficha.
- **Evidencias recientes:** `EV-IT01-PDF-01_ficha_con_signos_vitales.png`, `EV-IT01-PDF-02_riac_sin_signos_vitales.pdf`, `EV-IT01-PDF-02_riac_sin_signos_vitales.png`
- **Prueba automática:** `modulos/documentos.spec.ts:56` — Falla en IT-01. Para repetirla: `powershell -ExecutionPolicy Bypass -File .\ejecutar_pruebas.ps1 -Solo "OFF-HAL-027"` (PowerShell, en `03_TESTING\pruebas`)

### OFF-HAL-028 · La DIAT y la DIEP salen con datos faltantes o incorrectos

**Normal** · prioridad Alta · Confirmado · módulo Reportes PDF · detectado en IT-01 · corrigen: Base de datos local y Reportes

- **Qué se observó:** Faltan comuna, nacionalidad y pueblo originario; el teléfono del trabajador sale 0. Sin fecha de ingreso al trabajo se usa la de hoy y la antigüedad sale 0. Para llegar aquí se forzó el estado de la atención en la base local.
- **Por qué importa:** Son denuncias formales y se entregarían con datos equivocados.
- **Qué hacer:** Traer esas relaciones en la consulta, corregir la lectura del teléfono y dejar en blanco lo que no se conoce. Cierre: Los PDF muestran los mismos datos del formulario.
- **Evidencias recientes:** `EV-IT01-PDF-03_diat_datos_faltantes.pdf`, `EV-IT01-PDF-03_diat_datos_faltantes.png`

### OFF-HAL-029 · El Reporte Empresa sale sin el número de documento del paciente

**Normal** · prioridad Media · Confirmado · módulo Reportes PDF · detectado en IT-01

- **Qué se observó:** La app envía el campo como Ic y el generador espera IC. Para llegar aquí se forzó el estado de la atención en la base local.
- **Por qué importa:** El informe no identifica por completo a la persona atendida.
- **Qué hacer:** Se resuelve con el punto 3 de OFF-HAL-027 (PropertyNameCaseInsensitive = true en Program.cs). Falta comprobarlo. Cierre: El PDF muestra el número de documento.


## Backend (API)

### OFF-HAL-035 · Con el rol 11 de Torre de Control la app queda sin menú ni cierre de sesión

**Normal** · prioridad Media · Impacto por confirmar · módulo Roles · detectado en IT-01 · corrigen: Interfaz y Backend (API)

- **Qué se observó:** El código usa el rol 10 y el catálogo de la app dice 11. Con 11 se ingresa sin usuario y, al reiniciar, no hay cómo salir.
- **Por qué importa:** Si el servidor envía 11, la torre no podría trabajar sin conexión. Falta saber qué número envía.
- **Qué hacer:** Confirmar el número de rol y unificarlo; permitir siempre cerrar sesión. Cierre: La cuenta de torre entra con su nombre y puede salir.
- **Evidencias recientes:** `EV-IT01-ROL-01_rol11_sin_menu.png`

### OFF-HAL-037 · La fecha de nacimiento puede mostrarse un día antes

**Normal** · prioridad Media · Impacto por confirmar · módulo Pacientes · detectado en IT-01 · corrigen: Interfaz y Backend (API)

- **Qué se observó:** Con 1990-01-01T00:00:00Z y hora de Chile, la ficha y el formulario muestran 31/12/1989.
- **Por qué importa:** Se identificaría mal al paciente. Depende del formato que envíe el servidor real.
- **Qué hacer:** Confirmar el formato y tratar el dato como fecha sin hora. Cierre: La ficha muestra 01/01/1990.
- **Evidencias recientes:** `EV-IT01-SYNC-03_atencion_subida_variante.png`

### OFF-HAL-040 · La atención y su admisión suben sin referencia entre sí

**Normal** · prioridad Baja · Impacto por confirmar · módulo Sincronización · detectado en IT-01 · corrigen: Sincronización y Backend (API)

- **Qué se observó:** El envío de la atención no incluye el identificador de la admisión, y el de la admisión tampoco el de la atención. Es igual en todas las ramas del código recibido. Probado en la copia con las subidas encendidas.
- **Por qué importa:** El servidor no tendría cómo saber qué admisión corresponde a cada atención. Falta confirmar si el servidor real las une de otra forma.
- **Qué hacer:** Enviar GeneralAdmissionId en MedicalCares/Add/Sync y confirmar que el servidor lo guarda. Cierre: En el servidor, la atención apunta a su admisión.
- **Evidencias recientes:** `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`

### OFF-HAL-041 · Si se pierde la respuesta del servidor, la atención se duplica

**Normal** · prioridad Baja · Impacto por confirmar · módulo Sincronización · detectado en IT-01 · corrigen: Sincronización y Backend (API)

- **Qué se observó:** El servidor guardó la atención y la conexión se cortó antes de responder. La app la envió de nuevo y quedaron dos. El envío no lleva un identificador propio para reconocerla. Probado en la copia con las subidas encendidas.
- **Por qué importa:** Los cortes son lo habitual en una app para trabajar sin conexión. Falta saber si el servidor real detecta repetidos.
- **Qué hacer:** Enviar el Id local en cada registro y que el servidor lo use para no repetir. Cierre: Con la respuesta perdida, queda una sola atención.
- **Evidencias recientes:** `EV-IT01-SYNC-04_comparacion_equipo_servidor.txt`
