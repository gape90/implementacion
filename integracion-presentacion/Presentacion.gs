const MANAGEMENT_HEADER_LOGOS = [
  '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'
].join('');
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
  const indicatorGroups = [];
  for(const group of groups){
    const applicable=metrics.filter(m=>group.kinds.includes(m.kind)&&(future?Number.isFinite(m.estimated):Number.isFinite(m.y2026)||Number.isFinite(m.y2025)));
    const totals=applicable.filter(m=>!/^Escuelas · Regional|^Escuelas de gestión|^Escuelas secundarias|^Escuelas técnico|^Escuelas primarias|^Otras escuelas/.test(m.label));
    const selected=(totals.length?totals:applicable).slice().sort((a,b)=>Number(Number.isFinite(b.y2025)&&Number.isFinite(b.y2026))-Number(Number.isFinite(a.y2025)&&Number.isFinite(a.y2026))).slice(0,3);
    const value=slideText_(group.description,340);
    if(value) blocks.push({label:group.title,value});
    indicatorGroups.push(selected.map(metric=>({label:slideText_(metric.label,100),metric,future})));
  }
  blocks.push(...indicatorGroups.flatMap(group=>group.slice(0,1)),...indicatorGroups.flatMap(group=>group.slice(1)));
  const pages=[{visual:true,project,status:data.status,blocks:[]}];
  let used=0;
  for(const block of blocks){
    const baseHeight=block.metric ? (comparableYears_(block) ? 77 : 62) : Math.max(43,Math.ceil(block.value.length/74)*16+24);
    if(used+baseHeight>254){
      if(pages.length===4)break;
      pages.push({visual:true,project,status:data.status,blocks:[]});
      used=0;
    }
    const page = pages[pages.length-1];
    block.featured = Boolean(block.metric && !page.blocks.some(row=>row.metric) && used+108<=254);
    block.height = block.featured ? 108 : baseHeight;
    page.blocks.push(block);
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
  const logos = Utilities.newBlob(Utilities.base64Decode(MANAGEMENT_HEADER_LOGOS),'image/png','Logos institucionales');
  slide.insertImage(logos,30*sx,7*sy,160*sx,(160*63/191)*sy).setTitle('Modo Secundaria y Santa Fe Provincia');
  txt('Gestión Secundaria 2026',199,19,488,24,12,true,accent);
  txt(piece.project,30,48,660,45,piece.project.length<67?25:19,true);
  txt(slideText_(piece.status,100),30,94,660,20,11,false,muted);
  let y=117;
  for(const row of piece.blocks){
    shape(30,y,660,row.height-5,row.featured?'#F4E8F2':'#FBF6F9');
    if(row.featured)shape(30,y,4,row.height-5,accent);
    txt(row.label,39,y+1,642,21,12,true,accent);
    if(row.metric){
      const m=row.metric;
      const suffix={Cantidad:'',Porcentaje:' %',Pesos:' pesos',Horas:' h'}[m.unit] ??
        (m.unit ? ' '+slideText_(m.unit,42) : '');
      const format=n=>n.toLocaleString('es-AR',{maximumFractionDigits:8})+suffix;
      if(comparableYears_(row)){
        const values=[m.y2025,m.y2026];
        const lo=Math.min(0,...values);
        const hi=Math.max(m.unit==='Porcentaje'&&lo===0?100:0,...values);
        const scale=hi===lo?1:hi-lo;
        if (row.featured) {
          txt(slideText_(format(m.y2026),32),40,y+26,208,46,31,true,accent);
          txt('Dato informado en 2026',40,y+72,208,20,11,false,muted);
        }
        const chartLeft=row.featured?300:111, chartWidth=row.featured?215:385;
        const zero=chartLeft-chartWidth*lo/scale;
        values.forEach((value,i)=>{
          const yy=y+(row.featured?34:23)+i*(row.featured?28:22);
          const end=zero+chartWidth*value/scale;
          txt(2025+i,row.featured?251:40,yy,55,19,11,true,muted);
          shape(chartLeft,yy+5,chartWidth,9,'#ECE0E9');
          if(hi>lo && value!==0)shape(Math.min(end,zero),yy+5,Math.abs(end-zero),9,i?accent:'#796086');
          if(lo<0)shape(zero-.5,yy+3,1,13,ink);
          txt(slideText_(format(value),47),row.featured?527:508,yy,row.featured?151:165,19,11,true,ink);
        });
      }else{
        const value=row.future?m.estimated:m.y2026??m.y2025;
        const period=row.future?['Estimación',m.estimatedPeriod].filter(Boolean).join(' · '):
          (m.y2026!=null?'2026':'2025');
        const percentage = m.unit==='Porcentaje' && value>=0 && value<=100;
        const mainWidth=row.featured&&percentage?190:310;
        txt(slideText_(format(value),row.featured?39:52),39,y+21,mainWidth,row.featured?51:31,row.featured?32:19,true,accent);
        txt(slideText_(period,85),row.featured?42:343,y+(row.featured?75:24),row.featured?640:327,22,12,false,muted);
        if(row.featured&&percentage){
          shape(245,y+48,385,15,'#ECE0E9');
          if(value>0)shape(245,y+48,385*value/100,15,accent);
        }
      }
    }else{
      txt(row.value,39,y+19,636,row.height-23,13);
    }
    y+=row.height;
  }
  shape(30,380,660,1,pale);
  txt('Informe Anual de Gestión 2026 · Fuente: información declarada por el referente',30,383,660,20,9,false,muted);
}

function comparableYears_(row) {
  return !row.future && Number.isFinite(row.metric.y2025) && Number.isFinite(row.metric.y2026);
}

function activarActualizacionDePresentacion() {
  if (!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()==='procesarInformes')) {
    ScriptApp.newTrigger('procesarInformes').timeBased().everyMinutes(5).create();
  }
}
