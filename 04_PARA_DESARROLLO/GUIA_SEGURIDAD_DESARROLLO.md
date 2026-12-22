# Guía de seguridad para desarrollo y revisión

Usa esta guía al diseñar, implementar y revisar funciones que manejen cuentas, sesiones o datos con acceso restringido. Se aplica a aplicaciones web, móviles y APIs. Cada control incluye una condición observable que el equipo puede convertir en prueba de aceptación.

## Cómo aplicarla a una funcionalidad

1. **Antes de desarrollar**, identifica el actor, la acción, el recurso y su ámbito de acceso. Anota quién puede realizar la acción y de dónde obtiene el servidor el permiso. Cubre también la entrada directa por API.
2. **Al implementar**, sitúa el control antes de leer datos protegidos, escribir cambios, generar archivos o enviar notificaciones. Reutiliza la política en las rutas y versiones que realizan la misma operación.
3. **Al revisar**, sigue una solicitud desde su punto de entrada hasta el efecto final. Verifica un caso permitido, uno denegado y, cuando corresponda, un fallo de la dependencia de seguridad. Comprueba tanto la respuesta como el efecto en los datos.
4. **Al entregar**, identifica la versión y el entorno efectivamente comprobados. Registra por separado lo verificado en código, en pruebas automatizadas y en el entorno desplegado. Si un control no aplica, documenta el motivo.

## 1. Autorización y aislamiento de datos

| Control | Regla de implementación | Criterio de aceptación |
|---|---|---|
| Acciones privilegiadas y reportes | El backend exige autenticación y un permiso específico para consultar, exportar o descargar información restringida. Las acciones públicas deben declararse individualmente y tener una finalidad documentada. | Una sesión sin el permiso recibe una denegación incluso si accede directamente a la API. No se genera el archivo, enlace ni trabajo de exportación. Una sesión con permiso obtiene únicamente el contenido de su ámbito. |
| Acceso entre organizaciones, sedes o proyectos | El servidor obtiene el actor de una sesión validada y comprueba su relación vigente con el recurso solicitado. Una excepción de acceso global exige un permiso explícito. Aplica la misma política a listados, detalle, búsquedas, totales y exportaciones. | Con datos de dos ámbitos de prueba, el usuario local ve el propio. La consulta del otro ámbito se deniega o queda filtrada según el contrato, sin revelar datos ni totales. Omitir el filtro tampoco amplía el alcance. |
| Autoría y trazabilidad | El servidor asigna el autor de una operación desde la identidad autenticada y registra la fecha de creación. Si existen operaciones delegadas, modela por separado quién actuó y en nombre de quién. | La autoría y fecha persistidas corresponden a la operación real. Los campos de auditoría enviados por el cliente se rechazan o se ignoran. |
| Perfil, preferencias y archivos personales | Define qué campos puede editar el titular, qué puede editar un administrador y qué puede modificar un tercero autorizado. Valida el recurso y cada campo antes de aplicar el conjunto de cambios. Incluye fotos, adjuntos y operaciones parciales. | El titular puede editar los campos permitidos. Un actor sin delegación no puede modificar otro perfil. Una actualización que mezcla campos permitidos y prohibidos se rechaza completa. Los identificadores de identidad, roles y membresías quedan protegidos. |
| Cambio de contraseña con sesión | Selecciona la cuenta mediante la identidad autenticada. Para cuentas con contraseña local, verifica la contraseña actual o la reautenticación prevista. Modela el restablecimiento administrativo como una operación distinta, con permiso y auditoría propios. | El cambio ordinario afecta únicamente a la cuenta autenticada, incluso si quien lo intenta es administrador. Una verificación fallida conserva la credencial anterior. |

Define los roles en el vocabulario del proyecto. Por ejemplo, el permiso de **acceder a la plataforma**, el de **supervisar todos los ámbitos** y el de **editar cuentas** son decisiones independientes. Si falla el servicio que comprueba los permisos, la operación protegida debe detenerse.

## 2. Recuperación de contraseña

| Riesgo | Regla de implementación | Criterio de aceptación |
|---|---|---|
| Enumeración de cuentas | Para solicitudes equivalentes, usa el mismo estado HTTP, mensaje y política de reintento para una cuenta existente y una inexistente. Revisa también diferencias sistemáticas de tiempo. | Dos cuentas de prueba, una registrada y otra inexistente, producen respuestas públicas indistinguibles en la solicitud inicial y ante un código inválido. Un fallo de entrega no revela qué correo está registrado. |
| Intentos ilimitados de código | Genera el código o token con un generador criptográfico. Vincúlalo a la cuenta y al propósito, limita su vigencia e intentos y protege su representación almacenada. Invalida el anterior al reemitirlo y consume el válido de forma atómica. | Las pruebas con reloj controlado cubren caducidad, reemisión, límite y uso único. Dos confirmaciones concurrentes del mismo código producen como máximo un cambio de contraseña. Los límites se conservan entre instancias. |
| Divulgación de la contraseña actual | Verifica el desafío de recuperación antes de consultar si la nueva contraseña coincide con la actual o con el historial. Un rechazo temprano por formato puede informar las reglas públicas de la contraseña. | Con un código ausente, inválido o vencido, proponer la contraseña actual u otra que cumpla las mismas reglas públicas produce el mismo resultado. Ninguna de las dos solicitudes llega a la comprobación de historial ni cambia la cuenta. |
| Envío masivo de correos o mensajes | Limita las solicitudes por cuenta normalizada y por origen, con ventanas y umbrales documentados. Contempla un cupo acumulado y los canales alternativos de reenvío. Si usas CAPTCHA, comprueba en el backend su validez y el dominio o aplicación esperados antes de emitir el desafío o enviar el mensaje. | Con proveedor de mensajería simulado, se puede contar el número máximo de envíos. Un CAPTCHA rechazado, reutilizado o de otro dominio, un límite agotado o una verificación indisponible producen cero envíos adicionales. |

Documenta para cada proyecto los límites numéricos, el vencimiento y la política de reintento. Mantén el estado compartido entre instancias. Acepta la IP reenviada únicamente desde proxies de confianza. Evita que el agotamiento del cupo de recuperación bloquee el inicio de sesión ordinario de la cuenta.

## 3. Sesión y cierre de sesión

- **Cierre efectivo.** Define qué sesión se cierra y qué APIs aceptan sus credenciales. Invalida la sesión en el servidor y revoca la capacidad de renovarla. Si el requisito exige revocación inmediata de un token de acceso, cada API que lo acepta debe consultar el estado de revocación o aplicar un mecanismo equivalente. **Aceptación:** tras un logout exitoso, esa sesión recibe una denegación en cada API cubierta y la renovación falla. Verifica otra instancia y, si el cierre es individual, que una sesión independiente sigue funcionando.
- **Fallo al revocar.** Define una respuesta recuperable si el almacén o el emisor están indisponibles. **Aceptación:** la aplicación solo comunica que el cierre remoto se completó cuando puede confirmarlo. Reintentar deja el sistema en un estado consistente.
- **Cookies web.** Para cookies que gestionan la sesión, configura `Secure` y `HttpOnly`, limita dominio y ruta, y selecciona `SameSite` según el flujo. Aplica protección frente a solicitudes entre sitios en operaciones que usan autenticación por cookie. Evita duplicar credenciales en JSON, HTML, almacenamiento accesible a scripts o URLs. **Aceptación:** revisa los atributos de `Set-Cookie` al iniciar y renovar la sesión. Comprueba que las cookies de sesión quedan fuera de `document.cookie` y que un origen ajeno no puede efectuar una operación protegida.

## 4. Navegador, transporte y protección del origen

| Control | Qué comprobar en el entorno publicado |
|---|---|
| HTTPS y HSTS | El acceso público usa HTTPS. Las respuestas HTTPS incluyen `Strict-Transport-Security` con la duración acordada. Activa `includeSubDomains` o precarga solo después de confirmar que todos los dominios afectados soportan HTTPS. |
| Content Security Policy | El documento HTML entrega una `Content-Security-Policy` efectiva. Inventaría los orígenes necesarios por tipo de recurso, restringe scripts y usa hashes o nonces si corresponden. Comprueba que login, CAPTCHA, adjuntos y demás integraciones siguen funcionando. Una política exclusivamente en modo `Report-Only` queda pendiente de aplicación. |
| Protección de tipos MIME | El servidor entrega `X-Content-Type-Options: nosniff` y el `Content-Type` correcto. Verifica documentos, scripts, descargas y respuestas de error en las capas que los sirven. |
| WAF y origen | Si el diseño exige pasar por un WAF o CDN, restringe en el origen las conexiones entrantes mediante red privada, autenticación del proxy o reglas de red de confianza apropiadas al proveedor. Un encabezado aportado por el cliente es insuficiente para acreditar el origen. Revisa el sitio público, los hosts alternativos y cada entorno publicado. |
| Continuidad del despliegue | Distingue el acceso público del canal de administración y despliegue. Limita este último a las identidades y redes que lo necesitan. Conserva evidencia de la regla predeterminada, de una solicitud legítima procesada por el WAF y de un despliegue autorizado con esas restricciones vigentes. |

## 5. Evidencia y entrega del agente

Usa cuentas, datos y servicios de mensajería de prueba. Para los límites, usa contadores, un reloj controlado y dobles de prueba. En un entorno desplegado, prioriza la configuración efectiva, los registros autorizados y las comprobaciones funcionales acordadas. La revisión por sí sola no autoriza cambios de infraestructura, ejecución de migraciones ni envíos a usuarios reales.

Registra solo la evidencia necesaria. Puedes conservar la ruta, el estado HTTP, el identificador de correlación y el efecto observado. Omite contraseñas, códigos OTP, tokens, secretos, valores de cookies y datos personales. Para verificar una cookie basta con registrar el nombre y sus atributos.

Copia este bloque por cada control revisado:

```markdown
### Control revisado

- Funcionalidad, entrada y recurso protegido:
- Permiso o regla esperada:
- Versión y entorno comprobados:
- Caso permitido y resultado:
- Caso denegado o fallo de dependencia y efecto observado:
- Evidencia reproducible (prueba, configuración o registro anonimizado):
- Estado: verificado / hallazgo / pendiente de verificación / no aplica con motivo.
- Acción pendiente y criterio para cerrarla:
```

Si una prueba usa un proveedor simulado, indica cuál. Por ejemplo, una prueba que rechaza un CAPTCHA inválido demuestra el comportamiento del backend; para confirmar la integración desplegada hace falta además una verificación válida en el dominio publicado.
