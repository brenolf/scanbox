import dicomParser from 'dicom-parser';
import openjpegWasmUrl from '@cornerstonejs/codec-openjpeg/wasm?url';
import JSZip from 'jszip';
import './style.css';

const $ = (id) => document.getElementById(id);
const canvas = $('imageCanvas');
const context = canvas.getContext('2d', { willReadFrequently: true });
const state = { files: [], index: 0, frames: [], frame: 0, pixels: null, rows: 0, columns: 0, samples: 1, bits: 16, bitsStored: 16, signed: false, center: 0, width: 1, initialCenter: 0, initialWidth: 1, invert: false, zoom: 1, panX: 0, panY: 0, fit: 1, dragging: false, lastX: 0, lastY: 0, renderId: 0 };
const getString = (dataset, tag) => { try { return dataset.string(tag)?.trim() || ''; } catch { return ''; } };
const getNumber = (dataset, tag, fallback) => {
  const element = dataset.elements[tag];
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
  throw new Error('This multi-frame compressed image has no usable frame index.');
}
async function decodeJpeg2000(buffer, pixel, rows, columns, samples, frameCount, signed) {
  const decoderModule = await getOpenJPEG();
  const count = rows * columns * samples;
  const all = new Float32Array(count * frameCount);
  let frameIndex = 0;
  for (const fragments of getCompressedFrames(pixel, frameCount)) {
    if (!fragments.length) throw new Error('A compressed image frame is missing.');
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
    if (info.width !== columns || info.height !== rows || info.componentCount !== samples) throw new Error('The compressed image dimensions do not match the DICOM header.');
    const decoded = decoder.getDecodedBuffer();
    const bytesPerSample = decoded.byteLength / count;
    if (![1, 2, 4].includes(bytesPerSample)) throw new Error('The JPEG 2000 decoder returned an unsupported pixel format.');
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
$('emptyOpen').onclick = () => $('fileInput').click();
$('folderButton').onclick = () => $('folderInput').click();
$('fileInput').onchange = (event) => loadFiles([...event.target.files]);
$('folderInput').onchange = (event) => loadFiles([...event.target.files]);
$('infoButton').onclick = () => { $('metadata').hidden = !$('metadata').hidden; };
$('appViewButton').onclick = toggleAppView;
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
      if (!entries.length) toast(`${file.name} contains no files.`);
    } catch {
      toast(`Could not open ${file.name}. Make sure it is a valid ZIP archive.`);
    }
  }
  const sorted = expanded.sort((a, b) => numericName(a.name).localeCompare(numericName(b.name), undefined, { numeric: true }));
  if (!sorted.length) {
    if (files.length) toast('No DICOM images found in the selected files or ZIP archive.');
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
    if (!pixel) throw new Error('This file has no image pixel data.');
    const rows = getNumber(dataset, 'x00280010', 0);
    const columns = getNumber(dataset, 'x00280011', 0);
    const samples = getNumber(dataset, 'x00280002', 1);
    const bits = getNumber(dataset, 'x00280100', 16);
    const signed = getNumber(dataset, 'x00280103', 0) === 1;
    const frameCount = Math.max(1, getNumber(dataset, 'x00280008', 1));
    if (!rows || !columns) throw new Error('The image dimensions could not be read.');
    const count = rows * columns * samples;
    const bitsStored = getNumber(dataset, 'x00280101', bits);
    const syntax = getString(dataset, 'x00020010');
    let all;
    if (pixel.encapsulatedPixelData) {
      if (!['1.2.840.10008.1.2.4.90', '1.2.840.10008.1.2.4.91'].includes(syntax)) throw new Error(`Compressed transfer syntax ${syntax || 'unknown'} is not supported.`);
      all = await decodeJpeg2000(buffer, pixel, rows, columns, samples, frameCount, signed);
    } else {
      const float = pixel.tag === 'x7fe00008' || pixel.tag === 'x7fe00009';
      const bytesPerSample = float ? (pixel.tag === 'x7fe00009' ? 8 : 4) : bits / 8;
      if (![1, 2, 4, 8].includes(bytesPerSample)) throw new Error(`${bits}-bit pixel data is not supported.`);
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
    $('emptyState').hidden = true; $('imageHint').hidden = false;
    $('fileName').textContent = file.name; $('fileMeta').textContent = `${columns} × ${rows} px · ${samples > 1 ? 'Color' : getString(dataset, 'x00280004') || 'Grayscale'}`;
    $('fileCounter').textContent = `${state.index + 1} / ${state.files.length}`;
    $('frameSlider').max = frameCount - 1; $('frameSlider').value = 0;
    $('metadataContent').innerHTML = '';
    const fields = [['File', file.name], ['Patient', getString(dataset, 'x00100010') || 'Not specified'], ['Study', getString(dataset, 'x00081030') || 'Not specified'], ['Series', getString(dataset, 'x0008103e') || 'Not specified'], ['Modality', getString(dataset, 'x00080060') || 'Not specified'], ['Dimensions', `${columns} × ${rows}`], ['Photometric', getString(dataset, 'x00280004') || 'Not specified'], ['Frames', frameCount]];
    for (const [label, value] of fields) { const item = document.createElement('div'); item.className = 'metadata-item'; item.innerHTML = `<span>${escapeHtml(label)}</span><strong>${escapeHtml(String(value))}</strong>`; $('metadataContent').append(item); }
    updateCounters();
    setAppView(true);
    resizeCanvas();
  } catch (error) { toast(error.message || 'Unable to open this DICOM file.'); }
}
function percentile(values, fraction) { return values[Math.min(values.length - 1, Math.floor((values.length - 1) * fraction))] ?? 0; }
function escapeHtml(text) { return text.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }
function setFrame(index) { if (!state.frames.length) return; state.frame = Math.max(0, Math.min(state.frames.length - 1, index)); state.pixels = state.frames[state.frame]; $('frameSlider').value = state.frame; updateCounters(); render(); }
function updateCounters() { $('frameCounter').textContent = `Frame ${state.frame + 1} / ${state.frames.length}`; $('fileCounter').textContent = `${state.index + 1} / ${state.files.length}`; }
function changeFile(delta) { const next = state.index + delta; if (next < 0 || next >= state.files.length) return; state.index = next; loadFile(); }
function resetWindow() { state.center = state.initialCenter; state.width = state.initialWidth; $('windowSlider').value = 400; $('levelSlider').value = 500; render(); }
function resetZoom() { state.zoom = 1; state.panX = 0; state.panY = 0; render(); }
function zoomBy(factor, x, y) { if (!state.pixels) return; const old = state.zoom; state.zoom = Math.max(.2, Math.min(10, state.zoom * factor)); if (x !== undefined) { state.panX = x - (x - state.panX) * state.zoom / old; state.panY = y - (y - state.panY) * state.zoom / old; } render(); }
function setAppView(enabled) {
  const shell = document.querySelector('.app-shell');
  shell.classList.toggle('app-view', enabled);
  $('openButtonLabel').textContent = enabled ? 'Open more scans' : 'Open scans';
  $('appViewButton').setAttribute('aria-label', enabled ? 'Exit app view' : 'Enter app view');
  $('appViewButton').title = enabled ? 'Exit app view' : 'App view';
  resizeCanvas();
}
function toggleAppView() { setAppView(!document.querySelector('.app-shell').classList.contains('app-view')); }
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
    $('zoomLabel').textContent = state.zoom === 1 ? 'Fit' : `${Math.round(state.zoom * 100)}%`;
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
window.addEventListener('keydown', (event) => { if (event.key === 'ArrowLeft') changeFile(-1); if (event.key === 'ArrowRight') changeFile(1); if (event.key === 'Escape') $('metadata').hidden = true; });
const installedApp = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
if (installedApp) setAppView(true);
else resizeCanvas();
