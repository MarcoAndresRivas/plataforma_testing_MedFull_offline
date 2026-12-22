# IT-01 — Prueba completa con servidor simulado

| Campo | Valor |
|---|---|
| Fecha | 2026-12-22 (hora de Chile) |
| Aplicación | MedFull Offline 0.1.2, commit `dbea6d7` |
| Ambiente | Copia de trabajo en Linux, servidor local simulado con base de datos y datos inventados |
| Cuentas | Siete simuladas; no se usaron cuentas reales |

## 1. Resumen
50 casos: 10 pasan, 3 con observaciones, 29 fallan, 2 parciales, 1 bloqueado y 5 sin ejecutar. 45 hallazgos: 1 bloqueante, 15 críticos, 26 normales y 3 menores. Lo más grave: al descargar, la app puede borrar lo escrito en el equipo. Solo en SAP se pudo cerrar una atención clínica. Falta probar Windows y los servidores reales.

## 2. Cómo se probó
- **Copia recibida:** la app tal cual, salvo la revisión de conexión, que se acortó de 20 a 3 segundos y se hizo conmutable.
- **Copia de prueba:** con las subidas encendidas y Terreno y Nutricional visibles. Se usó en OFF-HAL-019, 020, 032, 039, 040, 041, 043 y 044. La pérdida de datos (038), la descarga incompleta (042) y la falla con signos vitales (045) se vieron en la copia recibida.
- **Servidor con base de datos:** guarda lo que sube la app y lo devuelve al descargar. Permite comparar equipo y servidor, usar un segundo equipo y simular cortes o rechazos. No reproduce las reglas del servidor real: lo que depende de su respuesta queda como «Impacto por confirmar».
- **Estado forzado:** para llegar a documentos e informes se cambió el estado de la atención en la base local, porque la app no lo permite (OFF-HAL-012).
- Lo esperado se tomó del código y del plan del proyecto. Lo que no está definido ahí queda «Por confirmar».

## 3. Preguntas para el equipo
1. OFF-HAL-012: ¿es intencional que las atenciones sin SAP no se cierren sin conexión?
2. OFF-HAL-035: ¿qué número de rol envía el servidor para Torre de Control, 10 u 11?
3. OFF-HAL-036: ¿qué debe poder hacer Enfermería sin conexión?
4. OFF-HAL-037: ¿en qué formato envía el servidor la fecha de nacimiento?
5. OFF-HAL-038 y 045: al descargar, ¿el servidor envía los campos vacíos en null o los omite? ¿Incluye los signos vitales?
6. OFF-HAL-040: ¿cómo une la atención con su admisión?
7. OFF-HAL-041 y 044: ¿qué responde si llega una atención repetida o un paciente que ya existe?

## 4. Hallazgos
| ID | Hallazgo | Severidad | Estado |
|---|---|---|---|
| OFF-HAL-001 | La verificación de tipos falla y detiene la creación del instalador de Windows | Normal | Abierto |
| OFF-HAL-002 | La app migra la base en cada inicio aunque esté al día | Normal | Abierto |
| OFF-HAL-003 | Las herramientas de desarrollador se abren siempre | Normal | Abierto |
| OFF-HAL-004 | El login viene con correo y contraseña precargados en el código | Normal | Abierto |
| OFF-HAL-005 | La consola registra los datos de cada consulta a la base | Normal | Abierto |
| OFF-HAL-006 | Las cuatro subidas al servidor están apagadas | Crítica | Abierto |
| OFF-HAL-007 | Un paciente creado desde «Nueva atención» no aparece en Administrar Pacientes | Normal | Abierto |
| OFF-HAL-008 | La jornada laboral que aparece por defecto no se guarda | Menor | Abierto |
| OFF-HAL-009 | Con una contraseña incorrecta no aparece ningún mensaje | Normal | Abierto |
| OFF-HAL-010 | Un botón de «Nueva atención» rellena el formulario con un paciente al azar | Normal | Abierto |
| OFF-HAL-011 | Falta la dirección del servidor de archivos en la configuración | Normal | Abierto |
| OFF-HAL-012 | En policlínicos sin SAP la atención clínica no se puede cerrar | Crítica | Por confirmar |
| OFF-HAL-013 | La derivación guardada se ve vacía y bloqueada, e impide cerrar | Normal | Abierto |
| OFF-HAL-014 | En policlínicos SPA la ficha no tiene botón para guardar ni cerrar | Bloqueante | Abierto |
| OFF-HAL-015 | No se puede crear una prestación de Hipobaria | Crítica | Abierto |
| OFF-HAL-016 | Un accidente con «Medio de Prueba» elegido no se crea | Crítica | Abierto |
| OFF-HAL-017 | Un evento laboral con «Fecha ingreso trabajo» no se crea | Crítica | Abierto |
| OFF-HAL-018 | En eventos laborales no se habilita «Enviar Documentos» | Crítica | Abierto |
| OFF-HAL-019 | Lo que se completa después de la primera subida no llega al servidor | Crítica | Abierto |
| OFF-HAL-020 | Un registro rechazado por el servidor bloquea toda la cola | Normal | Abierto |
| OFF-HAL-021 | Un archivo adjunto a un paciente aparece en la ficha de otro | Crítica | Abierto |
| OFF-HAL-022 | El RIAC adjunto figura como cargado, pero no se guarda | Normal | Abierto |
| OFF-HAL-023 | El módulo de Torre de Control dice «guardado», pero no guarda nada | Crítica | Abierto |
| OFF-HAL-024 | «Profesional a cargo» y la teleconsulta se borran al guardar la atención | Normal | Abierto |
| OFF-HAL-025 | No se guardan el contacto con Torre, la hora de llamada ni la hora del accidente | Normal | Abierto |
| OFF-HAL-026 | El RIAC no se genera en eventos laborales | Crítica | Abierto |
| OFF-HAL-027 | El RIAC sale sin los signos vitales guardados | Crítica | Abierto |
| OFF-HAL-028 | La DIAT y la DIEP salen con datos faltantes o incorrectos | Normal | Abierto |
| OFF-HAL-029 | El Reporte Empresa sale sin el número de documento del paciente | Normal | Abierto |
| OFF-HAL-030 | Los textos clínicos pasan sin protección por la consola del sistema | Crítica | Abierto |
| OFF-HAL-031 | El administrador no puede eliminar ni editar una atención | Normal | Abierto |
| OFF-HAL-032 | «Evaluación en terreno» y «Nutricional» no aparecen como opciones | Normal | Abierto |
| OFF-HAL-033 | Se muestran claves internas en vez de textos en español | Menor | Abierto |
| OFF-HAL-034 | Se guardan dos tomas vacías de signos vitales por atención | Menor | Abierto |
| OFF-HAL-035 | Con el rol 11 de Torre de Control la app queda sin menú ni cierre de sesión | Normal | Por confirmar |
| OFF-HAL-036 | Enfermería puede crear la atención, pero no completarla | Normal | Por confirmar |
| OFF-HAL-037 | La fecha de nacimiento puede mostrarse un día antes | Normal | Por confirmar |
| OFF-HAL-038 | Al descargar, la app borra lo escrito en el equipo | Crítica | Abierto |
| OFF-HAL-039 | Las atenciones sin médico asignado nunca suben | Crítica | Abierto |
| OFF-HAL-040 | La atención y su admisión suben sin referencia entre sí | Normal | Abierto |
| OFF-HAL-041 | Si se pierde la respuesta del servidor, la atención se duplica | Normal | Abierto |
| OFF-HAL-042 | La descarga de atenciones queda incompleta | Normal | Abierto |
| OFF-HAL-043 | Los archivos adjuntos nunca llegan al servidor | Crítica | Abierto |
| OFF-HAL-044 | Un paciente registrado sin conexión puede quedar repetido y detener la cola | Normal | Abierto |
| OFF-HAL-045 | La descarga falla cuando una atención existente trae signos vitales | Normal | Abierto |

## 5. Casos
| ID | Caso | Resultado | Hallazgos |
|---|---|---|---|
| CP-001 | Abrir la app sin internet | Pasa | — |
| CP-002 | Ingresar y elegir policlínico | Pasa | — |
| CP-003 | Ingresar con contraseña incorrecta | Falla | OFF-HAL-009 |
| CP-004 | Exposición de datos al iniciar | Falla | OFF-HAL-003, OFF-HAL-004, OFF-HAL-005 |
| CP-005 | Reiniciar con la base al día | Falla | OFF-HAL-002 |
| CP-006 | Compilar para el instalador | Falla | OFF-HAL-001 |
| CP-007 | Ver y editar pacientes | Pasa | — |
| CP-008 | Validar un RUT incorrecto | Pasa | — |
| CP-009 | Registrar un paciente nuevo | Falla | OFF-HAL-007 |
| CP-010 | Crear un evento común | Pasa con observaciones | OFF-HAL-008, OFF-HAL-010 |
| CP-011 | Crear una atención sin conexión | Pasa | — |
| CP-012 | Crear eventos laborales | Falla | OFF-HAL-016, OFF-HAL-017 |
| CP-013 | Atenciones en policlínico SAP | Pasa | — |
| CP-014 | Prestaciones | Pasa | — |
| CP-015 | Hipobaria: ingreso | Falla | OFF-HAL-015 |
| CP-016 | Hipobaria: controles de 24 y 48 horas | Bloqueado | OFF-HAL-015 |
| CP-017 | Guardar signos vitales | Pasa con observaciones | OFF-HAL-034 |
| CP-018 | Cerrar una atención sin SAP | Falla | OFF-HAL-012, OFF-HAL-013 |
| CP-019 | Atención en policlínico SPA | Falla | OFF-HAL-014 |
| CP-020 | Asignar profesional y teleconsulta | Falla | OFF-HAL-024 |
| CP-021 | Torre de Control y regulación | Falla | OFF-HAL-023, OFF-HAL-025 |
| CP-022 | Adjuntar documentos | Falla | OFF-HAL-018, OFF-HAL-021, OFF-HAL-022 |
| CP-023 | Generar el RIAC | Falla | OFF-HAL-026, OFF-HAL-027, OFF-HAL-030 |
| CP-024 | Generar DIAT, DIEP y Reporte Empresa | Falla | OFF-HAL-028, OFF-HAL-029 |
| CP-025 | Generar Informe Médico, trayecto y certificados de advertencia | Pasa con observaciones | — |
| CP-026 | Generar CATI, CALI, receta y fuera de sala | No ejecutado | — |
| CP-027 | Acciones del administrador | Falla | OFF-HAL-031 |
| CP-028 | Atención con Enfermería | Parcial | OFF-HAL-036 |
| CP-029 | Ingreso de Torre de Control | Falla | OFF-HAL-035 |
| CP-030 | Terreno y Nutricional | Falla | OFF-HAL-032 |
| CP-031 | Subir al recuperar la conexión | Falla | OFF-HAL-006, OFF-HAL-011 |
| CP-032 | Subir una atención y luego completarla | Falla | OFF-HAL-019 |
| CP-033 | Servidor que responde con error | Falla | OFF-HAL-020 |
| CP-034 | Corte de red y reconexión | Pasa | — |
| CP-035 | Textos en español | Falla | OFF-HAL-033 |
| CP-036 | Fecha de nacimiento | Parcial | OFF-HAL-037 |
| CP-037 | Cambiar el paciente de una atención en terreno | No ejecutado | — |
| CP-038 | Receta y medicamentos | No ejecutado | — |
| CP-039 | Subir archivos al servidor | Falla | OFF-HAL-011, OFF-HAL-043 |
| CP-040 | Instalar y actualizar en Windows | No ejecutado | — |
| CP-041 | Generar los PDF en Windows | No ejecutado | — |
| CP-042 | Conservar cambios locales al descargar | Falla | OFF-HAL-038 |
| CP-043 | Subir una atención creada por paramédico | Falla | OFF-HAL-039 |
| CP-044 | Relación entre atención y admisión en el servidor | Falla | OFF-HAL-040 |
| CP-045 | Respuesta perdida al subir | Falla | OFF-HAL-041 |
| CP-046 | Descargar más de 10 atenciones | Falla | OFF-HAL-042 |
| CP-047 | Paciente registrado sin conexión que ya existe | Falla | OFF-HAL-044 |
| CP-048 | Descargar atenciones con signos vitales | Falla | OFF-HAL-045 |
| CP-049 | Completar sin conexión y subir después | Pasa | — |
| CP-050 | Ver en un segundo equipo una atención subida | Pasa | — |

## 6. Descartado: era del ambiente de prueba
- Fechas corridas en los PDF: el equipo de prueba estaba en hora UTC.
- «Testigos y antecedentes» no se genera en Linux por el formato de las rutas; emulando las de Windows, sí.
- Error de identificador al subir admisiones: el simulador respondía números.
- Pacientes inventados que se intentan subir: solo se crean en ambiente `development`.
- Identificadores de signos vitales distintos: se había usado el catálogo de producción en una prueba con el de desarrollo.
- Cierre de la app ante errores de sincronización: solo ocurre en modo de desarrollo; instalada, reintenta.

## 7. Etapas acordadas con el equipo
- **Etapa 1, ahora:** todo lo que no depende de las subidas. Incluye OFF-HAL-038 y OFF-HAL-042, porque la descarga ya está activa.
- **Etapa 2, después:** OFF-HAL-006, 011, 019, 020, 039, 040, 041, 043 y 044. Las subidas están apagadas a propósito hasta contar con un ambiente de desarrollo. Encenderlas al final, cuando los demás estén corregidos.

## 8. Pendiente
- Windows: instalador, actualización y PDF.
- Servidores reales, con un ambiente y una cuenta de prueba.
- Los casos bloqueados y sin ejecutar de la sección 5.
