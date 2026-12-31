// The browser and verification runner share the full extraction path.
globalThis.Reader = (() => {
  const {extract,normalize}=Review
  const limit=12*1024*1024
  const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  async function unpack(name) {
    const stream=new Blob([decode(assets[name])]).stream().pipeThrough(new DecompressionStream('gzip'))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  }
  function blobURL(text) {return URL.createObjectURL(new Blob([text],{type:'text/javascript'}))}
  let pdfReady
  async function setupPDF(){
    const pdf=await import(blobURL(await unpack('pdf')))
    const url=blobURL(await unpack('pdfWorker'))
    pdf.GlobalWorkerOptions.workerSrc=url
    pdf.GlobalWorkerOptions.workerPort=new Worker(url,{type:'module'})
    return pdf
  }
  // Pure function serialized into an isolated classic worker beside the WASM loader.
  async function initOCR(create,wasmBinary,english){
    const module=await create({wasmBinary})
    module.FS.writeFile('eng.traineddata',english)
    const api=new module.TessBaseAPI()
    if(api.Init(null,'eng',1)!==0) throw Error('English OCR failed to start.')
    api.SetPageSegMode(6)
    return bytes=>{
      try {
        module.FS.writeFile('/input',bytes)
        if(api.SetImageFile(1,0)===1)throw Error('Unable to decode this page.')
        api.SetSourceResolution(200)
        api.Recognize(null)
        return {tsv:api.GetTSVText(0),confidence:api.MeanTextConf()}
      } finally {
        api.Clear()
        module.FS.unlink('/input')
      }
    }
  }
  async function makeOCR(){
    const [core,wasm,english]=await Promise.all(['core','wasm','english'].map(unpack))
    const workerURL=blobURL(new TextDecoder().decode(core)+'\n'+
      'const start='+initOCR.toString()+';\n'+
      'let engine;self.onmessage=async ({data})=>{try{'+
      'if(data.wasm){engine=await start(TesseractCore,data.wasm,data.english);self.postMessage(true)}'+
      'else self.postMessage(engine(data))}catch(e){self.postMessage({error:String(e)})}}')
    const worker=new Worker(workerURL)
    function run(data){
      return new Promise((resolve,reject)=>{
        const timer=setTimeout(()=>reject(Error('OCR timed out. Try a smaller image.')),90000)
        worker.onmessage=({data})=>{
          clearTimeout(timer)
          if(data.error) reject(Error(data.error))
          else resolve(data)
        }
        worker.onerror=()=>{clearTimeout(timer);reject(Error('Could not load the local OCR engine.'))}
        worker.postMessage(data)
      })
    }
    const close=()=>{worker.terminate();URL.revokeObjectURL(workerURL)}
    try { await run({wasm,english}) } catch(e) { close();throw e }
    return {run,close}
  }
  function ocrLines(tsv,height,page) {
    const groups=new Map()
    for(const row of tsv.split('\n')){
      const a=row.split('\t')
      if(a[0]!=='5'||!a[11]?.trim())continue
      const k=a.slice(1,5).join('/')
      if(!groups.has(k))groups.set(k,{page,text:'',top:1,height:0})
      const line=groups.get(k)
      line.text=(line.text+' '+a[11]).trim()
      line.top=Math.min(line.top,+a[7]/height)
      line.height=Math.max(line.height,+a[9]/height)
    }
    return [...groups.values()]
  }
  function pdfLines(items,viewport,page) {
    const words=[]
    for(const item of items) {
      if(!item.str?.trim())continue
      const [x,y]=viewport.convertToViewportPoint(item.transform[4],item.transform[5])
      const h=Math.max(item.height*viewport.scale,4)
      words.push({x,y,h,value:item.str.trim(),end:x+item.width*viewport.scale})
    }
    const rows=[]
    for(const w of words.sort((a,b)=>a.y-b.y)){
      let r=rows.at(-1)
      if(!r || Math.abs(w.y-r.y)>Math.max(2,w.h*0.34)){
        r={y:w.y,parts:[]};rows.push(r)
      }
      r.parts.push(w)
    }
    return rows.map(r=>{
      const h=Math.max(...r.parts.map(w=>w.h))
      let text='',end=null
      for(const w of r.parts.sort((a,b)=>a.x-b.x)){
        if(end!==null && w.x-end>h*0.09)text+=' '
        text+=w.value;end=w.end
      }
      return {text,page,top:Math.max(0,(r.y-h)/viewport.height),height:h*1.25/viewport.height}
    })
  }
  const canvas=(w,h)=>{
    const c=document.createElement('canvas')
    c.width=w;c.height=h
    return c
  }
  const encode=(c,type='image/png')=>new Promise((ok,fail)=>c.toBlob(
    blob=>blob?ok(blob):fail(Error('Image too large.')),type,0.9))
  const browser={
    canvas, pdf:()=>pdfReady??=setupPDF(), ocr:makeOCR,
    png:async c=>new Uint8Array(await (await encode(c)).arrayBuffer()),
    preview:async c=>URL.createObjectURL(await encode(c,'image/jpeg')),
    image:(bytes,type)=>createImageBitmap(new Blob([bytes],{type}))
  }
  function fileType(b) {
    if(b[0]===255 && b[1]===216 && b[2]===255)return 'image/jpeg'
    if([137,80,78,71,13,10,26,10].every((v,i)=>v===b[i]))return 'image/png'
    if(new TextDecoder().decode(b.slice(0,1024)).includes('%PDF-'))return 'application/pdf'
    throw Error('Choose a valid PDF, JPG or PNG invoice.')
  }
  function fit(w,h) {
    if(!w||!h||w*h>32000000) throw Error('Invalid dimensions or image over 32 megapixels.')
    return Math.min(1900/Math.max(w,h),2.5)
  }
  async function read(bytes,progress=()=>{},adapter=browser){
    if(bytes.length>limit)throw Error('File exceeds the 12 MB limit.')
    const type=fileType(bytes)
    let doc,ocr
    const pages=[],lines=[],secondary=[],warnings=[]
    let ocrOnly=false,lowQuality=false
    try {
      if(type==='application/pdf'){
        const pdf=await adapter.pdf()
        const task=pdf.getDocument({data:bytes.slice(),isEvalSupported:false,useSystemFonts:true,
          useWasm:false,enableXfa:false,maxImageSize:32000000,stopAtErrors:true})
        task.onPassword=()=>task.destroy()
        try {doc=await task.promise}
        catch {throw Error('Cannot open this PDF. Check for damage or password protection.')}
        if(doc.numPages>6)throw Error('Maximum six pages per invoice. No partial data was accepted.')
      }
      const count=doc?.numPages||1
      for(let index=0;index<count;index++){
        progress('Reading page '+(index+1)+' of '+count)
        let c,embedded=[]
        if(doc) {
          const p=await doc.getPage(index+1)
          const size=p.getViewport({scale:1})
          const vp=p.getViewport({scale:fit(size.width,size.height)})
          c=adapter.canvas(Math.ceil(vp.width),Math.ceil(vp.height))
          await p.render({canvasContext:c.getContext('2d'),viewport:vp}).promise
          const {items}=await p.getTextContent()
          if(items.length>16000)throw Error('Page has more text than this tool can review.')
          embedded=pdfLines(items,vp,index)
          p.cleanup()
        } else {
          const image=await adapter.image(bytes,type)
          const scale=Math.min(1.5,fit(image.width,image.height))
          c=adapter.canvas(Math.round(image.width*scale),Math.round(image.height*scale))
          const g=c.getContext('2d')
          g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height)
          g.drawImage(image,0,0,c.width,c.height)
          image.close?.()
        }
        const native=embedded.length>=3 && embedded.some(l=>/\b(?:qty|total|amount|tax|price|invoice)\b/i.test(l.text))
        const page={source:native?'PDF text':'OCR',image:await adapter.preview(c),confidence:null}
        pages.push(page)
        progress('Checking page '+(index+1)+' of '+count+' with OCR')
        let scan=[]
        try {
          ocr??=await adapter.ocr()
          const result=await ocr.run(await adapter.png(c))
          scan=ocrLines(result.tsv,c.height,index)
          page.confidence=result.confidence
        } catch {
          warnings.push({key:'scan',message:'OCR failed on page '+(index+1)+'. Check it manually.'})
          ocr?.close();ocr=null
        }
        if(!native){
          ocrOnly=true
          if(page.confidence<83) lowQuality=true
        }
        const selected=native?embedded:scan
        if(!selected.length)warnings.push({key:'scan',message:'Page '+(index+1)+' has no legible text. Verify the original.'})
        lines.push(...selected)
        if(native)secondary.push(...scan)
        c.width=c.height=1
      }
      const parsed=extract(lines)
      if(secondary.length){
        const visual=extract(secondary).data
        for(const k of ['number','total']) {
          if(visual[k] && parsed.data[k] && normalize(visual[k])!==normalize(parsed.data[k]))
            warnings.push({key:k,message:'OCR read '+visual[k]+' for '+Review.labels[k].toLowerCase()+'. Check the PDF visually.'})
        }
      }
      if(parsed.data.items.length>150) throw Error('Over 150 items. Refer this invoice for manual processing.')
      return {...parsed,pages,lines,ocrOnly,lowQuality,warnings:[...parsed.warnings,...warnings]}
    } catch (e) {
      for(const page of pages) if(page.image) URL.revokeObjectURL(page.image)
      throw e
    } finally {
      ocr?.close()
      await doc?.destroy()
    }
  }
  return {read,decode,unpack,fileType,limit,initOCR,pdfLines,ocrLines}
})()
