
function prepararPilotoPresentacion() {
  const props=PropertiesService.getScriptProperties();
  const occupied=MASTER_KEYS.filter(key=>props.getProperty(key));
  if(occupied.length) throw new Error('El proyecto ya tiene una configuración de destino.');
  const folder=DriveApp.createFolder('Prueba técnica · Presentación maestra 2026');
  const incoming=folder.createFolder('Ingresos ficticios');
  const book=SpreadsheetApp.create('Registro piloto · Gestión Secundaria 2026');
  DriveApp.getFileById(book.getId()).moveTo(folder);
  const template=SlidesApp.create('Plantilla · Gestión Secundaria 2026');
  DriveApp.getFileById(template.getId()).moveTo(folder);
  const firstModel=template.getSlides()[0];
  firstModel.getPageElements().forEach(element=>element.remove());
  buildProjectModel_(firstModel,0);
  buildProjectModel_(template.appendSlide(SlidesApp.PredefinedLayout.BLANK),1);
  buildProjectModel_(template.appendSlide(SlidesApp.PredefinedLayout.BLANK),2);
  template.saveAndClose();
  const master=SlidesApp.create('Gestión Secundaria 2026 · Presentación maestra piloto');
  DriveApp.getFileById(master.getId()).moveTo(folder);
  const cover=master.getSlides()[0];
  cover.getPageElements().forEach(e=>e.remove());
  cover.getBackground().setSolidFill('#95116B');
  masterBand_(cover,405);
  masterText_(cover,'Gestión Secundaria 2026',40,118,640,61,35,'#FFFFFF',true);
  masterText_(cover,'Subsecretaría de Educación Secundaria',40,194,640,39,20,'#FFFFFF',false);
  masterBox_(cover,40,271,300,78,'#FFFFFF',true);
  masterLogos_(cover,63,287,191);
  masterText_(cover,'Piloto con datos ficticios',40,365,640,26,10,'#FFFFFF',false);
  const masterId=master.getId();
  master.saveAndClose();
  props.setProperties({
    REPORTS_ROOT_ID:incoming.getId(),
    REPORTS_SHEET_ID:book.getId(),
    SLIDES_MASTER_ID:masterId,
    SLIDES_TEMPLATE_ID:template.getId()
  });
  const fixtures=[
    {
      id:'prueba-maestra-implementado-01',name:'Tutorías de continuidad escolar',status:'En implementación',
      receivedAt:'2026-12-05T10:00:00Z',objective:'Acompañar a estudiantes con materias pendientes.',
      actions:'Organizar tutorías semanales y acordar el seguimiento de la asistencia.',
      results:'En 2026 participaron 420 estudiantes en 18 escuelas.',
      metrics:[{kind:'alcance',label:'Estudiantes que participaron en tutorías',unit:'Cantidad',y2025:300,y2026:420,note:'Participantes únicos por ciclo lectivo.'}]
    },
    {
      id:'prueba-maestra-diseno-02',name:'Red de estudiantes tutores',status:'A implementar en el ciclo lectivo 2027',
      receivedAt:'2026-12-05T10:05:00Z',objective:'Acompañar la transición al primer año con tutorías entre pares.',
      plannedActions:'Seleccionar escuelas y acordar el calendario con sus equipos directivos.',
      projection:'Alcance previsto para 2027: 12 escuelas y 240 estudiantes.',
      metrics:[{kind:'alcance_estimado',label:'Escuelas',unit:'Cantidad',estimated:12,estimatedPeriod:'2027'}]
    }
  ];
  for(const row of fixtures){
    const target=incoming.createFolder(row.name);
    target.setDescription('Informe 2026: '+row.id);
    target.createFile(REPORT_FILENAME,JSON.stringify(row),'application/json');
  }
  console.log('PILOTO: '+JSON.stringify({folder:folder.getUrl(),sheet:book.getUrl(),slides:'https://docs.google.com/presentation/d/'+masterId+'/edit'}));
}

function masterText_(slide,text,x,y,w,h,size,color,bold){
  const shape=slide.insertTextBox(text,x,y,w,h);
  shape.setContentAlignment(SlidesApp.ContentAlignment.MIDDLE);
  shape.getText().getTextStyle().setFontFamily('Arial').setFontSize(size).setForegroundColor(color).setBold(bold);
  return shape;
}
function masterBox_(slide,x,y,w,h,color,rounded){
  const type=rounded?SlidesApp.ShapeType.ROUND_RECTANGLE:SlidesApp.ShapeType.RECTANGLE;
  const shape=slide.insertShape(type,x,y,w,h);
  shape.getFill().setSolidFill(color);
  shape.getBorder().setTransparent();
  return shape;
}
function masterBand_(slide,height){
  const palette=['#95116B','#9C1769','#A51F66','#AE2663','#B7325D','#C23D55','#C9474D','#D25040','#DA5934','#E26225','#E86A16','#EC7106'];
  palette.forEach((hex,i)=>masterBox_(slide,i*60,0,60.2,height,hex,false));
}
function masterLogos_(slide,x,y,provinceX){
  const coords=[[x,y,58,25],[provinceX,y+2,90,23]];
  MASTER_BRAND_LOGOS.forEach((uri,i)=>{
    const data=uri.slice(uri.indexOf(',')+1);
    const image=Utilities.newBlob(Utilities.base64Decode(data),'image/jpeg');
    const [left,top,width,height]=coords[i];
    slide.insertImage(image,left,top,width,height);
  });
}
function buildProjectModel_(s,type){
  s.getBackground().setSolidFill('#FFFFFF');
  masterBand_(s,86);
  masterText_(s,'Gestión Secundaria 2026',31,10,654,24,12,'#FFFFFF',true);
  masterText_(s,'{{PROYECTO}}',31,34,654,42,21,'#FFFFFF',true);
  masterLogos_(s,37,100,590);
  masterText_(s,'{{ESTADO}}',155,104,407,26,11,'#95116B',true);
  if(type===1){
    masterText_(s,'{{INDICADOR}}',39,146,640,39,18,'#29293D',true);
    masterBox_(s,40,199,297,94,'#F8E9F3',true);
    masterBox_(s,382,199,297,94,'#FFF1E4',true);
    masterText_(s,'2025',58,205,250,24,13,'#95116B',true);
    masterText_(s,'2026',400,205,250,24,13,'#95116B',true);
    masterText_(s,'{{VALOR_2025}}',58,233,255,49,28,'#29293D',true);
    masterText_(s,'{{VALOR_2026}}',400,233,255,49,28,'#29293D',true);
    masterText_(s,'{{UNIDAD}}',39,304,640,25,12,'#29293D',false);
    masterText_(s,'{{ACLARACION}}',39,336,640,45,11,'#504A59',false);
  }else{
    masterText_(s,'Propósito',33,147,308,32,17,'#95116B',true);
    masterText_(s,type===2?'Próximos pasos':'Acción principal',375,147,308,32,17,'#95116B',true);
    masterText_(s,'{{OBJETIVO}}',33,183,308,112,15,'#29293D',false);
    masterText_(s,'{{ACCION}}',375,183,308,112,15,'#29293D',false);
    masterBox_(s,39,306,641,76,type===2?'#F8E9F3':'#FFF1E4',true);
    masterText_(s,'{{DESTACADO}}',56,313,607,62,16,'#29293D',true);
  }
}
