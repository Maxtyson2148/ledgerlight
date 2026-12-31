// Execute the same reader against the committed files, using a Node canvas adapter.
const fs=require('node:fs')
const {createCanvas,loadImage,DOMMatrix,Path2D,ImageData}=require('@napi-rs/canvas')
const {deepStrictEqual,ok}=require('node:assert/strict')
Object.assign(globalThis,{DOMMatrix,Path2D,ImageData})
require('./runtime.js')
require('./examples.js')
require('./review.js')
require('./reader.js')
async function verify(){
  const pdf=await import(require.resolve('pdfjs-dist/legacy/build/pdf.min.mjs'))
  const core=require('tesseract.js-core/tesseract-core-lstm.js')
  const inputs={pdf:'pdfjs-dist/legacy/build/pdf.min.mjs',pdfWorker:'pdfjs-dist/legacy/build/pdf.worker.min.mjs',core:'tesseract.js-core/tesseract-core-lstm.js'}
  for(const [name,path] of Object.entries(inputs))ok(fs.readFileSync(require.resolve(path)).equals(await Reader.unpack(name)),name)
  const run=await Reader.initOCR(core,await Reader.unpack('wasm'),await Reader.unpack('english'))
  const adapter={canvas:createCanvas,pdf:async()=>pdf,ocr:async()=>({run,close(){}}),
    png:c=>c.toBuffer('image/png'),preview:()=>null,image:b=>loadImage(Buffer.from(b))}
  const queue=[],report=[]
  for(const [i,sample] of examples.entries()){
    const bytes=fs.readFileSync(sample.file)
    ok(bytes.equals(Reader.decode(sample.data)))
    const r=await Reader.read(new Uint8Array(bytes),()=>{},adapter)
    Object.assign(r,{name:sample.file,order:i,hash:sample.file})
    const check=Review.validate(r,queue)
    const row={file:r.name,data:r.data,sources:r.pages.map(p=>p.source),...check}
    console.log(JSON.stringify(row))
    if(process.env.TRACE)console.log(r.lines.map(l=>l.text).join('\n'))
    queue.push(r)
    report.push(row)
  }
  if(fs.existsSync('expected.json')) {
    const expected=JSON.parse(fs.readFileSync('expected.json','utf8'))
    deepStrictEqual(report,expected)
    console.log('All seven invoice snapshots match.')
  }
  if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2)+'\n')
}
verify().catch(err=>{console.error(err);process.exitCode=1})
