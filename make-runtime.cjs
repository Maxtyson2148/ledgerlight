// Optional rebuild. Runtime is checked in so users need no packages or network.
const fs = require('node:fs')
const path = require('node:path')
const { gzipSync } = require('node:zlib')
const { createHash } = require('node:crypto')
const file = fs.readFileSync
const base = name => path.dirname(require.resolve(name + '/package.json'))
const pdf = base('pdfjs-dist'), ocr = base('tesseract.js-core')
const data = process.argv[2]
if (!data) throw Error('Specify the path to the English tessdata_fast eng.traineddata file.')
const inputs = {
  pdf: pdf+'/legacy/build/pdf.min.mjs',
  pdfWorker: pdf+'/legacy/build/pdf.worker.min.mjs',
  core: ocr+'/tesseract-core-lstm.js',
  wasm: ocr+'/tesseract-core-lstm.wasm',
  english: data
}
const compressed = {}
for (const [name, path] of Object.entries(inputs)) {
  const buf = file(path)
  console.log(name, createHash('sha256').update(buf).digest('hex'))
  compressed[name] = gzipSync(buf, {level:9}).toString('base64')
}
fs.writeFileSync('runtime.js','// Bundled offline assets. See THIRD-PARTY.txt and make-runtime.cjs\n'+
  'globalThis.assets = '+JSON.stringify(compressed,null,1)+';\n')
const names = ('ScanLine Upload FileText ArrowRight ArrowLeft Check CircleCheck CircleHelp Minus Plus X FileImage '+
  'ChevronLeft ChevronRight ChevronDown ShieldCheck CopyCheck Search AlertTriangle Clock3 Download CircleX '+
  'Trash2 ScanText ListFilter LockKeyhole Inbox PanelsTopLeft ClipboardList ArrowUpRight Ellipsis '+
  'Files ReceiptText Ban CircleAlert Pencil Sparkles FileCheck2 RotateCcw FileSearch ArrowDownToLine '+
  'ZoomIn ZoomOut Expand CheckCheck Eye Library Layers History BookOpen TextSelect Landmark '+
  'ListChecks FilePlus2 FolderOpen BadgeCheck ClipboardCheck CircleDashed WandSparkles Play Pause RotateCw').split(' ')
const icons = {}
const lucide = require('lucide')
for(const key of names) icons[key]=lucide[key].map(([tag,attrs]) =>
  '<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
fs.writeFileSync('icons.js','// Lucide. See THIRD-PARTY.txt\nglobalThis.icons = '+JSON.stringify(icons,null,1)+';\n')
fs.writeFileSync('THIRD-PARTY.txt',`Runtime dependencies. No external services are needed.

PDF.js (pdfjs-dist 5.6.205, legacy/minified JS and worker)
Copyright Mozilla Foundation and contributors. Apache License 2.0.
https://github.com/mozilla/pdf.js

Tesseract.js-core 7.0.0 (LSTM-only JS and WebAssembly), incorporating Tesseract
and Leptonica. Apache License 2.0 for Tesseract and its port.
https://github.com/naptha/tesseract.js-core
English tessdata_fast, Copyright 1988-1995 Hewlett Packard Company,
2006-2022 Google Inc. Apache License 2.0.
https://github.com/tesseract-ocr/tessdata_fast
These upstream binaries and scripts are gzip-compressed and base64-encoded.
See make-runtime.cjs for repackaging and icons.

`+file(ocr+'/LICENSE','utf8')+'\nLucide 1.8.0\n'+file(base('lucide')+'/LICENSE','utf8'))
