# SigmaBet · Registro de revisión del 25 de diciembre de 2026

Ámbito verificado en local. Portada, registro, plantilla de ficha y páginas informativas compiladas para Cloudflare. La revisión manual se centró en el registro. Quedan fuera la infraestructura de producción, los proveedores y la auditoría organizativa. Este registro no acredita certificación.

## Comprobaciones antes de desplegar

En la raíz del proyecto con Node 22, ejecutar los mismos controles previstos en el flujo de Cloudflare.

```sh
node --test tools/tests/*.test.mjs tools/tests/*.test.js tools/test-*.cjs
node tools/build-netlify.mjs --cloudflare
node tools/check-public-pages.mjs
```

Resultado local con Node 20.20.1. Pasaron 62 pruebas y se verificó la estructura de nueve páginas. La comprobación de estructura cubre idioma, título, acceso al contenido y navegación identificada. Repetir con el entorno de despliegue. Conservar el identificador de versión, salida de las pruebas, fecha, incidencias y correcciones en cada revisión.

## Accesibilidad y usabilidad

Objetivo técnico de referencia [ISO/IEC 40500 y WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Para calidad se usa [ISO/IEC 25010](https://www.iso.org/standard/25010) y para contexto de uso [ISO 9241-11](https://www.iso.org/standard/63500.html).

| Comprobación | Evidencia local y aceptación |
| --- | --- |
| Contraste del estado del registro | Texto de 12 px sobre fondo oscuro. Medido 10,46 a 1. Mínimo AA para texto normal 4,5 a 1. |
| Detalle mensual | En diciembre al mover el puntero desde el gráfico al interior de la ficha se mantuvo la apuesta 233. Fin y flecha izquierda recorrieron las apuestas 237 y 236. Escape cerró la ficha. |
| Anchura de 320 px | El documento del registro midió 320 px y los filtros mensuales quedaron visibles. |
| Fallo de actualización | Hay un único elemento de estado. Pendiente simular pérdida y recuperación de conexión con una copia anterior y sin ella. Verificar que persista el aviso al filtrar y que se retire al recuperar datos. |

Próxima evaluación con usuarios. Incluir móvil táctil, escritorio con teclado, VoiceOver con Safari y NVDA con Firefox. Probar zoom al 200 % y al 400 %, contraste forzado y movimiento reducido. Completar las tareas de consultar un mes, identificar el balance, localizar una apuesta, abrir su análisis y volver conservando los filtros. Verificar también los avisos, formularios y flujos privados. Anotar por tarea dispositivo, éxito sin ayuda, tiempo, errores y satisfacción de 1 a 5 sin identificadores personales. Registrar los bloqueos, corregirlos y repetir la prueba. No declarar conformidad global sin evaluar páginas completas y procesos completos.

## Seguridad de la información

[ISO/IEC 27001](https://www.iso.org/standard/27001). Propuesta de alcance del sistema de gestión para aprobación por la dirección. Incluir repositorio, despliegue, cuentas administrativas, hoja publicada, copias, fichas, proveedores e incidentes. Los roles propuestos requieren asignación. Prioridad inicial cualitativa por impacto y exposición, pendiente de evaluación formal de probabilidad y riesgo residual.

| Riesgo y prioridad propuesta | Medida y evidencia pendiente | Rol propuesto |
| --- | --- | --- |
| Acceso indebido a publicación, alta | Confirmar MFA, mínimo privilegio y revisión de altas y bajas en GitHub, Google y Cloudflare. Conservar acta sin secretos. | Administración |
| Exposición de datos en la hoja pública, alta | Verificar antes de publicar que todas las pestañas exportadas contienen solo campos aprobados. Separar información interna. | Edición |
| Pérdida o alteración del histórico, alta | Definir objetivos de recuperación, frecuencia y retención. Probar restauración aislada de datos y publicaciones, cotejar recuentos y balances. Una copia temporal local no es un respaldo operativo. | Operaciones |
| Cambio defectuoso, media | Revisar pruebas en CI, verificar configuración de producción y probar reversión a la versión conocida. | Desarrollo |
| Interrupción del proveedor, media | Registrar última actualización válida, evaluar disponibilidad y verificar recuperación de la fuente. | Operaciones |

Ante un incidente, registrar hora y alcance, preservar evidencias en acceso restringido, contener la exposición, revocar accesos afectados, evaluar obligaciones de comunicación con el responsable, recuperar desde una versión verificada y documentar causas y acciones. Evitar credenciales y datos personales en el repositorio.

Pendiente de dirección. Aprobar alcance, política, responsables, criterios de aceptación y tratamiento de riesgos, declaración de aplicabilidad y objetivos medibles. Conservar evidencias de operación, formación y revisión de proveedores. Programar auditoría interna independiente, revisión de dirección y seguimiento de acciones correctivas. No marcar controles como implantados sin evidencia.
