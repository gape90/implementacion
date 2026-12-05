const REPORT_FILENAME = 'Datos del informe.json';
const MASTER_HEADERS = [
  'ID', 'Proyecto', 'Estado', 'Fecha de recepción', 'Carpeta',
  'Objetivo', 'Acciones', 'Resultados', 'Proyección', 'Indicadores JSON', 'Diapositivas'
];
const MASTER_KEYS = ['REPORTS_ROOT_ID','REPORTS_SHEET_ID','SLIDES_MASTER_ID','SLIDES_TEMPLATE_ID'];

function procesarInformes() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) return;
  try {
    const settings = PropertiesService.getScriptProperties();
    const config = Object.fromEntries(MASTER_KEYS.map(key => [key, settings.getProperty(key)]));
    if (MASTER_KEYS.some(key => !config[key]) || config.SLIDES_MASTER_ID === config.SLIDES_TEMPLATE_ID) {
      throw new Error('Configurá los cuatro identificadores del proyecto.');
    }
    const root = DriveApp.getFolderById(config.REPORTS_ROOT_ID);
    if (root.getSharingAccess() !== DriveApp.Access.PRIVATE) throw new Error('La carpeta de informes debe ser privada.');
    const book = SpreadsheetApp.openById(config.REPORTS_SHEET_ID);
    const sheet = book.getSheetByName('Presentación maestra') || book.insertSheet('Presentación maestra');
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(MASTER_HEADERS);
      sheet.setFrozenRows(1);
    }
    if (sheet.getRange(1,1,1,MASTER_HEADERS.length).getValues()[0].some((value,i)=>value!==MASTER_HEADERS[i])) {
      throw new Error('Los encabezados de Presentación maestra no coinciden.');
    }
    const rows = sheet.getLastRow() > 1 ? sheet.getRange(2,1,sheet.getLastRow()-1,MASTER_HEADERS.length).getValues() : [];
    const registered = new Map(rows.map((row,i) => [String(row[0]), {row:i+2, slides:row[10]}]));
    const master = SlidesApp.openById(config.SLIDES_MASTER_ID);
    const template = SlidesApp.openById(config.SLIDES_TEMPLATE_ID);
    if (master.getPageWidth() !== template.getPageWidth() || master.getPageHeight() !== template.getPageHeight()) {
      throw new Error('La plantilla y la presentación maestra deben tener el mismo tamaño.');
    }
    const templates = template.getSlides();
    if (templates.length !== 3) throw new Error('Se requieren tres modelos: resultados, comparación y en diseño.');
    const existing = new Map();
    for (const slide of master.getSlides()) {
      const notes = slide.getNotesPage().getSpeakerNotesShape()?.getText().asString() || '';
      const match = notes.match(/^GESTION-2026:([a-zA-Z0-9-]{10,80}):(\d+)/m);
      if (match) existing.set(match[1]+':'+match[2],slide.getObjectId());
    }
    const folders = root.getFolders();
    const pending = [];
    while (folders.hasNext()) {
      const folder = folders.next();
      if (folder.getName().startsWith('.informe-pendiente-')) continue;
      const files = folder.getFilesByName(REPORT_FILENAME);
      if (!files.hasNext()) continue;
      const file = files.next();
      if (file.getSize() > 1700000 || files.hasNext()) continue;
      try {
        const data = JSON.parse(file.getBlob().getDataAsString('UTF-8'));
        if (folder.getDescription() !== 'Informe 2026: '+data.id ||
            !/^[a-zA-Z0-9-]{10,80}$/.test(data.id) || registered.get(data.id)?.slides) continue;
        pending.push({data,folderUrl:folder.getUrl()});
      } catch (error) {
        console.warn('Se omitió un manifiesto de informe inválido.');
      }
    }
    pending.sort((a,b)=>String(a.data.receivedAt).localeCompare(String(b.data.receivedAt)));
    for (const {data,folderUrl} of pending.slice(0,8)) {
      try {
        const pieces = projectSlides_(data);
        let entry = registered.get(data.id);
        if (!entry) {
          const metrics = JSON.stringify(data.metrics);
          const row = [data.id,data.name,data.status,data.receivedAt,folderUrl,
            data.objective,data.actions||data.plannedActions,data.results||data.design,data.projection,
            metrics.length <= 49000 ? metrics : 'Consultar los indicadores completos en el archivo JSON de la carpeta.', ''];
          sheet.appendRow(row.map(safeCell_));
          entry={row:sheet.getLastRow(),slides:''};
          registered.set(data.id,entry);
          SpreadsheetApp.flush();
        }
        const ids = [];
        for (const [i,piece] of pieces.entries()) {
          const marker = data.id+':'+i;
          if (!existing.has(marker)) {
            const slide = master.appendSlide(templates[piece.template]);
            try {
              slide.getNotesPage().getSpeakerNotesShape().getText().setText('GESTION-2026:'+marker);
              for (const [key,value] of Object.entries(piece.fields)) {
                if (slide.replaceAllText('{{'+key+'}}',value,true) === 0) {
                  throw new Error('Marcador de plantilla ausente: '+key);
                }
              }
              existing.set(marker,slide.getObjectId());
            } catch (error) {
              slide.remove();
              throw error;
            }
          }
          ids.push(existing.get(marker));
        }
        // Save slides before declaring the row complete, so a retry can recover by its notes.
        master.saveAndClose();
        sheet.getRange(entry.row,11).setValue(ids.join(', '));
        SpreadsheetApp.flush();
        return; // Reopen the saved presentation on the next run.
      } catch (error) {
        console.error('Informe pendiente '+data.id+': '+error.message);
      }
    }
  } finally {
    lock.releaseLock();
  }
}

function safeCell_(value) {
  if (typeof value !== 'string') return value;
  return /^\s*[=+\-@]/.test(value) ? "'"+value : value;
}

function slideText_(value, max) {
  const text = String(value || '').replace(/\s+/g,' ').replace(/[{}]/g,'').trim();
  if (text.length <= max) return text;
  const prefix = text.slice(0,max-1);
  return prefix.replace(/\s+\S*$/,'')+'…';
}

function projectSlides_(data) {
  const future = /^A implementar/i.test(data.status);
  const metrics = Array.isArray(data.metrics) ? data.metrics : [];
  const fields = {
    PROYECTO:slideText_(data.name,105),
    ESTADO:slideText_(data.status,65),
    OBJETIVO:slideText_(data.objective||data.description,220),
    ACCION:slideText_(future?data.plannedActions||data.design:data.actions,240),
    DESTACADO:slideText_(future?data.projection:data.results,170)
  };
  if (!fields.DESTACADO) {
    const metric = metrics.find(m => future ? m.kind==='alcance_estimado' && m.estimated!=null : m.kind!=='alcance_estimado' && m.y2026!=null);
    if (metric) {
      const value = future ? metric.estimated : metric.y2026;
      const period = future ? 'estimación'+(metric.estimatedPeriod?' · '+metric.estimatedPeriod:'') : '2026';
      fields.DESTACADO=slideText_(metric.label+' · '+value+(metric.unit && metric.unit!=='Cantidad'?' '+metric.unit:'')+' ('+period+')',170);
    }
  }
  const pieces = [{template:future?2:0,fields}];
  const metric = metrics.find(m=>m.kind!=='alcance_estimado'&&m.y2025!=null&&m.y2026!=null);
  if (!future && metric) {
    pieces.push({template:1,fields:{
      PROYECTO:fields.PROYECTO,
      ESTADO:fields.ESTADO,
      INDICADOR:slideText_(metric.label,112),
      VALOR_2025:String(metric.y2025),
      VALOR_2026:String(metric.y2026),
      UNIDAD:slideText_(metric.unit==='Cantidad'?'':metric.unit,65),
      ACLARACION:slideText_(metric.note,145)
    }});
  }
  return pieces;
}

function activarActualizacionDePresentacion() {
  if (!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='procesarInformes')) {
    ScriptApp.newTrigger('procesarInformes').timeBased().everyMinutes(5).create();
  }
}
