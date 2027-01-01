# Administración de SigmaBet

- `/admin/`: portal de acceso con el logo oficial y herramientas internas.
- `/admin/apuestas/` genera la imagen y el mensaje de Telegram desde Tracking.
- `/admin/analizador/`: analizador.
- `/admin/redes/`: creador de publicaciones diarias para redes.
- `/admin/prepartido.html`: panel prepartido anterior.
- Las antiguas rutas `/privado/` redirigen a sus equivalentes en `/admin/`.

## Apuestas y Telegram en Cloudflare

1. Añade la apuesta al registro habitual. Puedes añadir una columna **ID publicación** y asignar una referencia única como `sb-2027-001`. Si la dejas vacía, el sistema obtiene la referencia de la fecha, el partido, las selecciones, la cuota original y el stake.
2. Escribe el análisis en **Datos/Estadísticas** de Tracking. Si falta, la ficha mostrará los datos disponibles. La columna **Notas** queda fuera de la ficha.
3. En **Admin → Apuestas y Telegram**, selecciona la apuesta. Usa **Actualizar hoja** si acabas de editar Tracking. La ficha se crea al consultar su enlace, sin otra publicación manual.
4. Descarga el PNG y copia el mensaje como pie de foto en Telegram. El envío al canal es manual. El generador comprueba la ficha pública antes de ofrecer el enlace.

Conserva el ID y los datos originales de la apuesta. Para liquidarla actualiza el resultado y las unidades en la hoja. Si se anula una selección, usa **Resultado selecciones** y **Cuota Null**. El enlace se conserva al ordenar las filas y al liquidar la apuesta. Los cambios de la hoja se reflejan al actualizarse el CSV público. Los textos antiguos guardados en Cloudflare solo completan campos vacíos.

La creación manual sirve para descargar una imagen. Una importación CSV solo habilita el enlace cuando la apuesta coincide con la del registro público. En un entorno de prueba, el enlace apunta a ese mismo entorno.

Cloudflare usa el objeto persistente `PUBLICATIONS` y la migración `publications-v1` definidos en `wrangler.toml`. Ahí se guardan las fichas y las versiones anteriores a cada corrección. La hoja sigue siendo la fuente del resultado y del balance.

Para recorrer las pantallas con datos ficticios, ejecuta `node tools/build-netlify.mjs --cloudflare` y después `node tools/preview-publicaciones.mjs`. Abre `tmp/SigmaBet-demo.html` en el navegador. La demo tiene la publicación desactivada.

## Acceso en Netlify

Activar Netlify Identity, seleccionar registro **Invite only**, invitar al administrador y asignarle el rol **admin** en Identity (app_metadata.roles). Publicar y entrar por `/admin/`. Los correos de invitación y recuperación que vuelvan a la raíz se redirigen al portal.

Se ha eliminado Decap CMS y su configuración. Git Gateway no es necesario para entrar en este panel. PROTECTED_ANALYZER_PASSWORD tampoco se utiliza.

La Edge Function valida cada petición interna contra Identity y exige el rol admin. La sesión usa cookie HttpOnly, Secure y SameSite=Strict, con alcance /admin/ y duración máxima de una hora. Tras cambiar de ruta desde /privado/, es necesario volver a entrar para generar la cookie con el nuevo alcance.

La raíz /admin/ es el portal de inicio de sesión; las herramientas requieren autenticación en servidor. Comprobar en Netlify o Netlify Dev, no con un servidor estático. La configuración remota de Identity y los usuarios no se modifican desde estos archivos.

El registro sigue usando Excel/CSV; proteger el panel no vuelve privada la URL del CSV publicado.

## Verificación

Ejecutar `node tools/test-private-access.cjs`. Tras desplegar, comprobar acceso, rechazo de usuarios sin admin, recuperación de contraseña, descarga de PNG y cierre de sesión. Las páginas internas deben devolver al portal si no hay sesión.

## Publicaciones del día

En /admin/redes/ se pueden escribir recomendaciones o añadir pendientes de la fecha elegida desde el CSV del registro. La importación no modifica la hoja y no añade datos de ejemplo. El editor permite ordenar, eliminar, ajustar hora y elegir qué métricas mostrar.

Los formatos son 1080 × 1350, 1080 × 1080 y 1080 × 1920. El texto se mide antes de paginar: las recomendaciones completas se reparten entre imágenes sin reducir la tipografía. Si una sola recomendación supera la capacidad, se pide acortar o cambiar de formato. Cada página se descarga individualmente con las flechas de la vista previa.

El borrador se conserva solo en localStorage del navegador; no se sincroniza con otros equipos ni publica en redes. Los PNG contienen la fecha elegida y las recomendaciones, sin inventar cuotas, horarios o resultados.
