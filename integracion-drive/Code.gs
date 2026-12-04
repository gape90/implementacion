const MIB = 1024 * 1024;
const VALID_ID = /^[a-zA-Z0-9-]{10,80}$/;
const ATTACHMENT_EXT = /\.(jpe?g|png|webp|pdf|docx?|xlsx?|pptx?)$/i;

function doPost(e) {
  const reply = data => ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
  const props = PropertiesService.getScriptProperties();
  const secret = props.getProperty('DRIVE_RELAY_SECRET');
  const folderId = props.getProperty('DRIVE_REPORTS_FOLDER_ID');
  let payload, files;
  try {
    if (!secret || !folderId || !e.postData || e.postData.length > 40 * MIB) {
      return reply({ok:false, code:'invalid'});
    }
    const body = e.postData.contents;
    const separator = body.indexOf('\n');
    if (separator !== secret.length || !sameSecret_(body.slice(0, separator), secret)) {
      return reply({ok:false, code:'invalid'});
    }
    payload = JSON.parse(body.slice(separator + 1));
    files = validateReport_(payload);
  } catch (error) {
    return reply({ok:false, code:'invalid'});
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return reply({ok:false, code:'retry'});
  let staging;
  try {
    const root = DriveApp.getFolderById(folderId);
    if (root.getName() !== 'Gestión Secundaria 2026' ||
        root.getSharingAccess() !== DriveApp.Access.PRIVATE) {
      return reply({ok:false, code:'configuration'});
    }
    const name = payload.name.trim().normalize('NFC');
    const existing = root.getFoldersByName(name);
    if (existing.hasNext()) {
      const previous = existing.next();
      if (!existing.hasNext() && previous.getDescription() === 'Informe 2026: ' + payload.id) {
        return reply({ok:true});
      }
      return reply({ok:false, code:'duplicate'});
    }
    staging = root.createFolder('.informe-pendiente-' + payload.id);
    staging.setDescription('Informe 2026: ' + payload.id);
    for (const file of files) staging.createFile(file);
    staging.setName(name);
    staging = null;
    return reply({ok:true});
  } catch (error) {
    if (staging) {
      try {
        staging.setTrashed(true);
      } catch (cleanupError) {
        console.error('No se pudo limpiar una carpeta de envío incompleto.');
      }
    }
    console.error('No se pudo finalizar un envío a Drive.');
    return reply({ok:false, code:'retry'});
  } finally {
    lock.releaseLock();
  }
}

function sameSecret_(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < b.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

function validateReport_(data) {
  if (!data || typeof data.id !== 'string' || !VALID_ID.test(data.id) ||
      typeof data.name !== 'string' || data.name.length > 140 || !data.name.trim() ||
      /^\.informe-pendiente-/i.test(data.name.trim()) || /[\x00-\x1f\x7f]/.test(data.name) ||
      !Array.isArray(data.attachments) || data.attachments.length > 5 ||
      !data.pdf || typeof data.pdf.name !== 'string' ||
      !/^Informe_2026_[\p{L}\p{N}_]+\.pdf$/u.test(data.pdf.name)) throw new Error();
  let total = 0;
  const names = new Set([data.pdf.name.toLowerCase()]);
  const pdf = decodeFile_(data.pdf, 2 * MIB, 'application/pdf');
  const signature = pdf.getBytes().slice(0, 5);
  if (String.fromCharCode.apply(null, signature) !== '%PDF-') throw new Error();
  const attachments = data.attachments.map(file => {
    if (!file || typeof file.name !== 'string' || !ATTACHMENT_EXT.test(file.name)) throw new Error();
    const key = file.name.normalize('NFC').toLowerCase();
    if (names.has(key)) throw new Error();
    names.add(key);
    const blob = decodeFile_(file, 10 * MIB, 'application/octet-stream');
    total += file.size;
    if (total > 25 * MIB) throw new Error();
    return blob;
  });
  return [pdf, ...attachments];
}

function decodeFile_(file, max, mime) {
  if (typeof file.name !== 'string' || file.name.length > 255 || !file.name.trim() ||
      /[\x00-\x1f\x7f/\\]/.test(file.name) || !Number.isInteger(file.size) ||
      file.size < 1 || file.size > max || typeof file.data !== 'string' ||
      file.data.length !== 4 * Math.ceil(file.size / 3)) throw new Error();
  const bytes = Utilities.base64Decode(file.data);
  if (bytes.length !== file.size) throw new Error();
  return Utilities.newBlob(bytes, mime, file.name);
}
