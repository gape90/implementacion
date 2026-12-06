import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import vm from 'node:vm';
import worker from '../integracion-drive/worker.mjs';

const origin = 'https://gape90.github.io';
const workerOrigin = 'https://gestion-secundaria-2026.digitalgrama90.workers.dev';

const pdf = Buffer.from('%PDF-1.4\nPrueba de nombre de descarga\n%%EOF\n');
function downloadRequest({name = 'Informe_2026_Articulación_móvil.pdf', from = origin, bytes = pdf} = {}) {
  const body = new URLSearchParams({name,data:bytes.toString('base64')});
  return new Request(workerOrigin+'/descargar', {
    method:'POST', body,
    headers:{Origin:from,'Content-Length':String(Buffer.byteLength(body.toString()))}
  });
}

test('el sitio oficial recibe el PDF original con el nombre con tildes', async () => {
  const keys=[];
  const reply=await worker.fetch(downloadRequest(), {UPLOAD_RATE:{limit:async ({key})=>{
    keys.push(key); return {success:true};
  }}});
  assert.equal(reply.status,200);
  assert.equal(reply.headers.get('Content-Type'),'application/pdf');
  assert.match(reply.headers.get('Content-Disposition'),/attachment; filename="Informe_2026_Articulacion_movil\.pdf"/);
  assert.ok(reply.headers.get('Content-Disposition').includes("filename*=UTF-8''Informe_2026_Articulaci%C3%B3n_m%C3%B3vil.pdf"));
  assert.equal(reply.headers.get('Cache-Control'),'private, no-store');
  assert.deepEqual(Buffer.from(await reply.arrayBuffer()),pdf);
  assert.deepEqual(keys,['pdf:unknown']);
});

test('la descarga rechaza sitios y archivos ajenos y aplica el límite de frecuencia', async () => {
  const env = {UPLOAD_RATE:{limit:async ()=>({success:true})}};
  assert.equal((await worker.fetch(downloadRequest({from:'https://example.com'}),env)).status,404);
  assert.equal((await worker.fetch(downloadRequest({name:'../otro.pdf'}),env)).status,400);
  assert.equal((await worker.fetch(downloadRequest({bytes:Buffer.from('archivo inválido')}),env)).status,400);
  assert.equal((await worker.fetch(downloadRequest(),{UPLOAD_RATE:{limit:async ()=>({success:false})}})).status,429);
});

test('el envío mantiene Turnstile y sigue la respuesta de Google', async t => {
  const relay={TURNSTILE_SECRET:'valor-de-prueba', DRIVE_RELAY_SECRET:'clave-de-prueba',
    DRIVE_SCRIPT_URL:'https://script.google.com/macros/s/prueba/exec',
    UPLOAD_RATE:{limit:async ()=>({success:true})}};
  const report='{"id":"prueba-v4"}', calls=[];
  t.mock.method(globalThis,'fetch',async (url,init) => {
    calls.push([String(url),init.method]);
    if(calls.length===1)return Response.json({success:true,hostname:'gape90.github.io',action:'envio_informe'});
    if(calls.length===2){
      assert.equal(await new Response(init.body).text(),relay.DRIVE_RELAY_SECRET+'\n'+report);
      return new Response(null,{status:302,headers:{Location:'https://script.googleusercontent.com/respuesta'}});
    }
    return Response.json({ok:true});
  });
  const fixedLength=globalThis.FixedLengthStream;
  globalThis.FixedLengthStream=class extends TransformStream { constructor() { super(); } };
  t.after(()=>{if(fixedLength)globalThis.FixedLengthStream=fixedLength;else delete globalThis.FixedLengthStream;});
  const input=new Request(workerOrigin+'/enviar',{method:'POST',body:report,headers:{
    Origin:origin,'Content-Length':String(Buffer.byteLength(report)),'X-Drive-Verification':'token-de-prueba'
  }});
  const reply=await worker.fetch(input,relay);
  assert.deepEqual(await reply.json(),{ok:true});
  assert.deepEqual(calls.map(([,method])=>method),['POST','POST','GET']);
});

test('el formulario ofrece un solo botón y el ejemplo local no usa servicios externos', async () => {
  for (const name of ['../index.html','./index-v4.html']) {
    const html=await readFile(new URL(name,import.meta.url),'utf8');
    assert.equal((html.match(/id="redownload"/g)||[]).length,1);
    assert.ok(!html.includes('localPdfDownload'));
    const js=html.split('<script>')[1].split('</script>')[0];
    new vm.Script(js);
    if (name.startsWith('./')) {
      assert.match(js,/const DRIVE_UPLOAD_URL = '';/);
      assert.match(js,/const PDF_DOWNLOAD_URL = '';/);
    } else {
      assert.match(js,/location\.origin === 'https:\/\/gape90\.github\.io'/);
    }
  }
});
