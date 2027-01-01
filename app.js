'use strict'
const $=s=>document.querySelector(s)
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]))
const icon=(name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`
const btn=(action,text,ic='',cls='btn',attr='')=>`<button class="${cls}" data-action="${action}" ${attr}>${ic?icon(ic):''}${text}</button>`
const tool=(action,ic,label,disabled=false)=>btn(action,'',ic,'tool',`title="${label}" aria-label="${label}" ${disabled?'disabled':''}`)
const main=$('#main'),modal=$('#modal'),picker=$('#picker')
let queue=[],current=null,seq=0,working=false,filter='All',query='',zoom=1,page=0,textView=false,timer
const storageKey='ledgerlight-reviewed-v1'
let stored=[],storageOK=true
function historyKeys(){
  try {
    const list=JSON.parse(localStorage.getItem(storageKey)||'[]')
    if(!Array.isArray(list)) throw Error()
    return list.filter(x=>typeof x==='string' && /^[a-f0-9]{64}$/.test(x))
  }catch{storageOK=false;return []}
}
stored=historyKeys()
function saveKeys(list){
  try{localStorage.setItem(storageKey,JSON.stringify(list));stored=list}
  catch{storageOK=false;toast('History unavailable. Only this inbox can be checked.')}
}
async function digest(input){
  const bytes=typeof input==='string'?new TextEncoder().encode(input):input
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
}
function toast(text){
  const n=$('#notice')
  n.textContent=text;n.classList.add('show')
  clearTimeout(timer);timer=setTimeout(()=>n.classList.remove('show'),4200)
}
function dialog(title,body,wide=false){
  modal.className=wide?'wide':''
  modal.innerHTML=`<div class="between"><h2 id="dialog-title">${title}</h2>${tool('close','X','Close')}</div>${body}`
  if(!modal.open)modal.showModal()
}
function help(){
  dialog('How to review an invoice',`<div class="prose">
    <h3>1. Choose a document</h3><p>Upload up to 10 files at once, one invoice per file. Each PDF, JPG or PNG can be up to 12 MB and six pages. Use upright, printed English text.</p>
    <h3>2. Compare the data</h3><p>PDF.js reads text and Tesseract runs neural OCR locally. Click a field to find its source. Check the vendor, number, dates, currency, line items and totals. Correct transcription errors only. Add a note explaining any corrections.</p>
    <h3>3. Resolve the flags</h3><p>Red issues block review. Ask the supplier about missing or conflicting figures. Amber flags need a human check. A reissue can match an earlier file even if the punctuation changes. Remove a mistaken import only after investigation.</p>
    <h3>4. Record the review</h3><p>Confirm the original and export a JSON record. Reviewed means a clerk checked the transcription. Payment approval, vendor identity, bank details, purchase orders and receipt of goods remain separate council checks.</p>
    </div>${btn('samples','Explore sample invoices','Files','btn primary')}`)
}
function privacy(){
  dialog('Your data stays in this browser',`<div class="prose"><p>Files, extracted text and edits stay in memory until you remove them or reload the page. Export any records you need first. The app sends no invoice data to a server.</p>
  <h3>Duplicate history</h3><p>Marking an invoice reviewed stores two SHA-256 fingerprints in this browser, one of the file and one of the normalised supplier and invoice number. This history persists until cleared. It is device and site specific. It cannot check other clerks’ work or a council payment ledger.</p>
  <p>Fingerprints can reveal a match if the inputs are known. Use synthetic invoices on shared devices. Clearing history removes prior matches. Open inbox files will still be compared.</p>
  <p>${storageOK?stored.length+' saved fingerprints.':'Storage unavailable. Checking only this inbox.'}</p></div>
  ${btn('forget','Clear duplicate history','Trash2','btn danger',stored.length?'':'disabled')}`)
}
function shortcuts(){
  if(location.protocol!=='https:' || document.documentElement.hasAttribute('data-portable'))return ''
  return `<div class="actions shortcuts">
    <a class="link" href="demo.html" target="_blank" rel="noopener">${icon('Play',15)} Watch demo</a>
    <a class="btn small" href="https://github.com/Maxtyson2148/ledgerlight/releases/download/v1.0.0/Ledgerlight.html" rel="noreferrer">${icon('Download',16)} Offline app</a>
  </div>`
}
function status(r){
  if(r.error)return 'Failed'
  if(!r.data || r.pending)return 'Reading'
  if(r.status==='reviewed')return 'Reviewed'
  const {problems,warnings}=Review.validate(r,queue)
  if(problems.some(x=>x.key==='duplicate'))return 'Duplicate'
  if(problems.length)return 'On hold'
  if(warnings.length)return 'Check details'
  return 'Ready to review'
}
const types={'On hold':['bad','CircleAlert'],Duplicate:['bad','Files'],Failed:['bad','CircleX'],
  Reading:['gray','Clock3'],'Check details':['amber','AlertTriangle'],'Ready to review':['green','CircleCheck'],Reviewed:['blue','CheckCheck']}
function pill(state){
  const [cls,ic]=types[state]
  return `<span class="pill ${cls}">${icon(ic,15)}${state}</span>`
}
function formatted(d){
  if(!d || Review.cents(d.total)===null)return '—'
  return (d.currency?d.currency+' ':'')+Number(Review.money(d.total)).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
}
function sampleRows(all=false){
  const idx=all?[0,1,2,3,4,5,6]:[0,2,3]
  return `<div class="examples ${all?'stack':''}">${idx.map((i)=>`<button class="example" data-action="example" data-i="${i}">
    <span class="tile tone${i}">${icon(['FileCheck2','Files','CircleAlert','ScanText','FileImage','FileSearch','Layers'][i],22)}</span>
    <span><small>${examples[i].detail}</small><b>${examples[i].label}</b></span>${icon('ArrowUpRight',17)}
  </button>`).join('')}</div>`
}
function samples(){
  dialog('Sample invoices',`<p>Generate a review from the original file. Open both Harbour examples in order to test a duplicate.</p>${sampleRows(true)}
  <div class="actions">${btn('all','Load all seven','Layers','btn primary')}</div>`)
}
function goHome(){
  current=null;filter='All';query=''
  home()
  window.scrollTo(0,0)
}
function home(){
  const empty=queue.length===0
  document.title='Ledgerlight · Invoice inbox'
  main.className='wrap'
  main.innerHTML=`<div class="between heading"><div><h1>Invoice inbox</h1>
  <p>${empty?'Extract invoice details and catch discrepancies before payment.':'Review extracted data and resolve flagged invoices.'}</p></div>
  ${empty?shortcuts():`<div class="actions">${btn('samples','Samples','Files') }${btn('pick','Add invoices','Plus','btn primary')}</div>`}</div>
  ${empty?`<section class="drop" aria-label="Upload invoices">
    <img class="papers" src="papers.svg" alt="">
    <div class="intro"><span class="eyebrow">${icon('ScanLine',17)} AI INVOICE READER</span>
    <h2>Drop invoices here</h2>
    <p>PDF, JPG or PNG &nbsp;·&nbsp; Up to 12 MB per file</p>
    <div class="actions">${btn('pick','Browse files','Upload','btn white') }${btn('example','Try a sample '+icon('ArrowRight',16),'','textbtn','data-i="0"')}</div></div>
  </section>
  <section class="sampleArea"><div class="between"><h2>Sample invoices</h2>${btn('samples','View all 7 '+icon('ArrowRight',16),'','link')}</div>${sampleRows()}</section>
  <div class="foot">${icon('LockKeyhole',15)} Files are processed on this device and cleared on reload.</div>`:
  `<div class="queueHead"><div id="filters"></div><label class="search">${icon('Search',17)}<input type="search" id="search" aria-label="Search invoices" placeholder="Search invoices" value="${esc(query)}"></label></div>
  <div id="table"></div><div class="between hint"><span>Drop more files anywhere. Export before reloading.</span>${btn('clear','Clear inbox','Trash2','link muted')}</div>`}
  ${storageOK?'':'<p class="amber warning">Storage is unavailable. Duplicates are checked only in this inbox.</p>'}`
  if(!empty) table()
}
function matches(r,f){
  const s=status(r)
  return f==='All'||(f==='Flagged'&&['On hold','Duplicate','Check details','Failed'].includes(s))||
    (f==='Ready'&&s==='Ready to review')||f===s
}
function table(){
  if(!$('#table'))return
  $('#filters').innerHTML=['All','Flagged','Ready','Reviewed'].map(f=>btn('filter',f+' <em>'+queue.filter(r=>matches(r,f)).length+'</em>','',filter===f?'tab active':'tab',`data-filter="${f}" aria-pressed="${filter===f}"`)).join('')
  const list=queue.filter(r=>matches(r,filter)&&[r.name,r.data?.vendor,r.data?.number].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  $('#table').innerHTML=list.length?`<div class="row th"><span>Supplier / file</span><span>Invoice no.</span><span>Total</span><span>Status</span></div>`+
    list.map(r=>`<div class="row">
    <button class="rowOpen" data-action="open" data-id="${r.order}" ${r.data&&!r.pending?'':'disabled'}>
    <span class="tile">${icon(r.name.toLowerCase().endsWith('.pdf')?'FileText':'FileImage',20)}</span>
    <span class="truncate"><b>${esc(r.data?.vendor||r.name)}</b><small>${esc(r.error||(!r.data?r.progress:r.name))}</small></span></button>
    <span class="num">${esc(r.data?.number||'—')}</span><span class="amt">${formatted(r.data)}</span><span>${pill(status(r))}</span>
    <span class="rowTools"><button class="tool" title="Remove file" aria-label="Remove ${esc(r.name)}" data-action="remove" data-id="${r.order}">${icon('Trash2',16)}</button>
    <button class="tool" aria-label="Open ${esc(r.name)}" data-action="open" data-id="${r.order}" ${r.data&&!r.pending?'':'disabled'}>${icon('ChevronRight')}</button></span></div>`).join(''):
    `<div class="empty">No matching invoices. ${btn('home','Reset filters','','link')}</div>`
}
async function checkHistory(r){
  const ticket=r.revision=(r.revision||0)+1
  r.pending=true
  try {
    const id=await digest(Review.key(r.data))
    if(r.revision!==ticket)return
    r.idHash=id
    r.remembered=stored.includes(id)||stored.includes(r.hash)
  }finally{if(r.revision===ticket)r.pending=false}
}
function discard(r){
  queue=queue.filter(x=>x!==r)
  for(const p of r.pages||[])URL.revokeObjectURL(p.image)
}
function addFiles(files) {
  if(!files.length)return
  if(files.length>10||queue.length+files.length>30){toast('Choose up to 10 files. This inbox holds 30 at a time.');return}
  if(!crypto.subtle||!globalThis.DecompressionStream){toast('Use a current browser on HTTPS, localhost or a local file.');return}
  const single=files.length===1
  for(const file of files)queue.push({file,name:file.name,order:++seq,progress:'Waiting',auto:single})
  goHome()
  processNext()
}
async function processNext(){
  if(working)return
  working=true
  try{
    let r
    while((r=queue.find(x=>x.file))){
      const file=r.file;delete r.file
      try{
        if(!file.size||file.size>Reader.limit)throw Error('Choose a non-empty file up to 12 MB.')
        const bytes=new Uint8Array(await file.arrayBuffer())
        r.hash=await digest(bytes)
        const result=await Reader.read(bytes,msg=>{r.progress=msg;table()})
        Object.assign(r,result,{original:structuredClone(result.data),note:'',confirmed:false})
        if(!queue.includes(r)){discard(r);continue}
        await checkHistory(r)
        if(r.auto&&!current&&queue.includes(r)&&!modal.open)openRecord(r)
      }catch(e){
        r.error=e.message?.slice(0,160)||'Could not read this file.'
        if(queue.includes(r))toast(r.error)
      }
      if(!current)table()
      else updateChecks()
    }
  }finally{working=false}
}
function openRecord(r){
  if(!r?.data||r.pending||r.error)return
  current=r;page=0;zoom=1;textView=false
  if(!r.status)r.confirmed=false
  detail()
  window.scrollTo(0,0)
}
function detail(){
  const r=current,d=r.data
  document.title='Review invoice · Ledgerlight'
  main.className='wrap detail'
  main.innerHTML=`<div class="between reviewHead"><div class="crumb">${btn('home','Inbox','ArrowLeft','link')}<span>/</span><strong>${esc(r.name)}</strong></div>
  <div class="actions">${btn('export','Export JSON','Download','btn small')}</div></div>
  <div class="split"><section class="panel viewer" aria-label="Source document">
    <div id="viewerTools"></div><div id="page"></div><div id="source"></div>
  </section>
  <section class="panel editor">
    <div class="between"><h2>Invoice review</h2><div id="state"></div></div>
    <div id="checks" aria-live="polite"></div>
    <div id="fields"></div>
    <div class="decision" id="decision"></div>
  </section></div>`
  viewer();fields();updateChecks()
}
function viewer(){
  const r=current,p=r.pages[page]
  $('#viewerTools').innerHTML=`<div class="between toolbar">
    <div>${tool('prev','ChevronLeft','Previous page',!page)}<span>${page+1} / ${r.pages.length}</span>${tool('next','ChevronRight','Next page',page===r.pages.length-1)}</div>
    <div>${btn('view',textView?'Image':'Text',textView?'FileImage':'ScanText','link')}
    ${textView?'':`<span class="divider"></span>${tool('minus','Minus','Zoom out',zoom<=0.75)}${btn('fit',Math.round(zoom*100)+'%','','fit')}${tool('plus','Plus','Zoom in',zoom>=2.5)}`}</div>
  </div>`
  $('#page').innerHTML=textView?`<div class="transcript">${r.lines.filter(l=>l.page===page).map(l=>`<div data-line="${l.top}">${esc(l.text)}</div>`).join('')||'No text found on this page.'}</div>`:
    `<div class="paper" style="width:${zoom*100}%"><img alt="Invoice page ${page+1}" src="${p.image}"><div id="highlight" hidden></div></div>`
  $('#source').innerHTML=`${icon('ScanLine',16)} ${p.source==='PDF text'?'PDF text':'Scanned page'} &nbsp;·&nbsp; ${p.confidence===null?'OCR unavailable':'OCR confidence '+p.confidence+'%'}`
}
function highlight(key){
  const line=current.evidence[key]
  if(line&&page!==line.page){page=line.page;viewer()}
  const marker=$('#highlight')
  if(marker) {
    marker.hidden=!line
    if(line){marker.style.top=Math.max(0,line.top*100-0.3)+'%';marker.style.height=(line.height*100+0.7)+'%'}
  }
  document.querySelectorAll('[data-line]').forEach(el=>el.classList.toggle('lit',+el.dataset.line===line?.top))
  const el=textView?$('.lit'):marker
  if(line&&el){
    const rect=el.getBoundingClientRect(),box=$('#page').getBoundingClientRect()
    if(rect.top<box.top||rect.bottom>box.bottom)$('#page').scrollTop+=rect.top-box.top-box.height/2
  }
}
function fields(){
  const r=current,d=r.data,locked=r.status==='reviewed'
  const disabled=locked?'disabled':''
  function input(k){
    const value=esc(d[k]),e=r.evidence[k],date=k==='issued'||k==='due'
    const source=k==='vendor'&&r.guessed?'Heading':e?'p. '+(e.page+1):'Manual'
    return `<label class="field" data-field="${k}"><span>${Review.labels[k]}<small>${source}</small></span>
    ${k==='currency'?`<select data-key="${k}" ${disabled}><option value="">Select</option>${Review.currencies.map(c=>`<option ${d.currency===c?'selected':''}>${c}</option>`).join('')}</select>`:
    `<input data-key="${k}" type="${date?'date':'text'}" maxlength="180" value="${value}" placeholder="Required" ${disabled} ${['subtotal','tax','total'].includes(k)?'inputmode="decimal"':''}>`}</label>`
  }
  $('#fields').innerHTML=`<div class="between section"><h3>Invoice details</h3>${locked?'':btn('reset','Reset edits','RotateCcw','link muted')}</div>
    <div class="grid">${['vendor','number','currency','issued','due'].map(input).join('')}</div>
    <div class="between section" data-field="items"><h3>Line items <em>${d.items.length}</em></h3>${locked?'':btn('add','Add row','Plus','link')}</div>
    <div class="items"><div class="item itemHead"><span>Description</span><span>Qty</span><span>Unit price</span><span>Amount</span></div>
    ${d.items.map((item,i)=>`<div class="item" data-field="item${i}">${Object.keys(item).map(k=>`<input aria-label="${k} ${i+1}" data-key="item${i}" data-index="${i}" data-col="${k}" value="${esc(item[k])}" ${disabled} maxlength="200" ${k==='description'?'':'inputmode="decimal"'}>`).join('')}
    ${locked?'':btn('delete','', 'X','tool',`aria-label="Delete item ${i+1}" data-i="${i}"`)}</div>`).join('')}</div>
    <div class="section"><h3>Totals</h3></div><div class="totals">${['subtotal','tax','total'].map(input).join('')}</div>
    <label class="field note"><span id="noteLabel">Review note</span><textarea id="note" rows="2" maxlength="500" placeholder="Record corrections or follow-up details" ${disabled}>${esc(r.note)}</textarea></label>`
}
function changed(r){return JSON.stringify(r.data)!==JSON.stringify(r.original)}
function updateChecks(){
  const r=current
  if(!r)return
  const {problems,warnings}=Review.validate(r,queue),locked=r.status==='reviewed'
  $('#state').innerHTML=pill(status(r))
  const flag=(x,tone)=>btn('jump',esc(x.message),tone==='bad'?'CircleAlert':'AlertTriangle','flag '+tone,`data-target="${x.key}"`)
  $('#checks').innerHTML=locked?`<div class="flag blue">${icon('CheckCheck')} Review recorded. Payment is separate.</div>`:
    problems.map(p=>flag(p,'bad')).join('')+warnings.map(p=>flag(p,'amber')).join('')||
    `<div class="flag green">${icon('CircleCheck')} Totals balance. No duplicate found in local records.</div>`
  document.querySelectorAll('[data-field]').forEach(el=>{
    const key=el.dataset.field
    el.classList.toggle('invalid',problems.some(p=>p.key===key))
    el.classList.toggle('caution',warnings.some(p=>p.key===key))
  })
  const edited=changed(r)
  $('#noteLabel').textContent=edited?'Review note · Required for corrections':'Review note'
  const blocked=problems.length||r.pending
  $('#decision').innerHTML=locked?`<p>Reviewed ${esc(new Date(r.reviewedAt).toLocaleString())}</p>${btn('export','Export reviewed JSON','Download','btn primary')}`:
    `<label class="confirm"><input id="confirm" type="checkbox" ${r.confirmed?'checked':''} ${blocked?'disabled':''}>I checked the source, vendor, dates, line items, totals and any flags.</label>
    <div class="between"><small>${blocked?'Resolve blocking issues first.':edited&&!r.note.trim()?'Explain your corrections.':'No payment will be made.'}</small>
    ${btn('finish','Mark reviewed','Check','btn primary',blocked||!r.confirmed||(edited&&!r.note.trim())?'disabled':'')}</div>`
}

async function finish(){
  const r=current
  if(!r||r.pending||!r.confirmed||r.status==='reviewed'||(changed(r)&&!r.note.trim()))return
  stored=historyKeys()
  await checkHistory(r)
  if(r!==current||r.pending||!r.confirmed)return
  if(Review.validate(r,queue).problems.length){r.confirmed=false;updateChecks();return}
  r.status='reviewed'
  r.reviewedAt=new Date().toISOString()
  saveKeys([...new Set([...stored,r.hash,r.idHash])])
  detail();window.scrollTo(0,0)
  if(storageOK)toast('Review recorded. Export the JSON to keep a copy.')
}
function exportRecord(){
  const r=current
  const record={version:1,file:r.name,fileSHA256:r.hash,status:status(r),reviewedAt:r.reviewedAt||null,
    paymentAuthorised:false,fields:r.data,initialExtraction:r.original,reviewNote:r.note,
    ...Review.validate(r,queue),sources:r.pages.map(({source,confidence})=>({source,ocrConfidence:confidence})),
    duplicateScope:'This inbox and reviewed fingerprints in this browser only'}
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}))
  a.download=(r.data.number||'invoice').replace(/[^a-z0-9_-]/gi,'_')+'-'+(r.status||'draft')+'.json'
  a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
function loadSamples(indices){
  modal.close()
  addFiles(indices.map(i=>new File([Reader.decode(examples[i].data)],examples[i].file)))
}
async function refreshHistory(){
  stored=historyKeys()
  for(const r of queue)if(r.data&&!r.status){r.confirmed=false;await checkHistory(r)}
  if(current)updateChecks();else table()
}
document.addEventListener('click',async e=>{
  const button=e.target.closest('button[data-action]')
  if(!button)return
  const {action,id,i,target}=button.dataset,r=current
  const row=queue.find(x=>x.order===Number(id))
  switch(action){
    case 'home':goHome();break
    case 'close':modal.close();break
    case 'help':help();break
    case 'privacy':privacy();break
    case 'forget':dialog('Clear reviewed fingerprints?',`<p>Past reviews will no longer be checked after you clear this browser’s history. This cannot be undone.</p>${btn('forget-confirm','Clear fingerprints','Trash2','btn danger')}`);break
    case 'forget-confirm':saveKeys([]);await refreshHistory();modal.close();break
    case 'pick':picker.click();break
    case 'samples':samples();break
    case 'example':loadSamples([Number(i)]);break
    case 'all':loadSamples(examples.map((_,j)=>j));break
    case 'filter':filter=button.dataset.filter;table();break
    case 'open':openRecord(row);break
    case 'remove':case 'clear':
      dialog(row?'Remove this file?':'Clear the inbox?',`<p>${row?esc(row.name):'All current files'} and unsaved edits will be removed. Reviewed fingerprints are kept separately.</p>
      <div class="actions">${btn('remove-confirm','Remove','Trash2','btn danger',`data-id="${id||''}"`)}${btn('close','Cancel')}</div>`);break
    case 'remove-confirm':
      if(row)discard(row);else [...queue].forEach(discard)
      modal.close();goHome();break
    case 'view':textView=!textView;viewer();break
    case 'next':page++;viewer();break
    case 'prev':page--;viewer();break
    case 'minus':case 'plus':case 'fit':
      zoom=action==='fit'?1:zoom+(action==='plus'?0.25:-0.25);viewer();break
    case 'jump': {
      const key=target==='duplicate'?'number':['scan','document'].includes(target)?'vendor':target
      const dest=$('[data-key="'+key+'"]')||$('[data-field="'+key+'"]')
      dest?.scrollIntoView({block:'center'});dest?.focus({preventScroll:true});break
    }
    case 'reset':
      dialog('Restore the original extraction?',`<p>Current edits and the review note will be lost.</p><div class="actions">${btn('reset-confirm','Restore','RotateCcw','btn primary') }${btn('close','Cancel')}</div>`);break
    case 'reset-confirm':
      r.data=structuredClone(r.original);r.note='';r.confirmed=false
      r.evidence=Review.extract(r.lines).evidence
      modal.close();await checkHistory(r);detail();break
    case 'add':
      if(r.data.items.length>=150){toast('Maximum 150 line items.');break}
      r.data.items.push({description:'',qty:'',price:'',amount:''})
      r.confirmed=false;fields();updateChecks();$('[data-key="item'+(r.data.items.length-1)+'"]').focus();break
    case 'delete':
      r.data.items.splice(Number(i),1)
      for(let j=Number(i);j<r.data.items.length;j++)r.evidence['item'+j]=r.evidence['item'+(j+1)]
      delete r.evidence['item'+r.data.items.length]
      r.confirmed=false;fields();updateChecks();break
    case 'finish':await finish();break
    case 'export':exportRecord();break
  }
})
document.addEventListener('input',async e=>{
  const t=e.target,r=current
  if(t.id==='search'){query=t.value;table();return}
  if(!r||r.status==='reviewed')return
  if(t.id==='confirm'){r.confirmed=t.checked;updateChecks();$('#confirm').focus({preventScroll:true});return}
  if(t.id==='note'){r.note=t.value;r.confirmed=false;updateChecks();return}
  const {key,index,col}=t.dataset
  if(!key)return
  if(col)r.data.items[index][col]=t.value
  else r.data[key]=t.value
  r.confirmed=false
  if(['vendor','number'].includes(key)){
    const result=checkHistory(r);updateChecks();await result
  }
  if(current===r)updateChecks()
})
document.addEventListener('focusin',e=>{
  if(current&&e.target.dataset.key)highlight(e.target.dataset.key)
})
picker.addEventListener('change',()=>{const files=Array.from(picker.files);picker.value='';addFiles(files)})
window.addEventListener('storage',e=>{if(e.key===storageKey||e.key===null)refreshHistory()})
window.addEventListener('dragover',e=>{
  if(!e.dataTransfer.types.includes('Files'))return
  e.preventDefault();if(!modal.open)$('#overlay').hidden=false
})
window.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('#overlay').hidden=true})
window.addEventListener('drop',e=>{
  e.preventDefault();$('#overlay').hidden=true
  if(!modal.open)addFiles(Array.from(e.dataTransfer.files))
})
document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon))
home()
