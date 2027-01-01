# SigmaBet

Web oficial de SigmaBet.

Pronósticos de fútbol con análisis, estadísticas y registro público.

La [guía del panel](docs/admin-acceso.md#apuestas-y-telegram-en-cloudflare) explica cómo publicar una ficha, preparar el mensaje de Telegram y abrir la demo local.

## Estructura publicada

- `index.html`
- `registro.html`
- `apuesta/<referencia>/` (ficha individual)
- `senal-sigma.html` (aviso de sección no disponible; sin oferta comercial)
- `normas.html`
- `juego-responsable.html`
- `legal.html`
- `privacidad.html`
- `assets/`
- `api/registro.js`
- `robots.txt`
- `sitemap.xml`

## Plataforma prepartido

La primera capa de inteligencia prepartido está preparada sin publicar partidos inventados:

- `partidos/` hub público de partidos.
- `competiciones/laliga/` hub de LaLiga.
- `partidos/plantilla/` plantilla no indexable de ficha de partido.
- `admin/` panel técnico no indexable para cálculos de value betting.
- `data/prepartido/` modelo estructurado inicial.
- `tools/build-prepartido.js` generador estático de páginas de partido.
- `docs/prepartido.md` documentación operativa.

Para generar páginas reales, carga calendario confirmado en `data/prepartido/laliga.json` y ejecuta `node tools/build-prepartido.js`.

## Registro y caché

La portada y el historial consultan `/api/registro`. El servidor lee el CSV indicado por `SIGMABET_REGISTRY_CSV_URL`, valida las filas y calcula las métricas de las apuestas cerradas. Si falla la fuente, puede devolver la última respuesta válida que conserve en memoria. En ese caso la web indica que los datos están pendientes de actualización.

El Worker de Cloudflare añade la información de las fichas publicadas. Una copia estática de la web necesita el servicio del registro para cargar datos reales.

## Publicacion

Repositorio preparado para publicar desde la cuenta `sigmabet-es`.

## Calendario automático gratuito

LaLiga se sincroniza desde football-data.org con una base SQLite privada y una copia pública sin claves. Consulta [configuración y activación](docs/football-data.md). El workflow requiere el secreto `FOOTBALL_DATA_TOKEN`; la actualización de la web publicada depende del despliegue del proyecto.

## Privacidad y publicación del proyecto gratuito

- El registro público conserva su respaldo en memoria de la página, sin caché persistente en `localStorage`. La nueva versión elimina las antiguas claves `sigmabet:registry:*` y `sigmabet:home:*`; no toca borradores ni sesiones de administración.
- Los borradores de Señal Sigma y del material gráfico se conservan en `admin/senal-sigma.html` y `admin/material-grafico.html`, bajo la protección de la Edge Function. No publicar copias comerciales fuera de `/admin/`.
- Netlify genera `dist/` con `node tools/build-netlify.mjs`. Publica solo ese directorio. El Laboratorio, el Buscador y sus capturas quedan en local. El histórico íntegro que usa el analizador privado se sirve bajo `/admin/data/`. Comprobar en el despliegue que se aplica `netlify.toml` y que las rutas privadas no entregan sus archivos sin sesión. Un servidor estático local no reproduce esta protección. No publicar la raíz del repositorio desde otro alojamiento estático.

Pendiente de verificación por el titular antes de dar por cerrada la revisión legal:

1. Confirmar el nombre y apellidos o razón social del responsable y añadirlos a `legal.html` y `privacidad.html`. La marca y el correo no sustituyen esa identificación. No se han supuesto un NIF ni un domicilio.
2. Comprobar en la cuenta real de Netlify los registros de acceso, sus plazos de conservación, los ajustes de Identity, el acuerdo de tratamiento y las garantías de transferencias internacionales. Actualizar la política con esos datos verificados. Hacer lo mismo con el proveedor de correo cuando corresponda.
3. Revisar en Google Sheets qué pestañas están publicadas. El registro necesita únicamente una hoja con resultados destinados al público, sin datos personales ni borradores. La pestaña de Señal Sigma debe permanecer privada si contiene material interno. Verificar en producción las solicitudes y el almacenamiento del navegador, incluidas las funciones activadas desde el panel del alojamiento. Si se activa analítica o seguimiento no necesario, bloquearlo hasta obtener el consentimiento aplicable.
4. Revisar los permisos y licencias de los datos, escudos e imágenes de terceros; la atribución no sustituye una licencia.
5. Si se añaden ingresos, afiliación, publicidad de operadores o pagos, revisar de nuevo las obligaciones antes de activarlos. La revisión actual parte de un proyecto gratuito sin ingresos y no certifica la ausencia de sanciones.

## Laboratorio estadístico /analisis

Incluye motor original v0.1 y nueva v0.2 experimental, con dos temporadas, pesos configurables, convergencia y comparación temporal de 1X2/goles/ambos marcan. Véase [documentación de la versión experimental](docs/analisis-v02.md). Sigma sigue desactivado por falta de incertidumbre evaluada.

## Migración a Cloudflare Workers

El workflow de GitHub Actions despliega el Worker desde `codex/cloudflare-migration` con el secreto `CLOUDFLARE_API_TOKEN`. Para compilar localmente, ejecutar `node tools/build-netlify.mjs --cloudflare`. Netlify sigue usando su configuración anterior durante la transición.

- En GitHub, registrar una OAuth App para la URL de prueba con callback `https://sigmabet.sigmabet-com.workers.dev/admin/auth/callback`. Guardar `GITHUB_CLIENT_ID` y `GITHUB_ADMIN_LOGIN` como variables del Worker y `GITHUB_CLIENT_SECRET` como secreto. El login permitido es el usuario individual que administra la web.
- La portada del panel ofrece acceso con GitHub. Dentro, Decap conserva la colección original de documentación. GitHub solicita acceso de escritura a repositorios públicos al abrir Decap. Ese permiso solo es necesario para editar desde el CMS. La edición de prueba se dirige a la rama de migración.
- Si Netlify usaba una URL de registro personalizada, trasladarla al binding `SIGMABET_REGISTRY_CSV_URL`. La fuente pública que venía integrada se usa por defecto.
- Para pasar a producción, comprobar inicio y cierre de sesión, rechazo de cuentas ajenas y lectura y guardado editorial. Registrar el callback de producción para `https://sigmabet.es/admin/auth/callback`. Verificar los registros DNS de web y correo, asociar el dominio y conservar Netlify durante la transición.
