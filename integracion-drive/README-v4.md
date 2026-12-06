# Pase de V4 al sitio oficial

La publicación requiere aprobación. GitHub Pages sirve el formulario desde `main`. El Worker oficial de Cloudflare procesa los envíos y Google Apps Script guarda el informe y actualiza la presentación.

## Validación previa

- El entorno público de pruebas usa un Worker, una carpeta, una planilla y una presentación separados. Cargar únicamente ejemplos ficticios.
- El archivo `pruebas/index-v4.html` de esta rama genera PDF de forma local. Tiene deshabilitadas las conexiones externas.
- Ejecutar `node --test pruebas/compatibilidad-v4.test.mjs` para verificar el nombre del PDF, la restricción al origen oficial y el flujo de envío. Las llamadas de prueba a Turnstile y Google están simuladas.

## Orden del pase, después de la aprobación

1. Actualizar la implementación existente de `Recepcion.gs` y comprobar que acepta envíos antiguos y V4. Usar sus propiedades actuales para mantener el destino y la URL de producción.
2. Actualizar el Worker oficial con `integracion-drive/worker.mjs`, conservando sus variables, secretos y límite de frecuencia. El Worker suma `/descargar` para el PDF móvil y mantiene `/enviar` para el PDF y los adjuntos.
3. Actualizar el proyecto que genera la presentación con `Presentacion.gs`, conservando su activador y los archivos de la presentación maestra.
4. Publicar la versión aprobada del formulario en `main`.

La descarga móvil desde GitHub Pages envía el PDF al Worker oficial, que lo devuelve como archivo adjunto con su nombre. La carga de adjuntos y la copia automática usan el envío protegido por Turnstile.

Si se revierte la publicación, revertir primero GitHub Pages. La recepción V4 sigue admitiendo los envíos anteriores y se puede revisar cada servicio por separado sin restaurar ni borrar los archivos de Drive.
