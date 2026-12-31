// Deterministic synthetic documents. None of these values feed the parser.
const {PDFDocument, StandardFonts, rgb} = require('pdf-lib')
const {createCanvas} = require('@napi-rs/canvas')
const {writeFileSync} = require('node:fs')
const samples=[]
function add(file,label,detail,bytes){
  writeFileSync(file,bytes)
  samples.push({file,label,detail,data:Buffer.from(bytes).toString('base64')})
}
async function pdf(lines, color=[0.07,0.25,0.24]){
  const doc=await PDFDocument.create()
  doc.setCreationDate(new Date(0));doc.setModificationDate(new Date(0))
  const regular=await doc.embedFont(StandardFonts.Helvetica)
  const bold=await doc.embedFont(StandardFonts.HelveticaBold)
  for(const [idx,rows] of lines.entries()){
    const page=doc.addPage([560,690])
    const ink=rgb(...color)
    page.drawRectangle({x:0,y:680,width:560,height:10,color:ink})
    let y=621
    for(const [i,line] of rows.entries()){
      if(!line){y-=18;continue}
      const isHeader=/^Description|^Service\s*\|/i.test(line)
      const total=/^(Grand total|Total due|Invoice total|Amount due|Balance due)/i.test(line)
      const emphasized=i===0||isHeader||total
      if(isHeader||total)page.drawRectangle({x:30,y:y-9,width:500,height:32,color:ink,opacity:0.075})
      const size=i===0?23:total?15:isHeader?11:12
      const parts=line.split('|'),font=emphasized?bold:regular
      parts.forEach((text,j)=>{
        let x=40
        if(j) x=(parts.length===2?515:[40,310,405,515][j])-font.widthOfTextAtSize(text,size)
        page.drawText(text,{x,y,size,font,color:ink})
      })
      y-=i===0?48:isHeader?38:31
    }
    page.drawLine({start:{x:40,y:66},end:{x:520,y:66},thickness:0.6,color:ink})
    page.drawText('SAMPLE DOCUMENT    /    FOR TESTING ONLY',{x:40,y:40,size:9,font:bold,color:ink})
    page.drawText('Page '+(idx+1)+' of '+lines.length,{x:460,y:40,size:9,font:regular,color:ink})
  }
  return doc.save({useObjectStreams:false})
}
function scan(rows,tilt){
  const c=createCanvas(1460,1760),g=c.getContext('2d')
  g.fillStyle=tilt?'#edeae6':'white';g.fillRect(0,0,c.width,c.height)
  g.translate(100,160);g.rotate(tilt)
  rows.forEach((r,i)=>{
    g.fillStyle=tilt?'#565353':'#222'
    g.font=i===0?'bold 56px "Liberation Sans"':'36px "Liberation Mono"'
    g.fillText(r,0,95*i)
  })
  if(tilt){
    g.fillStyle='#bbb8b3'; g.fillRect(0,659,1210,6)
    g.fillStyle='#d2cfca';g.fillRect(420,339,8,850)
  }
  return c.toBuffer('image/jpeg',tilt?53:90)
}
async function main(){
  add('01-harbour.pdf','Harbour Office Supply','Clean digital PDF',await pdf([[
    'Harbour Office Supply','INVOICE   |Invoice No: HBR-2048','Bill to: Westbridge City Council|Invoice date: 14 May 2026',
    'Currency: USD|Due date: 13 Jun 2026','',
    'Description|Qty|Unit price|Amount','Recycled copy paper|12|25.00|300.00',
    'Archive boxes|8|15.50|124.00','Ink cartridges|2|48.00|96.00','',
    'Subtotal|520.00','Tax (10%)|52.00','Total due|USD 572.00'
  ]]))
  add('02-reissue.pdf','Harbour Office Supply','Reissued invoice',await pdf([[
    'HARBOUR OFFICE SUPPLY','Invoice # HBR2048','Date issued: 2026-05-14','Payment due: 2026-06-13','',
    'Description|Quantity|Rate|Amount','Recycled copy paper|12|25.00|300.00','Archive boxes|8|15.50|124.00','Ink cartridges|2|48.00|96.00',
    'Subtotal|520.00','Sales tax|52.00','Grand total|USD 572.00','Copy for accounts payable'
  ]],[0.2,0.27,0.47]))
  add('03-park.pdf','Linden Park Services','Incorrect total',await pdf([[
    'Linden Park Services','Tax invoice: LP-703','Bill to: Westbridge Parks','Invoice date: 27/05/2026','Due date: 26/06/2026','',
    'Service|Qty|Price|Total','Tree inspections|3|140.00|420.00','Mulch delivery|4|45.00|180.00','',
    'Net total|600.00','VAT 20%|120.00','Invoice total|GBP 780.00'
  ]],[0.27,0.34,0.1]))
  add('04-cleaning.jpg','Beacon Cleaning Ltd','Skewed scan',scan([
    'Beacon Cleaning Ltd','Invoice No: BC-3017','Invoice date: 04/05/2026','Due date: 18/05/2026','Currency: EUR','',
    'Description              Qty    Price    Amount','Hall cleaning              3    70.00    210.00',
    'Window washing             2    35.00     70.00','','Subtotal                                 280.00',
    'Tax                                       56.00','Total due                                336.00','','SAMPLE DOCUMENT'
  ],-0.023))
  const img=scan(['Shoreline Hardware','Invoice number: SH-8871','Invoice date: 2026-07-21','Due date: 2026-08-20','Currency: USD','',
    'Description              Qty     Rate     Total','Safety cones               8    15.00    120.00','Work lights                3    60.00    180.00','',
    'Subtotal                                 300.00','Tax                                       24.00','Grand total                              324.00','','SAMPLE DOCUMENT'],0)
  const d=await PDFDocument.create()
  d.setCreationDate(new Date(0));d.setModificationDate(new Date(0))
  const jpg=await d.embedJpg(img)
  d.addPage([584,704]).drawImage(jpg,{x:0,y:0,width:584,height:704})
  add('05-hardware.pdf','Shoreline Hardware','Image-only PDF',await d.save())
  add('06-transit.pdf','Orbit Transit','Missing details',await pdf([[
    'Orbit Transit','INVOICE','Bill to: Westbridge City Council','Date: 31 December 2026','',
    'Description|Qty|Price|Amount','Community shuttle|5|110.00|550.00','','Subtotal|550.00','Tax|0.00','Amount due|$550.00'
  ]],[0.32,0.17,0.39]))
  add('07-repairs.pdf','Keystone Works','Two pages',await pdf([[
    'Keystone Works','Invoice number: KW-901','Invoice date: 30 Nov 2026','Due date: 30 Dec 2026','Currency: INR','',
    'Description|Qty|Rate|Amount','Street light repairs|5|1,200.00|6,000.00'
  ],[
    'Keystone Works','Invoice number: KW-901','Description|Qty|Rate|Amount','LED fittings|10|350.00|3,500.00','',
    'Subtotal|9,500.00','CGST 9%|855.00','SGST 9%|855.00','Grand total|INR 11,210.00'
  ]],[0.53,0.21,0.13]))
  writeFileSync('examples.js','// Binary samples for offline use. Generated by samples.cjs.\nglobalThis.examples = '+JSON.stringify(samples,null,1)+';\n')
}
main()
