# Presentación maestra de Gestión Secundaria 2026

La recepción del formulario conserva el PDF y los adjuntos en Drive. Los envíos nuevos incluyen un resumen estructurado en la subcarpeta privada del proyecto. Los reintentos respetan el identificador del informe.

`Recepcion.gs` sustituye el código del proyecto receptor cuando se habilite la captura. El receptor acepta la versión de formulario anterior, que envía el PDF y los adjuntos solamente. `Presentacion.gs` se ejecuta en otro proyecto de Apps Script con acceso administrativo a Sheets y Slides.

## Configuración de prueba

En propiedades del proyecto de presentación, cargar `REPORTS_ROOT_ID`, `REPORTS_SHEET_ID`, `SLIDES_MASTER_ID` y `SLIDES_TEMPLATE_ID`. Usar una carpeta privada, una planilla de prueba y una presentación maestra con la portada. La presentación maestra y la plantilla deben tener el mismo tamaño.

La plantilla contiene tres diapositivas editables en este orden, con el diseño institucional del piloto.

1. Proyecto implementado, con marcadores `{{PROYECTO}}`, `{{ESTADO}}`, `{{OBJETIVO}}`, `{{ACCION}}` y `{{DESTACADO}}`.
2. Comparación de años, con `{{PROYECTO}}`, `{{ESTADO}}`, `{{INDICADOR}}`, `{{VALOR_2025}}`, `{{VALOR_2026}}`, `{{UNIDAD}}` y `{{ACLARACION}}`. Usar dos valores editables, con fuente y unidad visibles cuando estén disponibles.
3. Proyecto en diseño, con `{{PROYECTO}}`, `{{ESTADO}}`, `{{OBJETIVO}}`, `{{ACCION}}` y `{{DESTACADO}}`.

Ejecutar `procesarInformes` con proyectos ficticios y volver a ejecutarlo para verificar que las diapositivas se incorporen una sola vez. El proceso crea la pestaña Presentación maestra si todavía no existe. Los informes que llegaron con solo PDF requieren una carga inicial aparte.

Una vez aprobada la prueba, `activarActualizacionDePresentacion` instala el disparador de cinco minutos. La presentación maestra se descarga desde Google Slides como un único archivo .pptx.
