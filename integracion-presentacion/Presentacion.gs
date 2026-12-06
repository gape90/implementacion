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
  return (prefix.replace(/\s+\S*$/,'') || prefix)+'…';
}

function projectSlides_(data) {
  const future = /^A implementar/i.test(data.status);
  const metrics = Array.isArray(data.metrics) ? data.metrics : [];
  const groups = [
    {title:future?'Alcance previsto':'Alcance',kinds:future?['alcance_estimado']:['alcance'],description:data.reachDescription},
    {title:future?'Medidas previstas':'Medidas implementadas',kinds:future?[]:['implementacion','especifico'],description:future?data.plannedActions||data.design:data.actions},
    {title:future?'Avances y proyección':'Resultados',kinds:future?[]:['resultado'],description:future?data.projection:data.results||data.goals}
  ];
  const project = slideText_(data.name,140);
  const blocks=[
    {label:'Descripción',value:slideText_(data.description,220)},
    {label:'Problemática',value:slideText_(data.diagnosis,240)},
    {label:'Objetivo',value:slideText_(data.objective,240)}
  ].filter(b=>b.value);
  for(const group of groups){
    const applicable=metrics.filter(m=>group.kinds.includes(m.kind)&&(future?Number.isFinite(m.estimated):Number.isFinite(m.y2026)||Number.isFinite(m.y2025)));
    const totals=applicable.filter(m=>!/^Escuelas · Regional|^Escuelas de gestión|^Escuelas secundarias|^Escuelas técnico|^Escuelas primarias|^Otras escuelas/.test(m.label));
    const selected=(totals.length?totals:applicable).slice().sort((a,b)=>Number(Number.isFinite(b.y2025)&&Number.isFinite(b.y2026))-Number(Number.isFinite(a.y2025)&&Number.isFinite(a.y2026))).slice(0,3);
    const value=slideText_(group.description,340);
    if(value) blocks.push({label:group.title,value});
    for(const metric of selected) blocks.push({label:slideText_(metric.label,100),metric,future});
  }
  const pages=[{visual:true,project,status:data.status,blocks:[]}];
  let used=0;
  for(const block of blocks){
    block.height=block.metric?58:Math.max(45,Math.ceil(block.value.length/74)*16+24);
    if(used+block.height>254){
      if(pages.length===4)break;
      pages.push({visual:true,project,status:data.status,blocks:[]});
      used=0;
    }
    pages[pages.length-1].blocks.push(block);
    used+=block.height;
  }
  return pages;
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
  txt(piece.project,30,35,660,49,piece.project.length<67?25:19,true);
  txt(slideText_(piece.status,100),30,86,660,22,11,false,muted);
  let y=117;
  for(const row of piece.blocks){
    shape(30,y,660,row.height-5,'#FBF6F9');
    txt(row.label,39,y+1,642,21,12,true,accent);
    if(row.metric){
      const m=row.metric;
      const format=n=>Number(n).toLocaleString('es-AR',{maximumFractionDigits:8})+
        ({Cantidad:'', Porcentaje:' %', Pesos:' pesos', Horas:' h'}[m.unit] ?? (m.unit?' '+m.unit:''));
      const known=row.future?[['Estimación '+(m.estimatedPeriod||''),m.estimated]]:
        [[2025,m.y2025],[2026,m.y2026]].filter(([,n])=>Number.isFinite(n));
      const max=Math.max(1,...known.map(([,n])=>n));
      known.forEach(([period,n],i)=>{
        const x=39+320*i, label=slideText_(period+'   '+format(n),105);
        txt(label,x,y+20,318,20,12,true);
        if(known.length===2&&known.every(([,v])=>v>=0)&&n>0){
          shape(x+4,y+44,Math.min(280,280*n/max),4,i?accent:'#A67C99');
        }
      });
    }else{
      txt(row.value,39,y+19,636,row.height-23,13);
    }
    y+=row.height;
  }
  shape(30,380,660,1,pale);
  txt('Informe Anual de Gestión 2026 · Fuente: información declarada por el referente',30,383,660,20,9,false,muted);
}

function activarActualizacionDePresentacion() {
  if (!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='procesarInformes')) {
    ScriptApp.newTrigger('procesarInformes').timeBased().everyMinutes(5).create();
  }
}
