# SigmaBet · Plan de producto y comunicación
18 de diciembre de 2026 · Borrador para decidir prioridades · Primer ciclo de 90 días

**Promesa editorial propuesta**  
«Más datos. Menos fe.» Cada análisis explica qué observamos, qué podría cambiar nuestra lectura y dónde comprobar el resultado. Una persona debe poder aprovechar la web aunque nunca apueste.

## Punto de partida

- Telegram cuenta con 59 suscriptores y X con 16 seguidores según el equipo. Falta medir lectura, bajas, tráfico y frecuencia real. No se han podido consultar las publicaciones de ambos canales.
- [Inicio](https://sigmabet.es/) destaca varias veces Telegram. [Partidos](https://sigmabet.es/partidos/) ofrece calendario y fichas. El [registro](https://sigmabet.es/registro) incluye filtros y evolución. Falta comprobar en móvil la carga real de las cifras y conciliar el histórico.
- En el repositorio ya hay herramientas para imágenes, balances y textos. Conviene reutilizarlas. El [informe experimental](analisis-v02-resultados.md) recoge peores resultados en 1X2, más de 2,5 goles y ambos marcan para v0.2 frente a v0.1 en 490 partidos. No mide la rentabilidad del canal. El [buscador](buscador-valor.md) sigue en investigación.
- Hipótesis iniciales pendientes de confirmar. Público adulto en España, fútbol, marca sin rostro, distribución orgánica, servicio gratuito, una persona con cinco horas semanales de coordinación y contenidos. El desarrollo técnico se estima por separado tras la auditoría. Los plazos empiezan al arrancar el proyecto.

## Versiones y criterios de cierre

Las versiones siguientes identifican entregas del proyecto. El motor estadístico conserva su propia numeración. Si una entrega no supera su prueba, se reduce el alcance antes de abrir otra funcionalidad.

| Versión | Cuándo | Entrega | Cómo comprobar que está lista |
|---|---|---|---|
| 1.0 · Diagnóstico | Días 1–7 | Inventario de canales, datos de 28 días, conciliación de resultados, prueba móvil y lista de incidencias | Últimas 30 publicaciones con apuesta o todas si hay menos contrastadas con el registro. Cada diferencia queda documentada. Datos ausentes identificados. |
| 1.1 · Identidad | Días 8–14 | Manual breve y cuatro plantillas reutilizables | Una segunda persona puede producir una previa y un balance coherentes sin instrucciones adicionales. Se leen en móvil a tamaño real. |
| 1.2 · Telegram y X | Días 15–28 | Fijado, perfiles coherentes, protocolo de avisos y dos semanas de contenido | Seis publicaciones originales en X, cero avisos duplicados en Telegram y cada selección enlazada con su registro. Si no hay selecciones, probar el flujo en privado. |
| 1.3 · Web móvil | Días 29–49 | Inicio, ficha de partido y registro rediseñados, primero en entorno de prueba | Al menos 4 de 5 adultos ajenos al proyecto encuentran la próxima previa y el último balance en menos de 30 segundos sin ayuda. |
| 1.4 · Datos y resultados | Días 50–70 | Histórico conciliado, informe por mercado y evaluación del modelo en paralelo | Dos cálculos independientes coinciden al redondear a 0,01 unidades. Pruebas de anulaciones, pérdidas, pendientes y correcciones superadas. Se documenta qué sigue sin poder evaluarse. |
| 1.5 · Evaluación | Días 71–90 | Informe trimestral y decisión sobre el siguiente ciclo | Comparar lectura, visitas recurrentes, tiempo invertido, calidad de datos y evolución de audiencia. Elegir una mejora para ampliar, una para corregir y una para retirar. |

### Primera semana

1. **Día 1.** Guardar una copia de las estadísticas disponibles y del registro. Anotar fecha, zona horaria y periodos cubiertos. Si una red no ofrece un dato, marcarlo como desconocido.
2. **Días 2 y 3.** Comparar Telegram con el registro. Revisar fecha original, enlace, cuota, unidades, estado y resultado. Conservar evidencia de cualquier cambio. Empezar desde ahora el seguimiento prospectivo del modelo.
3. **Día 4.** Recorrer desde el móvil el camino X → partido → registro. Probar también un día sin partidos y una caída del proveedor. Anotar tiempos y puntos de abandono.
4. **Día 5.** Revisar diez mensajes recientes, clasificarlos por utilidad y contar cuántas alertas habría evitado el nuevo protocolo.
5. **Días 6 y 7.** Resolver discrepancias prioritarias, elegir dirección visual, fijar responsables y preparar tres piezas con un mismo encuentro. Revisar condiciones de plataformas y avisos aplicables antes de difundir nuevos formatos.

## Manual de marca 1.1 · Contenido propuesto

**Personalidad.** Analista deportivo cercano, preciso y tranquilo. Frases cortas y palabras cotidianas. Diferenciar dato observado, interpretación e incertidumbre. Misma voz en una buena semana y en una mala. Evitar urgencia, promesas, presión para recuperar pérdidas e imágenes de dinero.

**Identidad visual.** Probar primero el logo actual en avatar, cabecera y marca de agua. Documentar versiones clara, oscura y monocroma, área de seguridad, tamaño mínimo y usos incorrectos. Mantener de partida Inter, fondo #0A0A0A, superficie #101010 y texto #F5F5F5. Reservar #00FF7F para la acción principal y #FF6B6B para pérdidas o errores acompañados de texto. Probar sin dorado para reducir ruido. Comprobar contraste y lectura con brillo bajo.

**Plantillas.** Previa de partido, dato explicado, resultado y balance mensual. Cada una tendrá versión móvil y para X, archivo editable, ejemplo con texto largo, fuente, periodo, muestra y espacio para avisos. Probar un mes negativo y una selección anulada en el generador actual antes de aprobarlas. Un único lugar para actualizar colores y tipografía.

**Ejemplo de voz.** «El promedio de remates subió, pero dos partidos explican casi todo el cambio. Vamos a mirar qué ocurre si los separamos». Usar únicamente con datos que lo respalden.

## Telegram · Una notificación debe aportar información nueva

- Fijado de bienvenida con propósito, frecuencia, registro, metodología y recursos de ayuda. Revisar sus enlaces cada mes.
- Agrupar selecciones compatibles en un parte. Máximo un parte ordinario al día y un segundo aviso solo ante un cambio material que requiera atención. Si no hay nada útil, silencio. No imponer una cantidad mínima de apuestas.
- Conservar el contenido original y añadir al pie el resultado con fecha y hora. Si cambia un dato relevante, registrar valor anterior, corrección y motivo. No eliminar mensajes fallidos. Un cambio urgente se comunica por separado.
- Un balance mensual sustituye al parte de ese día o se integra en él. El detalle semanal queda en la web. Sin celebraciones separadas, recordatorios repetidos ni mensajes para anunciar que no hay mensaje.
- Registrar manualmente vistas a las 24 horas durante cuatro semanas. Si no se conoce el número de bajas, medir variación neta y etiquetarla correctamente.

**Borrador de fijado**

> Bienvenido a SigmaBet. Aquí publicamos análisis de fútbol y un resumen mensual. Algunos días no habrá mensajes. En cada análisis explicamos el motivo y el principal riesgo. Puedes revisar todos los resultados, incluidas las pérdidas, en sigmabet.es/registro y el método en sigmabet.es/metodologia. Solo para mayores de 18 años. Apostar implica riesgo de pérdida y adicción.

**Estructura del parte**  
Fecha, hora y zona · partido y mercado · cuota observada y hora de captura · unidades registradas · argumento en dos líneas · principal incertidumbre · enlace permanente al análisis · avisos aplicables. Añadir el cierre sin alterar lo publicado.

## X · Reactivación con tres piezas semanales

| Semana | Martes · Explicación | Viernes · Previa | Lunes siguiente · Revisión |
|---|---|---|---|
| 1 | Cómo leer el registro, incluidas las pérdidas | Un dato del partido y su muestra | Qué ocurrió y qué interpretamos mal |
| 2 | Por qué acierto y balance pueden divergir | Local y visitante, con contexto | Revisar el dato con el resultado |
| 3 | Cómo engaña una muestra pequeña | Qué cambia con una baja confirmada | Qué parte del análisis sigue en pie |
| 4 | Por qué descartamos un partido | Una pregunta para observar la jornada | Balance completo del mes |

Ajustar al calendario. Publicar una idea que se entienda sin salir de X. Enlazar la ficha cuando amplíe la explicación. Reservar dos bloques de 15 minutos para responder preguntas reales. Reutilizar la investigación de la web. Abrir otra red solo tras cuatro semanas sostenibles y con tiempo asignado.

**Primer post propuesto**  
«Volvemos a publicar en X. Cada semana vamos a elegir un partido, explicar qué vemos en los datos y volver después del pitido final para comprobar en qué acertamos y en qué nos equivocamos. Nuestro historial completo está en sigmabet.es/registro».

**Reparto provisional de cinco horas semanales**  
Dos horas para análisis y fuentes, una para preparar las tres piezas, media hora para respuestas, una hora para conciliar datos y media hora para medir. Si falta tiempo, reducir primero la frecuencia de X y conservar la revisión de resultados.

## Web · Tres preguntas que debe responder

1. **¿Qué puedo consultar hoy?** Inicio con la próxima previa disponible, fecha de actualización y acceso al calendario. Si no hay previa reciente, mostrar la última revisión fechada. Mantener el lema y una invitación a Telegram después de demostrar utilidad.
2. **¿Por qué importa este dato?** Ficha con hora local, tres datos con fuente y muestra, interpretación, principal limitación y revisión posterior al partido. Separar previsión deportiva de selección publicada. Señalar datos ausentes o antiguos.
3. **¿Cómo les ha ido realmente?** Registro con periodo visible, apuestas cerradas, unidades, rendimiento sobre lo apostado, caída máxima y pendientes aparte. Histórico completo accesible con un toque. Explicar cada métrica en lenguaje sencillo.

**Pruebas antes de publicar**  
Comprobar pantallas de 360, 390 y 1440 píxeles, navegación por teclado, texto ampliado, conexión lenta, errores de red y enlaces compartidos. Verificar que un fallo de carga nunca se muestra como un balance de cero. Conservar avisos y acceso a juego responsable. Medir aperturas de ficha, registro y salidas a Telegram de forma agregada. Un clic no demuestra un alta.

## Rendimiento · Qué se puede demostrar

Separar tres cuentas desde el día 1. Las apuestas publicadas, las simulaciones del modelo y los gastos e ingresos del proyecto deben tener informes distintos. Una simulación nunca pasa a formar parte del historial real.

- Guardar identificador, hora, enlace original, mercado y reglas, cuota disponible y fuente, unidades, tipo de selección, versión del método, resultado y correcciones. Para combinadas, registrar cada selección y su tratamiento si se anula.
- Informar del resultado neto en unidades, volumen, número de apuestas y rendimiento. Propuesta de cálculo del yield = 100 × unidades netas / unidades de apuestas liquidadas con riesgo efectivo. Explicitar tratamiento de nulas, excluir pendientes y mostrar «sin datos» si el denominador es cero. Conciliar con el criterio histórico antes de cambiarlo.
- Medir la mayor caída acumulada desde un máximo previo. Comparar cuotas de cierre solo para el mismo mercado, línea y reglas. Publicar cobertura y señalar aproximaciones. Desglosar simples y combinadas sin escoger solo segmentos favorables.
- Congelar reglas antes del siguiente periodo de evaluación. Comparar ambos motores y una referencia de mercado con la misma información disponible antes del partido. Medir calibración, error probabilístico y resultados simulados con incertidumbre agrupada por encuentro. Si se hacen cambios, reservar un nuevo periodo independiente.
- Si faltan cuotas verificables o el resultado sigue siendo incierto, mantener el buscador en privado. Una racha positiva o el fin del trimestre no validan un modelo. No fijar una cuota de beneficios ni aumentar exposición para alcanzar metas.
- Para el proyecto, anotar costes mensuales, ingresos y horas. Antes de plantear suscripciones o acuerdos comerciales, revisar demanda, costes, conflictos de interés y encaje jurídico con asesoramiento especializado.

**Prueba concreta para la versión 1.0**

En la copia local, `calculateSummary` de [api/registro.js](../api/registro.js) suma el beneficio de todas las filas y cuenta en el volumen las filas cerradas, incluidas las nulas. Revisar si coincide con la web y el balance mensual. Con una ganada a cuota 2,50, una perdida, una nula y una pendiente, todas de una unidad, el neto liquidado es +0,50. El rendimiento es 16,67 % contando la nula en el volumen y 25 % excluyéndola. Documentar la convención, aplicarla por igual a todos los periodos y explicar cualquier recálculo. Este ejemplo es ficticio.

## Cuadro de seguimiento

Metas de trabajo para crecimiento orgánico, sin base histórica suficiente para hacer previsiones. Revisarlas al día 28. Si una meta de audiencia queda lejos, revisar el contenido y la distribución sin incrementar las apuestas.

| Indicador | Inicio | Día 30 | Día 60 | Día 90 |
|---|---:|---:|---:|---:|
| Suscriptores de Telegram | 59 | 65 | 75 | 90 |
| Seguidores de X | 16 | 25 | 40 | 60 |
| Vistas a 24 h por mensaje de Telegram, mediana | Sin medir | Medir base | Mantener base | Superar base en 10 % |
| Publicaciones originales de X, acumuladas desde el relanzamiento | 0 | 6 | 18 | 30 |
| Visitas semanales a fichas desde X | Sin medir | Medir base | Comparar | Superar base en 20 % |
| Selecciones nuevas registradas antes del inicio | Sin auditar | 100 % | 100 % | 100 % |
| Alertas ordinarias duplicadas | Sin auditar | 0 | 0 | 0 |

Tomar como base las dos primeras semanas activas y comparar periodos de igual duración. Si el punto inicial es cero, informar del cambio absoluto. Si hay pocos mensajes, mostrar el recuento individual. Cuando la medición lo permita, revisar también visitas recurrentes y bajas por semana.

**Revisión semanal de 20 minutos**  
¿Dónde se atasca la gente? ¿Qué pieza llevó lectores a una ficha? ¿Qué aviso se podría haber evitado? ¿Hay discrepancias en el balance? Elegir un solo cambio, anotar el efecto esperado y revisarlo la semana siguiente.

## Meses 4 a 12

- **1.6 · Meses 4–6.** Si el registro es fiable, automatizar comprobaciones, borradores y alertas internas de datos obsoletos. Mantener revisión humana antes de publicar. Probar una sola mejora elegida por usuarios recurrentes.
- **1.7 · Meses 7–9.** Si hay capacidad, probar durante cuatro semanas un formato nuevo o una segunda competición. Medir visitas útiles por hora invertida y calidad de datos. Retirarlo si deteriora la cobertura actual.
- **2.0 · Meses 10–12.** Publicar una revisión anual con errores, correcciones y resultados completos. Decidir si se mantiene el modelo gratuito, se profundiza en estadísticas o se estudia una oferta comercial. Ajustar objetivos de audiencia con el crecimiento observado.

## Decisiones para cerrar el plan

Confirmar público, países, propuesta de valor, tiempo y presupuesto, responsables, criterios de selección, métricas históricas, límite de avisos, identidad visual, exposición personal y aspiración comercial. La primera versión no requiere comprar herramientas ni publicar cambios en producción.
