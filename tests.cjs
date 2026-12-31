const test=require('node:test')
const assert=require('node:assert/strict')
require('./review.js')
require('./reader.js')
const {extract,validate,cents,key,dateOf}=Review
const template=[
  'Vendor: Green and Co','Invoice No: B-425','Invoice date: 26 June 2026',
  'Due date: 26 July 2026','Description Qty Rate Amount','Booklets 1.5 20.00 30.00',
  'Subtotal 30.00','Tax 3.00','Grand Total GBP 33.00'
]
function record(rows=template) {
  return {...extract(rows.map(text=>({text,page:0}))),order:2,hash:'different'}
}
function failures(r,q=[]){return validate(r,q).problems.map(x=>x.key)}
test('Complete document preserves source lines and decimal quantities',()=>{
  const r=record()
  assert.deepEqual(failures(r),[])
  assert.equal(r.evidence.item0.text,template[5])
  assert.equal(r.data.items[0].qty,'1.5')
  assert.equal(r.data.vendor,'Green and Co')
  assert.equal(r.data.number,'B-425')
})
test('Calendar rejects rollover and handles leap years',()=>{
  assert.equal(dateOf('31/04/2026'),null)
  assert.equal(dateOf('29 February 2024').value,'2024-02-29')
  assert.equal(dateOf('2023-02-29'),null)
  assert.equal(dateOf('02/03/2026').ambiguous,true)
  assert.equal(dateOf('04/23/2026').value,'2026-04-23')
})
test('An inverted date order blocks review',()=>{
  const r=record();r.data.due='2026-01-01'
  assert.deepEqual(failures(r),['due'])
})
test('Amounts use integer cents including Indian grouping',()=>{
  assert.equal(cents('1,23,456.78'),12345678)
  assert.equal(cents('1,000,000.9'),100000090)
  assert.equal(cents('0.1')+cents('0.2'),cents('0.3'))
  for(const v of ['1,50','2.224','1e3','-10','','12,','001,1',null,'-0.01','Infinity'])
    assert.equal(cents(v),null)
})
test('Multiplication rounds half a cent up',()=>{
  const r=record()
  Object.assign(r.data.items[0],{qty:'0.5',price:'59.99'})
  assert.deepEqual(failures(r),[])
  r.data.items[0].price='59.98'
  assert.deepEqual(failures(r),['item0'])
})
test('Line sum and gross total checked independently',()=>{
  const r=record(); r.data.subtotal='99.00'
  assert.deepEqual(failures(r),['subtotal','total'])
})
test('Missing values remain empty, even when they could be guessed',()=>{
  const r=record(['Coast Supply','Invoice date: 01/02/2026','Total $10.00'])
  assert.equal(r.data.number,'')
  assert.equal(r.data.currency,'')
  assert.equal(r.data.tax,'')
  assert.equal(r.data.due,'')
  assert.equal(r.warnings[0].key,'issued')
  assert.ok(failures(r).includes('items'))
})
test('Repeated invoice with case and punctuation changes is blocked',()=>{
  const a=record(),b=record()
  a.hash='a';a.order=1
  b.data.vendor='Green AND co.';b.data.number='b 425'
  assert.equal(key(a.data),key(b.data))
  assert.deepEqual(failures(b,[a,b]),['duplicate'])
  assert.deepEqual(failures(a,[a,b]),[])
  b.data.vendor='Greenway'
  assert.deepEqual(failures(b,[a,b]),[])
})
test('Identical file still matches after an edit',()=>{
  const a=record(),b=record();a.order=1;b.data.number='XX'
  assert.deepEqual(failures(b,[a]),['duplicate'])
})
test('Prior review and same-browser fingerprints block a repeat',()=>{
  const a=record(),b=record();b.order=9;b.status='reviewed'
  assert.deepEqual(failures(a,[b]),['duplicate'])
  a.remembered=true
  assert.deepEqual(failures(a),['duplicate'])
})
test('Conflicting values surface instead of silently replacing the first',()=>{
  const r=record([...template,'Invoice number: X-251','Grand total USD 43.00'])
  assert.ok(['number','currency','total'].every(k=>r.warnings.some(w=>w.key===k)))
  assert.equal(r.data.total,'33.00')
})
test('Mixed tax components are combined with a visible caution',()=>{
  const r=record([...template.slice(0,7),'CGST 1.50','SGST 1.50','Total INR 33'])
  assert.equal(r.data.tax,'3.00')
  assert.deepEqual(failures(r),[])
  assert.ok(r.warnings.some(w=>w.key==='tax'))
})
test('No line items, malformed quantity and missing tax fail closed',()=>{
  const r=record();r.data.items[0].qty='0';r.data.tax=''
  assert.deepEqual(failures(r),['tax','item0'])
  r.data.items=[]
  assert.ok(failures(r).includes('items'))
})
test('OCR-only scans always require an explicit check',()=>{
  const r=record();r.ocrOnly=true;r.lowQuality=true
  assert.equal(validate(r).warnings.length,2)
})
test('Signatures reject invalid uploads, including renamed HTML',async()=>{
  const bytes=new TextEncoder().encode('<html>wrong type</html>')
  assert.throws(()=>Reader.fileType(bytes),/valid PDF/)
  await assert.rejects(Reader.read(new Uint8Array(Reader.limit+1)),/12 MB/)
  assert.equal(Reader.fileType(new Uint8Array([255,216,255])),'image/jpeg')
})
test('Long PDFs are rejected without partially reviewing one',async()=>{
  const adapter={pdf:()=>({getDocument:()=>({promise:Promise.resolve({numPages:7,destroy(){}})})})}
  await assert.rejects(Reader.read(new TextEncoder().encode('%PDF-'),()=>{},adapter),/six pages/)
})
test('A credit, void, pro forma or paid document cannot clear the gate',()=>{
  for(const tag of ['Credit memo','VOID','Pro forma invoice','Paid in full','Quotation']){
    assert.ok(failures(record([tag,...template])).includes('document'))
  }
})
test('Conflicting invoice numbers must be split before review',()=>{
  assert.ok(failures(record([...template,'Invoice no: B-426'])).includes('number'))
})
test('Amounts can precede or follow an explicit currency',()=>{
  const r=record([...template.slice(0,-1),'Invoice total: 33.00 GBP'])
  assert.equal(r.data.total,'33.00')
  assert.deepEqual(failures(r),[])
})
