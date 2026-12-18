import dicomParser from 'dicom-parser';
import openjpegWasmUrl from '@cornerstonejs/codec-openjpeg/wasm?url';
import JSZip from 'jszip';
import './style.css';

const $ = (id) => document.getElementById(id);
const preferredLanguage = (navigator.languages?.[0] || navigator.language || 'en').toLowerCase();
const locale = preferredLanguage.startsWith('pt') ? 'pt-BR' : 'en';
const copy = {
  en: {
    title: 'Scanbox — Your scans, in focus', home: 'Scanbox home', description: 'A private way to explore your medical scans. Your files stay on your device.', privacy: 'PRIVATE BY DESIGN · FILES STAY ON THIS DEVICE', eyebrow: 'MEDICAL SCANS, MADE SIMPLE', private: 'PRIVATE BY DESIGN', hero: 'A closer look<br /><span>at your scans.</span>', intro: 'Explore images from your doctor, hospital, or imaging center.<br class="desktop-break" /> Browse your scans privately, right on your device.', viewer: 'Medical image viewer', scanFiles: 'Medical scan files · .dcm, .dicom, .zip', emptyTitle: 'Your image, in focus.', ready: 'Ready when you are', emptyDescription: 'Open scan files from your device, or drop them here. ZIP archives work too.', choose: 'Choose a file', folder: 'Open a folder', local: 'Processed locally in your browser', imageCanvas: 'Image canvas', dragHint: 'Drag to pan <span>·</span> Scroll or pinch to zoom', details: 'IMAGE DETAILS', close: 'Close details', open: 'Open scans', openMore: 'Open more scans', enterApp: 'Enter app view', exitApp: 'Exit app view', showDetails: 'Show image details', previousFile: 'Previous file', nextFile: 'Next file', previousFrame: 'Previous frame', nextFrame: 'Next frame', frameSlider: 'Image frame', zoomOut: 'Zoom out', zoomIn: 'Zoom in', fit: 'Fit', frame: 'Frame {0} / {1}', tools: 'IMAGE TOOLS', window: 'Window', level: 'Level', windowWidth: 'Window width', windowLevel: 'Window level', resetWindow: 'Reset window', invert: 'Invert', resetView: 'Reset view', report: 'Report a problem ↗', reportSubject: 'Scanbox problem', footerLead: 'Made for a clearer view.', footerCopy: 'Medical images stay yours. Scanbox doesn’t send or store your files.', color: 'Color', patient: 'Patient', study: 'Study', series: 'Series', modality: 'Modality', dimensions: 'Dimensions', photometric: 'Photometric', frames: 'Frames', file: 'File', notSpecified: 'Not specified', noScan: 'No scan loaded', loadFailure: 'Unable to open this scan.', noFiles: '{0} contains no files.', invalidZip: 'Could not open {0}. Make sure it is a valid ZIP archive.', noImages: 'No medical images found in the selected files or ZIP archive.', noPixel: 'This file has no image pixel data.', badDimensions: 'The image dimensions could not be read.', unsupportedSyntax: 'Compressed transfer syntax {0} is not supported.', badPixelDepth: '{0}-bit pixel data is not supported.', missingFrame: 'A compressed image frame is missing.', noFrameIndex: 'This multi-frame compressed image has no usable frame index.', badDecodedSize: 'The JPEG 2000 decoder returned an unsupported pixel format.', sizeMismatch: 'The compressed image dimensions do not match the DICOM header.', grayscale: 'Grayscale'
  },
  'pt-BR': {
    title: 'Scanbox — Seus exames em foco', home: 'Página inicial do Scanbox', description: 'Uma forma privada de explorar seus exames médicos. Seus arquivos ficam no seu dispositivo.', privacy: 'PRIVADO POR PADRÃO · ARQUIVOS FICAM NO DISPOSITIVO', eyebrow: 'SEUS EXAMES DE IMAGEM, SEM COMPLICAÇÃO', private: 'PRIVADO POR PADRÃO', hero: 'Veja seus exames<br /><span>com clareza.</span>', intro: 'Explore imagens do seu médico, hospital ou clínica de imagem.<br class="desktop-break" /> Veja seus exames com privacidade, direto no seu dispositivo.', viewer: 'Visualizador de exames médicos', scanFiles: 'Arquivos de exames · .dcm, .dicom, .zip', emptyTitle: 'Seus exames, em foco.', ready: 'Tudo pronto para começar', emptyDescription: 'Abra arquivos de exames do seu dispositivo ou solte-os aqui. ZIP também funciona.', choose: 'Escolher arquivo', folder: 'Abrir pasta', local: 'Processado localmente no navegador', imageCanvas: 'Área da imagem', dragHint: 'Arraste para mover <span>·</span> Role ou pince para ampliar', details: 'DETALHES DA IMAGEM', close: 'Fechar detalhes', open: 'Abrir exames', openMore: 'Abrir outros exames', enterApp: 'Abrir visualização do app', exitApp: 'Fechar visualização do app', showDetails: 'Mostrar detalhes da imagem', previousFile: 'Exame anterior', nextFile: 'Próximo exame', previousFrame: 'Imagem anterior', nextFrame: 'Próxima imagem', frameSlider: 'Imagem do exame', zoomOut: 'Diminuir zoom', zoomIn: 'Aumentar zoom', fit: 'Ajustar', frame: 'Imagem {0} / {1}', tools: 'FERRAMENTAS DE IMAGEM', window: 'Janela', level: 'Nível', windowWidth: 'Largura da janela', windowLevel: 'Nível da janela', resetWindow: 'Redefinir janela', invert: 'Inverter', resetView: 'Redefinir visualização', report: 'Relatar problema ↗', reportSubject: 'Problema no Scanbox', footerLead: 'Feito para ver melhor.', footerCopy: 'Seus exames são seus. O Scanbox não envia nem armazena seus arquivos.', color: 'Colorido', patient: 'Paciente', study: 'Estudo', series: 'Série', modality: 'Modalidade', dimensions: 'Dimensões', photometric: 'Fotometria', frames: 'Imagens', file: 'Arquivo', notSpecified: 'Não informado', noScan: 'Nenhum exame aberto', loadFailure: 'Não foi possível abrir este exame.', noFiles: '{0} não contém arquivos.', invalidZip: 'Não foi possível abrir {0}. Verifique se é um arquivo ZIP válido.', noImages: 'Nenhuma imagem médica encontrada nos arquivos ou no ZIP.', noPixel: 'Este arquivo não contém dados de imagem.', badDimensions: 'Não foi possível ler as dimensões da imagem.', unsupportedSyntax: 'O formato compactado {0} não é compatível.', badPixelDepth: 'Imagens com {0} bits por pixel não são compatíveis.', missingFrame: 'Uma imagem compactada está faltando.', noFrameIndex: 'Não foi possível identificar as imagens deste arquivo compactado.', badDecodedSize: 'O decodificador JPEG 2000 retornou um formato de imagem incompatível.', sizeMismatch: 'As dimensões da imagem compactada não correspondem ao arquivo DICOM.', grayscale: 'Escala de cinza'
  }
};
const t = (key, ...values) => copy[locale][key].replace(/\{(\d+)\}/g, (_, index) => values[index] ?? '');
const canvas = $('imageCanvas');
const context = canvas.getContext('2d', { willReadFrequently: true });
const state = { files: [], index: 0, frames: [], frame: 0, pixels: null, rows: 0, columns: 0, samples: 1, bits: 16, bitsStored: 16, signed: false, center: 0, width: 1, initialCenter: 0, initialWidth: 1, invert: false, zoom: 1, panX: 0, panY: 0, fit: 1, dragging: false, lastX: 0, lastY: 0, renderId: 0 };
function applyLocale() {
  document.documentElement.lang = locale;
  document.title = t('title');
  document.querySelector('meta[name="description"]').content = t('description');
  document.querySelector('.brand').setAttribute('aria-label', t('home'));
  $('privacyCopy').textContent = t('privacy');
  $('fileCounter').textContent = t('noScan');
  $('frameCounter').textContent = t('frame', '—', '—');
  $('eyebrowMain').textContent = t('eyebrow');
  $('eyebrowPrivacy').textContent = t('private');
  $('heroTitle').innerHTML = t('hero');
  $('introCopy').innerHTML = t('intro');
  $('workspace').setAttribute('aria-label', t('viewer'));
  $('fileMeta').textContent = t('scanFiles');
  if (!state.files.length) $('fileName').textContent = t('ready');
  $('emptyTitle').textContent = t('emptyTitle');
  $('emptyDescription').textContent = t('emptyDescription');
  $('emptyOpen').textContent = t('choose');
  $('folderButton').textContent = t('folder');
  $('localNoteCopy').textContent = t('local');
  $('imageStage').setAttribute('aria-label', t('imageCanvas'));
  $('imageHint').innerHTML = t('dragHint');
  $('metadataTitle').textContent = t('details');
  $('closeInfo').setAttribute('aria-label', t('close'));
  $('appViewButton').title = document.querySelector('.app-shell').classList.contains('app-view') ? t('exitApp') : t('enterApp');
  $('appViewButton').setAttribute('aria-label', $('appViewButton').title);
  $('viewerBrandHome').setAttribute('aria-label', t('home'));
  $('appOpenLabel').textContent = t('openMore');
  $('appOpenButton').setAttribute('aria-label', t('openMore'));
  $('toolsClose').setAttribute('aria-label', t('close'));
  $('infoButton').title = t('showDetails');
  $('infoButton').setAttribute('aria-label', t('showDetails'));
  $('prevFile').setAttribute('aria-label', t('previousFile'));
  $('nextFile').setAttribute('aria-label', t('nextFile'));
  $('prevFrame').setAttribute('aria-label', t('previousFrame'));
  $('nextFrame').setAttribute('aria-label', t('nextFrame'));
  $('frameSlider').setAttribute('aria-label', t('frameSlider'));
  $('zoomOut').setAttribute('aria-label', t('zoomOut'));
  $('zoomIn').setAttribute('aria-label', t('zoomIn'));
  $('zoomLabel').textContent = t('fit');
  $('toolsTitle').textContent = t('tools');
  $('toolsToggle').setAttribute('aria-label', t('tools'));
  $('toolsToggle').title = t('tools');
  $('windowTitle').textContent = t('window');
  $('levelTitle').textContent = t('level');
  $('windowSlider').setAttribute('aria-label', t('windowWidth'));
  $('levelSlider').setAttribute('aria-label', t('windowLevel'));
  $('resetWindow').textContent = t('resetWindow');
  $('invertButton').firstChild.textContent = `${t('invert')} `;
  $('resetZoom').textContent = t('resetView');
  $('reportLink').textContent = t('report');
  $('reportLink').href = `mailto:breno@breno.io?subject=${encodeURIComponent(t('reportSubject'))}`;
  $('footerLead').textContent = t('footerLead');
  $('footerCopy').textContent = t('footerCopy');
  $('openButtonLabel').textContent = t('open');
}
const getString = (dataset, tag) => { try { return dataset.string(tag)?.trim() || ''; } catch { return ''; } };
const getNumber = (dataset, tag, fallback) => {
  const element = dataset.elements[tag];
  if (!element) return fallback;
  let value;
  if (element?.vr === 'US') value = dataset.uint16(tag);
  else if (element?.vr === 'SS') value = dataset.int16(tag);
  else if (element?.vr === 'UL') value = dataset.uint32(tag);
  else if (element?.vr === 'SL') value = dataset.int32(tag);
  else if (element?.vr === 'FL') value = dataset.float(tag);
  else value = Number(getString(dataset, tag).split('\\')[0]);
  return Number.isFinite(value) ? value : fallback;
};
let openjpegModule;
async function getOpenJPEG() {
  if (!openjpegModule) {
    const { default: OpenJPEGJS } = await import('@cornerstonejs/codec-openjpeg');
    openjpegModule = await OpenJPEGJS({ locateFile: (path) => path.endsWith('.wasm') ? openjpegWasmUrl : path });
  }
  return openjpegModule;
}
function getCompressedFrames(pixel, frameCount) {
  const fragments = pixel.fragments || [];
  if (frameCount === 1) return [fragments];
  if (fragments.length === frameCount) return fragments.map((fragment) => [fragment]);
  const offsets = pixel.basicOffsetTable || [];
  if (offsets.length === frameCount) {
    return offsets.map((offset, index) => {
      const nextOffset = offsets[index + 1] ?? Infinity;
      return fragments.filter((fragment) => fragment.offset >= offset && fragment.offset < nextOffset);
    });
  }
  throw new Error(t('noFrameIndex'));
}
async function decodeJpeg2000(buffer, pixel, rows, columns, samples, frameCount, signed) {
  const decoderModule = await getOpenJPEG();
  const count = rows * columns * samples;
  const all = new Float32Array(count * frameCount);
  let frameIndex = 0;
  for (const fragments of getCompressedFrames(pixel, frameCount)) {
    if (!fragments.length) throw new Error(t('missingFrame'));
    const length = fragments.reduce((sum, fragment) => sum + fragment.length, 0);
    const codestream = new Uint8Array(length);
    let offset = 0;
    for (const fragment of fragments) {
      codestream.set(new Uint8Array(buffer, fragment.position, fragment.length), offset);
      offset += fragment.length;
    }
    const decoder = new decoderModule.J2KDecoder();
    decoder.getEncodedBuffer(codestream.length).set(codestream);
    decoder.decode();
    const info = decoder.getFrameInfo();
    if (info.width !== columns || info.height !== rows || info.componentCount !== samples) throw new Error(t('sizeMismatch'));
    const decoded = decoder.getDecodedBuffer();
    const bytesPerSample = decoded.byteLength / count;
    if (![1, 2, 4].includes(bytesPerSample)) throw new Error(t('badDecodedSize'));
    const values = new DataView(decoded.buffer, decoded.byteOffset, decoded.byteLength);
    const frame = new Float32Array(count);
    for (let index = 0; index < count; index++) {
      const position = index * bytesPerSample;
      frame[index] = bytesPerSample === 1 ? (signed ? values.getInt8(position) : values.getUint8(position)) : bytesPerSample === 2 ? (signed ? values.getInt16(position, true) : values.getUint16(position, true)) : (signed ? values.getInt32(position, true) : values.getUint32(position, true));
    }
    all.set(frame, frameIndex * count);
    frameIndex++;
  }
  return all;
}
const toast = (message) => { const node = $('toast'); node.textContent = message; node.classList.add('visible'); clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove('visible'), 3500); };

$('openButton').onclick = () => $('fileInput').click();
$('appOpenButton').onclick = () => $('fileInput').click();
$('viewerBrandHome').onclick = () => setAppView(false);
$('emptyOpen').onclick = () => $('fileInput').click();
$('folderButton').onclick = () => $('folderInput').click();
$('fileInput').onchange = (event) => loadFiles([...event.target.files]);
$('folderInput').onchange = (event) => loadFiles([...event.target.files]);
$('infoButton').onclick = () => { $('toolsMenu').hidden = true; $('toolsToggle').setAttribute('aria-expanded', 'false'); $('metadata').hidden = !$('metadata').hidden; };
$('appViewButton').onclick = toggleAppView;
$('toolsToggle').onclick = toggleTools;
$('toolsClose').onclick = () => { $('toolsMenu').hidden = true; $('toolsToggle').setAttribute('aria-expanded', 'false'); };
$('closeInfo').onclick = () => { $('metadata').hidden = true; };
$('prevFile').onclick = () => changeFile(-1);
$('nextFile').onclick = () => changeFile(1);
$('prevFrame').onclick = () => setFrame(state.frame - 1);
$('nextFrame').onclick = () => setFrame(state.frame + 1);
$('frameSlider').oninput = (event) => setFrame(Number(event.target.value));
$('zoomIn').onclick = () => zoomBy(1.2);
$('zoomOut').onclick = () => zoomBy(1 / 1.2);
$('resetZoom').onclick = resetZoom;
$('resetWindow').onclick = resetWindow;
$('windowSlider').oninput = (event) => { state.width = Math.max(1, state.initialWidth * Number(event.target.value) / 400); render(); };
$('levelSlider').oninput = (event) => { state.center = state.initialCenter + (Number(event.target.value) / 500 - 1) * state.initialWidth; render(); };
$('invertButton').onclick = () => { state.invert = !state.invert; $('invertToggle').classList.toggle('on', state.invert); render(); };

async function loadFiles(files) {
  const expanded = [];
  for (const file of files) {
    if (!file.size) continue;
    if (!file.name.toLowerCase().endsWith('.zip')) {
      expanded.push(file);
      continue;
    }
    try {
      const archive = await JSZip.loadAsync(file);
      const entries = Object.values(archive.files).filter((entry) => !entry.dir);
      for (const entry of entries) {
        const buffer = await entry.async('arraybuffer');
        try {
          const dataset = dicomParser.parseDicom(new Uint8Array(buffer));
          if (dataset.elements.x7fe00010 || dataset.elements.x7fe00008 || dataset.elements.x7fe00009) {
            expanded.push(new File([buffer], entry.name.split('/').pop(), { type: 'application/dicom' }));
          }
        } catch {}
      }
      if (!entries.length) toast(t('noFiles', file.name));
    } catch {
      toast(t('invalidZip', file.name));
    }
  }
  const sorted = expanded.sort((a, b) => numericName(a.name).localeCompare(numericName(b.name), undefined, { numeric: true }));
  if (!sorted.length) {
    if (files.length) toast(t('noImages'));
    return;
  }
  state.files = sorted;
  state.index = 0;
  await loadFile();
}
function numericName(name) { return name.replace(/\d+/g, (number) => number.padStart(12, '0')).toLowerCase(); }
async function loadFile() {
  const file = state.files[state.index];
  try {
    const buffer = await file.arrayBuffer();
    const dataset = dicomParser.parseDicom(new Uint8Array(buffer));
    const pixel = dataset.elements.x7fe00010 || dataset.elements.x7fe00008 || dataset.elements.x7fe00009;
    if (!pixel) throw new Error(t('noPixel'));
    const rows = getNumber(dataset, 'x00280010', 0);
    const columns = getNumber(dataset, 'x00280011', 0);
    const samples = getNumber(dataset, 'x00280002', 1);
    const bits = getNumber(dataset, 'x00280100', 16);
    const signed = getNumber(dataset, 'x00280103', 0) === 1;
    const frameCount = Math.max(1, getNumber(dataset, 'x00280008', 1));
    if (!rows || !columns) throw new Error(t('badDimensions'));
    const count = rows * columns * samples;
    const bitsStored = getNumber(dataset, 'x00280101', bits);
    const syntax = getString(dataset, 'x00020010');
    let all;
    if (pixel.encapsulatedPixelData) {
      if (!['1.2.840.10008.1.2.4.90', '1.2.840.10008.1.2.4.91'].includes(syntax)) throw new Error(t('unsupportedSyntax', syntax || 'unknown'));
      all = await decodeJpeg2000(buffer, pixel, rows, columns, samples, frameCount, signed);
    } else {
      const float = pixel.tag === 'x7fe00008' || pixel.tag === 'x7fe00009';
      const bytesPerSample = float ? (pixel.tag === 'x7fe00009' ? 8 : 4) : bits / 8;
      if (![1, 2, 4, 8].includes(bytesPerSample)) throw new Error(t('badPixelDepth', bits));
      const start = pixel.dataOffset;
      const values = new DataView(buffer, start, Math.min(pixel.length, buffer.byteLength - start));
      const little = syntax !== '1.2.840.10008.1.2.2';
      const readValue = (offset) => {
        if (float) return bytesPerSample === 8 ? values.getFloat64(offset, little) : values.getFloat32(offset, little);
        if (bytesPerSample === 1) return signed ? values.getInt8(offset) : values.getUint8(offset);
        if (bytesPerSample === 2) return signed ? values.getInt16(offset, little) : values.getUint16(offset, little);
        return signed ? values.getInt32(offset, little) : values.getUint32(offset, little);
      };
      all = new Float32Array(count * frameCount);
      for (let i = 0; i < all.length; i++) all[i] = readValue(i * bytesPerSample);
    }
    const slope = getNumber(dataset, 'x00281053', 1);
    const intercept = getNumber(dataset, 'x00281052', 0);
    if (slope !== 1 || intercept !== 0) for (let i = 0; i < all.length; i++) all[i] = all[i] * slope + intercept;
    state.rows = rows; state.columns = columns; state.samples = samples; state.bits = bits; state.bitsStored = bitsStored; state.signed = signed;
    state.frames = Array.from({ length: frameCount }, (_, i) => all.subarray(i * count, (i + 1) * count));
    state.frame = 0; state.pixels = state.frames[0]; state.invert = getString(dataset, 'x00280004') === 'MONOCHROME1'; state.zoom = 1; state.panX = 0; state.panY = 0;
    const sortedPixels = samples === 1 ? [...state.pixels].filter(Number.isFinite).sort((a, b) => a - b) : [...state.pixels];
    if (samples === 1) {
      state.initialCenter = (percentile(sortedPixels, .01) + percentile(sortedPixels, .99)) / 2;
      state.initialWidth = Math.max(1, percentile(sortedPixels, .99) - percentile(sortedPixels, .01));
      const wc = getString(dataset, 'x00281050').split('\\').map(Number)[0];
      const ww = getString(dataset, 'x00281051').split('\\').map(Number)[0];
      if (Number.isFinite(wc) && Number.isFinite(ww) && ww > 0) { state.initialCenter = wc * slope + intercept; state.initialWidth = ww * slope; }
    } else { state.initialCenter = 0; state.initialWidth = 1; }
    state.center = state.initialCenter; state.width = state.initialWidth;
    $('windowSlider').value = 400; $('levelSlider').value = 500; $('invertToggle').classList.toggle('on', state.invert);
    $('emptyState').hidden = true; $('imageHint').hidden = false; $('fileBadge').hidden = false;
    $('fileName').textContent = file.name; $('fileMeta').textContent = `${columns} × ${rows} px · ${samples > 1 ? t('color') : getString(dataset, 'x00280004') || t('grayscale')}`;
    $('fileCounter').textContent = `${state.index + 1} / ${state.files.length}`;
    $('frameSlider').max = frameCount - 1; $('frameSlider').value = 0;
    $('metadataContent').innerHTML = '';
    const fields = [[t('file'), file.name], [t('patient'), getString(dataset, 'x00100010') || t('notSpecified')], [t('study'), getString(dataset, 'x00081030') || t('notSpecified')], [t('series'), getString(dataset, 'x0008103e') || t('notSpecified')], [t('modality'), getString(dataset, 'x00080060') || t('notSpecified')], [t('dimensions'), `${columns} × ${rows}`], [t('photometric'), getString(dataset, 'x00280004') || t('notSpecified')], [t('frames'), frameCount]];
    for (const [label, value] of fields) { const item = document.createElement('div'); item.className = 'metadata-item'; item.innerHTML = `<span>${escapeHtml(label)}</span><strong>${escapeHtml(String(value))}</strong>`; $('metadataContent').append(item); }
    updateCounters();
    setAppView(true);
    resizeCanvas();
  } catch (error) { toast(error.message || t('loadFailure')); }
}
function percentile(values, fraction) { return values[Math.min(values.length - 1, Math.floor((values.length - 1) * fraction))] ?? 0; }
function escapeHtml(text) { return text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }
function setFrame(index) { if (!state.frames.length) return; state.frame = Math.max(0, Math.min(state.frames.length - 1, index)); state.pixels = state.frames[state.frame]; $('frameSlider').value = state.frame; updateCounters(); render(); }
function updateCounters() { $('frameCounter').textContent = t('frame', state.frame + 1, state.frames.length); $('fileCounter').textContent = `${state.index + 1} / ${state.files.length}`; }
function changeFile(delta) { const next = state.index + delta; if (next < 0 || next >= state.files.length) return; state.index = next; loadFile(); }
function resetWindow() { state.center = state.initialCenter; state.width = state.initialWidth; $('windowSlider').value = 400; $('levelSlider').value = 500; render(); }
function resetZoom() { state.zoom = 1; state.panX = 0; state.panY = 0; render(); }
function zoomBy(factor, x, y) { if (!state.pixels) return; const old = state.zoom; state.zoom = Math.max(.2, Math.min(10, state.zoom * factor)); if (x !== undefined) { state.panX = x - (x - state.panX) * state.zoom / old; state.panY = y - (y - state.panY) * state.zoom / old; } render(); }
function setAppView(enabled) {
  const shell = document.querySelector('.app-shell');
  shell.classList.toggle('app-view', enabled);
  $('openButtonLabel').textContent = t('open');
  $('appOpenLabel').textContent = t('openMore');
  $('appOpenButton').setAttribute('aria-label', t('openMore'));
  $('toolsMenu').hidden = true;
  $('toolsToggle').setAttribute('aria-expanded', 'false');
  $('appViewButton').title = enabled ? t('exitApp') : t('enterApp');
  $('appViewButton').setAttribute('aria-label', $('appViewButton').title);
  if (enabled) window.scrollTo(0, 0);
  resizeCanvas();
}
function toggleAppView() { setAppView(!document.querySelector('.app-shell').classList.contains('app-view')); }
function toggleTools() {
  $('metadata').hidden = true;
  $('toolsMenu').hidden = !$('toolsMenu').hidden;
  $('toolsToggle').setAttribute('aria-expanded', String(!$('toolsMenu').hidden));
}
function resizeCanvas() { const rect = $('imageStage').getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, 2); canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr); canvas.style.width = `${rect.width}px`; canvas.style.height = `${rect.height}px`; context.setTransform(dpr, 0, 0, dpr, 0, 0); render(); }
function render() {
  if (!state.pixels) return;
  cancelAnimationFrame(state.renderId);
  state.renderId = requestAnimationFrame(() => {
    const rect = $('imageStage').getBoundingClientRect(); const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) { canvas.width = Math.round(rect.width * dpr); canvas.height = Math.round(rect.height * dpr); }
    context.setTransform(dpr, 0, 0, dpr, 0, 0); context.fillStyle = '#111113'; context.fillRect(0, 0, rect.width, rect.height);
    state.fit = Math.min((rect.width - 48) / state.columns, (rect.height - 48) / state.rows);
    const scale = state.fit * state.zoom; const width = state.columns * scale; const height = state.rows * scale;
    const x = (rect.width - width) / 2 + state.panX; const y = (rect.height - height) / 2 + state.panY;
    const image = context.createImageData(state.columns, state.rows); const data = image.data;
    const low = state.center - state.width / 2; const invert = state.invert;
    for (let i = 0, p = 0; i < state.pixels.length; i += state.samples, p += 4) {
      if (state.samples > 1) {
        const max = (2 ** state.bitsStored) - 1;
        data[p] = Math.round(255 * Math.max(0, Math.min(1, state.pixels[i] / max)));
        data[p + 1] = Math.round(255 * Math.max(0, Math.min(1, state.pixels[i + 1] / max)));
        data[p + 2] = Math.round(255 * Math.max(0, Math.min(1, state.pixels[i + 2] / max)));
      } else { let value = Math.max(0, Math.min(1, (state.pixels[i] - low) / state.width)); if (invert) value = 1 - value; data[p] = data[p + 1] = data[p + 2] = value * 255; }
      data[p + 3] = 255;
    }
    const temp = document.createElement('canvas'); temp.width = state.columns; temp.height = state.rows; temp.getContext('2d').putImageData(image, 0, 0);
    context.imageSmoothingEnabled = true; context.imageSmoothingQuality = 'high'; context.drawImage(temp, x, y, width, height);
    $('zoomLabel').textContent = state.zoom === 1 ? t('fit') : `${Math.round(state.zoom * 100)}%`;
  });
}
const stage = $('imageStage');
stage.addEventListener('wheel', (event) => { if (!state.pixels) return; event.preventDefault(); const rect = stage.getBoundingClientRect(); zoomBy(event.deltaY < 0 ? 1.12 : 1 / 1.12, event.clientX - rect.left, event.clientY - rect.top); }, { passive: false });
stage.addEventListener('pointerdown', (event) => { if (!state.pixels) return; state.dragging = true; state.lastX = event.clientX; state.lastY = event.clientY; stage.setPointerCapture(event.pointerId); });
stage.addEventListener('pointermove', (event) => { if (!state.dragging) return; state.panX += event.clientX - state.lastX; state.panY += event.clientY - state.lastY; state.lastX = event.clientX; state.lastY = event.clientY; render(); });
stage.addEventListener('pointerup', () => { state.dragging = false; });
stage.addEventListener('pointercancel', () => { state.dragging = false; });
stage.addEventListener('dragover', (event) => { event.preventDefault(); stage.classList.add('drag-over'); });
stage.addEventListener('dragleave', () => stage.classList.remove('drag-over'));
stage.addEventListener('drop', (event) => { event.preventDefault(); stage.classList.remove('drag-over'); loadFiles([...event.dataTransfer.files]); });
window.addEventListener('resize', resizeCanvas);
window.addEventListener('keydown', (event) => { if (event.key === 'ArrowLeft') changeFile(-1); if (event.key === 'ArrowRight') changeFile(1); if (event.key === 'Escape') { $('metadata').hidden = true; $('toolsMenu').hidden = true; $('toolsToggle').setAttribute('aria-expanded', 'false'); } });
applyLocale();
const installedApp = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
if (installedApp) setAppView(true);
else resizeCanvas();
