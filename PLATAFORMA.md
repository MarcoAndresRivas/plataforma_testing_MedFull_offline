# Reglas del panel (v3) — MedFull Offline

> Copia de las reglas de la plataforma online (22/12/2026). Las menciones «desde IT-xx» son de la historia de la online; aquí las iteraciones parten en IT-01 y los hallazgos usan `OFF-HAL-xxx`.

Panel centrado en los hallazgos. Lee la fuente única `03_TESTING/datos` y muestra las evidencias directo desde `03_TESTING/evidencias`. La v2 quedó archivada fuera del proyecto (reorganización del 30/11/2026). El flujo completo de cada iteración está en el README.

## Qué cambia respecto de la v2

- **Hallazgos es la portada.** Arriba, «Requieren atención»: cada hallazgo crítico o bloqueante abierto, con su explicación en palabras simples, su estado de verificación, quién corrige, qué hacer, si se revisó en la última iteración y su evidencia. Debajo, la lista corta de hallazgos de seguridad de severidad Normal.
- **Barra por severidad** que también filtra, y una lista de hallazgos que se expande: qué se observó, por qué importa, qué hacer, historial de reprueba y evidencias.
- **Filtros nuevos**: Quién corrige y Verificación. La lista abre mostrando solo los activos.
- **Alertas también en el Resumen** (versión corta) y en la **sección 5 del Informe Final** (versión imprimible).
- **Menú sin el resumen duplicado** («Datos todas las iteraciones» repetía los chips del encabezado). El chip «N críticos» se marca en rojo cuando hay alguno y lleva a las alertas.
- **Escala de severidad coherente**: Crítica en rojo, Normal en ámbar, Menor en gris, Trivial tenue.
- **Subestados calculados** (fase 1 de la propuesta basada en Sentry): Nuevo, En curso, Sin reprobar, Regresión, Verificado, Aceptado y Descartado. Se calculan de las repruebas; el estado guardado no cambia. Filtro «Subestado» en la lista.
- **Para revisar en la próxima iteración**: el plan de reprueba en orden (críticos, regresiones, seguridad Normal, nuevos, sin reprobar), cada hallazgo una vez. «Copiar plan como texto» lo deja listo para pegar en la bitácora o en un mensaje.
- **Vistas compartibles por URL**: los filtros quedan en la dirección (`index.html#hallazgos?corrige=Backend%20(API)`), `#hallazgos/OFF-HAL-041` abre una ficha y `#resumen`, `#casos`, `#informe`… abren cada sección. «Copiar enlace de esta vista» copia la dirección.
- **Prioridad obligatoria** (Alta, Media o Baja) en todo hallazgo activo.
- **Prueba automática en la ficha** (desde IT-08): qué prueba de Playwright comprueba el hallazgo (archivo y línea), el resultado de la última corrida, lo esperado y lo obtenido, y el comando para repetirla con «Copiar comando». Sale de `03_TESTING/datos/pruebas.csv`, que genera `herramientas/resumir_pruebas.py` desde `resultados.json` y limpia ids, correos, tokens y RUT.

## Columnas nuevas de `hallazgos.csv`

| Columna | Valores | Uso |
|---|---|---|
| `verificacion` | `Confirmado` · `Impacto por confirmar` | Obligatoria en todo defecto activo. «Impacto por confirmar» = el defecto se vio, pero no se ha demostrado hasta dónde llega; la alerta lo dice y explica que la severidad puede cambiar. |
| `fundamento` | Texto | Qué significa y por qué importa, para alguien que no es especialista. |
| `corrige_en` | `Interfaz`, `Proceso principal (Electron)`, `Base de datos local`, `Sincronización`, `Reportes`, `Backend (API)` o combinaciones («X y Y») | Quién tiene que actuar. Solo roles, nunca nombres de personas. |

`actualizar_panel.py` no escribe nada si un hallazgo activo no cumple estas reglas:

- Todo defecto activo tiene `verificacion` válida.
- Los `Bloqueante` y `Crítica`, y los de `caracteristica_calidad` = `Seguridad` con severidad `Normal` o mayor, tienen `fundamento`, `accion_sugerida`, `corrige_en` y al menos una evidencia.
- Los `Bloqueante` y `Crítica` tienen además una **evidencia propia**: un archivo cuyo nombre lleva su ID (por ejemplo `EV-IT07-OFF-HAL-041_secreto_cliente_identidad.txt`), con lo confirmado, lo que falta confirmar, quién corrige y el criterio de cierre.
- Ninguna fila tiene más campos que el encabezado.

## Después de correr la suite

PowerShell, en la carpeta raíz del proyecto:

```powershell
python herramientas/resumir_pruebas.py --iteracion IT-08 ..\03_TESTING\pruebas\resultados\resultados.json
python herramientas/actualizar_panel.py
```

Si hubo re-corridas parciales, guarda cada `resultados.json` con otro nombre y pásalos todos en orden: los posteriores reemplazan a los anteriores para la misma prueba.

## Revisión antes de registrar un hallazgo grave

Cada iteración empieza reprobando los hallazgos de «Requieren atención» y los de seguridad Normal; recién después van los casos nuevos. Antes de registrar o cambiar un hallazgo crítico, bloqueante o de seguridad:

1. **Separar lo visto de lo supuesto.** ¿Qué se observó de verdad? ¿Qué se está deduciendo? Lo deducido va como «Impacto por confirmar», no como hecho.
2. **Severidad por el impacto demostrado.** Si el impacto grave no está probado, decirlo en la alerta y anotar qué falta para confirmarlo y quién puede hacerlo.
3. **Revisar los metadatos o anuncios públicos** (por ejemplo, la configuración OpenID): no prueban qué tiene habilitado un cliente o un usuario concreto.
4. **Quién corrige.** Comprobar si basta con el frontend o si hace falta backend, servidor de identidad o infraestructura; si el arreglo depende de otro equipo, la alerta lo dice.
5. **Evidencia propia** con el ID del hallazgo, sin secretos, credenciales ni datos de personas ([REDACTADO]).
6. **Explicación simple** en `fundamento`: que alguien del equipo entienda en dos líneas qué pasa y por qué importa.
7. **Criterio de cierre**: qué hay que ver en la próxima iteración para darlo por corregido.
8. **Probar algo sensible** (por ejemplo, usar un secreto expuesto) solo con autorización explícita del responsable del testing, y dejarlo registrado.


`index.html` muestra el estado del testing de MedFull Offline, incluido el **Informe Final de Testing** embebido. Al abrirse, la página arma todas las tablas, tarjetas, gráficos, contadores y el informe a partir del bloque `DATOS`, que es una copia de los datos de `datos/`.

Se abre con doble clic (`file://`) o con un servidor local. No usa `fetch` ni módulos ES, así que funciona igual en los dos casos.

## Estructura

| Archivo | Contenido | ¿Quién lo edita? |
|---|---|---|
| `index.html` | Panel (portada: Hallazgos), navegación e Informe Final; el informe solo tiene títulos y contenedores que se llenan al abrirlo | A mano |
| `manual.html` | Manual de uso de la plataforma | A mano |
| `registrador.html` | Registrador de una ronda: descarga los CSV de trabajo | A mano |
| `css/panel.css` | Estilos | A mano |
| `js/datos.js` | Bloque `DATOS`, copia de `datos/*.csv` | **Solo `herramientas/actualizar_panel.py`** |
| `js/informe_textos.js` | Texto editorial del informe: autor, normas, productos excluidos, metodología, herramientas, columna «Web» de la sección 9, otros elementos no probados, versión del manual, criterios de salida y pasos de liberación | A mano |
| `js/interaccion.js` | Navegación entre secciones, visor de evidencias y filtros de tablas | A mano |
| `js/calculos.js` | Reglas y estadísticas calculadas desde `DATOS`, sin acceso a la página | A mano |
| `js/render.js` | Arma tablas, tarjetas, gráficos, contadores y el informe; contiene el punto de entrada | A mano |
| `herramientas/actualizar_panel.py` | Valida los datos (también `controles.csv`, `pruebas.csv` y las reglas de hallazgos de la v3) y reescribe `js/datos.js` | — |
| `herramientas/resumir_pruebas.py` | Resume `resultados.json` de Playwright en `03_TESTING/datos/pruebas.csv` (bloque «Prueba automática») | — |
| `herramientas/generar_para_desarrollo.py` | Escribe `04_PARA_DESARROLLO/HALLAZGOS_ABIERTOS.md` | — |
| `herramientas/revisar_secretos.py` | Busca correos, RUT, JWT, tokens y contraseñas en lo que git subiría; lo ejecuta el gancho `.githooks/pre-commit` | — |
| `03_TESTING/evidencias/` | Capturas y registros, sin subcarpetas; el panel los lee directo | Quien registra la iteración |

Los scripts se cargan en este orden: `datos.js`, `informe_textos.js`, `interaccion.js`, `calculos.js`, `render.js`.

## Actualizar el panel

1. Registra los cambios en la fuente única, `datos/` (ver `datos/LEEME.md`):
   - `iteraciones.csv`: la fila de la nueva iteración (`IT-02`…).
   - `ejecucion.csv`: una fila por cada caso ejecutado. Sus evidencias son rutas relativas a `datos` o nombres de archivo que ya estén en `evidencias/`.
   - `hallazgos.csv`: los hallazgos nuevos y los cambios de estado o de severidad.
   - `controles.csv` (opcional): los controles de la Guía de seguridad revisados en la iteración.
2. Desde esta carpeta, ejecuta:

   ```bash
   python herramientas/actualizar_panel.py --revisar   # valida y muestra qué cambiaría, sin escribir
   python herramientas/actualizar_panel.py             # valida, copia las evidencias nuevas y actualiza js/datos.js
   ```

Solo reescribe `js/datos.js`: `index.html`, los estilos, el código y los textos del informe no cambian. Si cambió algo editorial (versión del manual, herramientas, normas, productos excluidos, autor), actualízalo en `js/informe_textos.js`. Fecha, entorno, cuenta, sistema y versión salen de la última fila de `iteraciones.csv`.

## Reglas de cálculo

- **Hallazgo activo**: su estado es `Abierto` o `Por confirmar`. Los `Corregido`, `Verificado` y `Descartado` no se cuentan en los resúmenes. La lista completa de hallazgos los muestra todos.
- **Última reprueba de un hallazgo** (`ultimaReprueba`): el tramo `IT-NN (dd/mm/aaaa): Resultado: texto` de `nota_estado` con la iteración más alta. Las notas sin ese formato, como «Detectado en IT-01 (…)», no cuentan. Un hallazgo sin ningún tramo figura como «Sin reprueba». La lista de hallazgos muestra la última reprueba y el historial completo; Hallazgos resume por severidad cuántos activos reprobó cada iteración y cuántos defectos activos no tienen evidencia.
- **Filtros de la lista de hallazgos**: Severidad, Módulo, Quién corrige, Verificación, Estado («Activos» = `Abierto` o `Por confirmar`, el valor inicial) y Última reprueba comparan atributos del hallazgo, no su texto. Solo «Buscar» busca en el texto. La barra por severidad filtra los activos de esa severidad.
- **Orden de la lista**: activos primero; luego severidad (Bloqueante, Crítica, Alta, Normal, Menor, Trivial, sin severidad), prioridad (Alta, Media, Baja) e ID.
- **Requieren atención** (`alertasAtencion`): hallazgos activos `Bloqueante` o `Crítica`, de cualquier tipo. **Seguridad en observación** (`seguridadEnObservacion`): activos de `Seguridad` con severidad `Normal`.
- **Subestado** (`subestado`): Regresión si la última reprueba es Reaparece; en un Descartado, Aceptado si alguna reprueba lo dejó como riesgo aceptado; Verificado si no está activo; Nuevo si `detectado_en` es la última iteración; En curso si tiene reprueba en una de las dos últimas iteraciones; si no, Sin reprobar.
- **Para revisar** (`planParaRevisar`): grupos en orden y cada hallazgo en el primero que le corresponde: críticos y bloqueantes, regresiones, seguridad Normal, nuevos, sin reprobar.
- **Quién corrige**: «Frontend y Backend (API)» cuenta para los dos roles en el filtro.
- **Revisión de una alerta** (`revisionEnUltimaIteracion`): «Reprobado en IT-NN» si tiene reprueba en la última iteración; «Detectado en IT-NN» si nació en ella; si no, «No se volvió a probar en IT-NN», en rojo.
- **Evidencias**: las imágenes se muestran como miniaturas; los demás archivos (PDF, TXT, MD…) como un enlace que los abre. La galería de Evidencias muestra las imágenes; los demás archivos se abren desde la ficha de cada hallazgo.
- **Último resultado de un caso**: el resultado de la ejecución con el número de iteración más alto. Lo usan Casos, Comportamientos y las secciones 5, 6, 12 y «Casos que fallan» del informe.
- **Semáforo por módulo**: es rojo si el módulo tiene un defecto activo `Bloqueante` o `Crítica`, amarillo si tiene uno `Normal`, verde si al menos uno de sus casos se ejecutó (último resultado distinto de `No ejecutado`, `Bloqueado` o `Fuera de alcance`) y gris («Sin probar») si ninguno se ejecutó.
- **Defecto grave** (`defectosGraves`): hallazgo activo de tipo `Defecto` con severidad `Bloqueante` o `Crítica`. Decide la liberación en las secciones 5 y 12.
- **Encabezado y sección 1**: entorno, cuenta, sistema, versión y la fecha de «Iteración última evaluada» salen de la última iteración (la de número más alto). La «Fecha del informe» y el 📅 del encabezado son el día en que se abre o se imprime el informe. Los elementos con `data-texto="clave"` muestran el valor de esa clave de `INFORME_TEXTOS`.
- **Última iteración** (`movimientosUltimaIteracion`): el informe mantiene sus 12 secciones; la sección 5 muestra alcance, modo, cuenta y resumen de la última fila de `iteraciones.csv`; sus filas de `ejecucion.csv`; los hallazgos con `detectado_en` igual a esa iteración, y cada tramo «IT-NN (fecha): Resultado: texto» de esa iteración en `nota_estado`, con el resultado sin su calificador («Persiste (CP-020)» cuenta como «Persiste»). La sección 7 lista cada reprueba de esa iteración, la 11 sus «No probado» y la 12 su balance. Así, una ronda de reprueba sin casos nuevos también queda en el informe.
- **Sección 3**: los tipos y severidades de la metodología son los que aparecen en `hallazgos.csv` (severidades en orden Bloqueante, Crítica, Normal, Menor, Trivial).
- **Sección 7, ejemplos**: hasta 3 hallazgos activos por severidad, primero los de tipo `Defecto`, ordenados por ID.
- **Sección 7, calidad** (`defectosPorCaracteristica`): defectos activos (tipo `Defecto`) por característica ISO/IEC 25010 y severidad, según la columna `caracteristica_calidad` de `hallazgos.csv`. Cuenta solo la característica principal («Fiabilidad (madurez)» es «Fiabilidad»); «Usabilidad» se informa con su nombre de la versión 2023, «Capacidad de interacción». Los que no tienen valor figuran como «Sin clasificar».
- **Referencias a las normas**: la línea bajo el título de cada sección y el «Tipo de documento» de la sección 1 son editoriales (`norma` y `tipoDocumento` en `js/informe_textos.js`).
- **Sección 8, documentación**: lista los hallazgos activos de tipo `Documentación`, con su ID anterior (D-xx, DA-xx, M-xx…). El resumen cuenta todos los de ese tipo por estado.
- **Sección 9, web-móvil**: un caso es móvil si su título menciona «móvil». Cada fila muestra el último resultado y los hallazgos activos referidos en esa ejecución; el hallazgo principal es el de mayor severidad.
- **Sección 10, controles de seguridad** (`resumenControles`): sale de `controles.csv`. Muestra tarjetas por estado, el estado por sección de la guía, la matriz de verificación (código, prueba automatizada y entorno desplegado, por separado) y una ficha «Control revisado» por control. «Hallazgos de seguridad activos» une los hallazgos de los controles en `Hallazgo` y los hallazgos activos con `caracteristica_calidad` = `Seguridad`.
- **Sección 11, no probado**: productos excluidos (editorial), casos cuyo último resultado es `Fuera de alcance`, `No ejecutado` o `Bloqueado` o que no tienen ejecución, agrupados por resultado y nota, los hallazgos que la última iteración marcó «No probado», los controles de seguridad pendientes agrupados por sección de la guía y otros elementos editoriales.
- **Sección 12, criterios de salida**:
  - *Casos del alcance ejecutados*: un caso está en el alcance salvo que su último resultado sea `Fuera de alcance`. Cumple si ninguno queda sin ejecución, `No ejecutado` o `Bloqueado`.
  - *Defectos críticos corregidos*: cumple si no hay defectos graves.
  - *Controles de seguridad de la guía sin hallazgos graves* (`criterioSeguridad`, solo si hay `controles.csv`): no cumple si algún hallazgo de seguridad activo es `Normal` o más grave; parcial si quedan controles con hallazgo o pendientes; si no, cumple.
  - *Documentación actualizada*: cumple si no hay hallazgos de `Documentación` activos; si los hay, es parcial.
  - *Pruebas de regresión aprobadas* (`criterioRegresion`): sale de las repruebas de la última iteración. Los riesgos aceptados por el equipo (reprueba `Aceptado`, o `Persiste` en un hallazgo `Descartado`) se informan pero no cuentan. Cumple si todos los demás quedaron `Corregido` o `No se reproduce`; no cumple si alguno `Persiste` o `Reaparece` y ninguno se corrigió; si no, es parcial. Si la última iteración no reprobó correcciones, usa la iteración anterior más reciente que sí lo hizo; si ninguna lo hizo, el estado y la evidencia editoriales de `js/informe_textos.js`.
  - *Evidencias archivadas*: cantidad de imágenes en la lista de evidencias de `DATOS` (`archivos_evidencia`), registrada en la última actualización.
  - *Recomendación*: no liberar si hay defectos graves; liberar con condiciones si hay defectos `Normal` activos, casos con `Falla` como último resultado o controles de seguridad que no cumplen; si no, apto para liberar. El texto suma el balance de los controles de seguridad.
- **Evidencias**: se guardan en `evidencias/` con su nombre de archivo, sin subcarpetas.

Para ver la página con un servidor local: `python -m http.server` y luego abrir `http://localhost:8000`.
