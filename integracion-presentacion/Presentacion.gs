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
            const slide = piece.visual ? master.appendSlide(SlidesApp.PredefinedLayout.BLANK) : master.appendSlide(templates[piece.template]);
            try {
              slide.getNotesPage().getSpeakerNotesShape().getText().setText('GESTION-2026:'+marker);
              if(piece.visual) drawManagementSlide_(slide,piece,master.getPageWidth(),master.getPageHeight());
              else for (const [key,value] of Object.entries(piece.fields)) {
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
  const groups = [
    {title:future?'Alcance previsto':'Alcance',kinds:future?['alcance_estimado']:['alcance'],description:data.reachDescription},
    {title:future?'Medidas previstas':'Medidas implementadas',kinds:future?[]:['implementacion','especifico'],description:future?data.plannedActions||data.design:data.actions},
    {title:future?'Avances y proyección':'Resultados',kinds:future?[]:['resultado'],description:future?data.projection:data.results||data.goals}
  ];
  const project = slideText_(data.name,105);
  const pieces=[{visual:true,title:'Presentación del programa',project,status:data.status,description:'',blocks:[
    {label:'Descripción',value:slideText_(data.description,330)},
    {label:'Problemática',value:slideText_(data.diagnosis,330)},
    {label:'Objetivo',value:slideText_(data.objective,330)}
  ].filter(b=>b.value)}];
  // For each dimension, use at most three informative metrics. Do not mix units on a common scale.
  for(const group of groups){
    const applicable=metrics.filter(m=>group.kinds.includes(m.kind)&&(future?Number.isFinite(m.estimated):Number.isFinite(m.y2026)||Number.isFinite(m.y2025)));
    const ordered=applicable.filter(m=>!/^Escuelas · Regional|^Escuelas de gestión|^Escuelas secundarias|^Escuelas técnico|^Escuelas primarias|^Otras escuelas/.test(m.label));
    const selected=(ordered.length?ordered:applicable).slice().sort((a,b)=>Number(Number.isFinite(b.y2025)&&Number.isFinite(b.y2026))-Number(Number.isFinite(a.y2025)&&Number.isFinite(a.y2026))).slice(0,3);
    if(!group.description&&!selected.length)continue;
    pieces.push({visual:true,title:group.title,project,status:data.status,description:slideText_(group.description,380),metrics:selected,future});
  }
  return pieces;
}
function drawManagementSlide_(slide,piece,w,h) {
  const ink='#29293d',accent='#871464',muted='#665b66',pale='#e6d6e1';
  slide.getBackground().setSolidFill('#FFFFFF');
  const sx=w/720,sy=h/405;
  function shape(x,y,ww,hh,color){
    const obj=slide.insertShape(SlidesApp.ShapeType.RECTANGLE,x*sx,y*sy,ww*sx,hh*sy);
    obj.getFill().setSolidFill(color);obj.getBorder().setTransparent();return obj;
  }
  function txt(value,x,y,ww,hh,size,bold=false,color=ink){
    const obj=slide.insertTextBox(String(value||''),x*sx,y*sy,ww*sx,hh*sy);
    obj.getText().getTextStyle().setFontFamily('Arial').setFontSize(size*Math.min(sx,sy)).setBold(bold).setForegroundColor(color);
    return obj;
  }
  shape(0,0,720,7,accent);
  txt('SUBSECRETARÍA DE EDUCACIÓN SECUNDARIA · SANTA FE',30,12,660,24,10,true,accent);
  txt(piece.project,30,35,660,45,19,true);
  txt(piece.title,30,79,660,29,17,true,accent);
  txt(slideText_(piece.status,80),30,106,660,24,10,false,muted);
  if(piece.blocks){
    let y=135;
    for(const block of piece.blocks){
      txt(block.label,30,y,130,21,12,true,accent);
      txt(block.value,155,y,525,73,13,false);
      y+=76;
    }
  }else{
    const metrics=piece.metrics||[];
    if(piece.description)txt(piece.description,30,133,660,88,13,false);
    let y=piece.description?223:142;
    const rowH=Math.min(75,(370-y)/Math.max(metrics.length,1));
    for(const metric of metrics){
      const unit=metric.unit==='Cantidad'?'':metric.unit;
      const format=n=>Number(n).toLocaleString('es-AR',{maximumFractionDigits:6})+(unit?' '+unit:'');
      txt(slideText_(metric.label,95),30,y,230,rowH-4,11,true);
      if(!piece.future&&Number.isFinite(metric.y2025)&&Number.isFinite(metric.y2026)&&metric.y2025>=0&&metric.y2026>=0){
        const max=metric.unit==='Porcentaje'?100:Math.max(metric.y2025,metric.y2026,1);
        for(const [j,year,value,color] of [[0,'2025',metric.y2025,pale],[1,'2026',metric.y2026,accent]]){
          const yy=y+j*rowH/2;
          txt(year,260,yy,45,rowH/2,10,true);
          const bw=185*value/max;
          if(bw>0)shape(310,yy+5,bw,Math.min(10,rowH/2-3),color);
          txt(format(value),505,yy,175,rowH/2,10,true);
        }
      }else{
        const v=piece.future?metric.estimated:metric.y2026??metric.y2025;
        const period=piece.future?'Estimado '+(metric.estimatedPeriod||''):metric.y2026!=null?'2026':'2025';
        txt(format(v)+' · '+slideText_(period,50),260,y,420,rowH-4,14,true,accent);
      }
      y+=rowH;
    }
  }
  shape(30,380,660,1,pale);
  txt('Informe Anual de Gestión 2026 · Fuente: información declarada por el referente',30,383,660,20,9,false,muted);
}

function activarActualizacionDePresentacion() {
  if (!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='procesarInformes')) {
    ScriptApp.newTrigger('procesarInformes').timeBased().everyMinutes(5).create();
  }
}
