// Captioned walkthrough made from browser captures of the live code and synthetic files.
// Dependencies for this optional recording are isolated in the GitHub workflow.
const {chromium}=require('playwright-core')
const fs=require('node:fs')
const http=require('node:http')
const {execFileSync}=require('node:child_process')
const {strict:assert}=require('node:assert')
const path=require('node:path')
const frames=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'ledgerlight-'))
const types={'.js':'text/javascript','.html':'text/html','.css':'text/css','.svg':'image/svg+xml'}
const portable=path.join(frames,'Ledgerlight.html')
execFileSync(process.execPath,['portable.cjs',portable])
const server=http.createServer((req,res)=>{
  if(req.url==='/portable'){
    res.writeHead(200,{'Content-Type':'text/html'})
    res.end(fs.readFileSync(portable))
    return
  }
  const name=req.url==='/'?'index.html':req.url.slice(1)
  if(!/^[a-z.-]+$/.test(name)||!types[path.extname(name)]||!fs.existsSync(name)){
    res.writeHead(404);res.end();return
  }
  res.writeHead(200,{'Content-Type':types[path.extname(name)]})
  res.end(fs.readFileSync(name))
})
async function main(){
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/usr/bin/google-chrome',headless:true})
  try{
    const p=await browser.newPage({viewport:{width:1440,height:1000},reducedMotion:'reduce',locale:'en-GB'})
    p.setDefaultTimeout(45000)
    p.on('pageerror',e=>console.error(e.message))
    await p.goto('http://127.0.0.1:'+server.address().port+'/')
    await p.addStyleTag({content:'body{padding-bottom:130px}'})
    const manifest=[], starts=[]
    let count=0,seconds=0
    async function capture(title,caption,sec=9,selector=''){
      starts.push(seconds)
      console.log(title)
      await p.evaluate(({title,caption,selector})=>{
        document.getElementById('caption')?.remove()
        document.getElementById('ring')?.remove()
        const note=document.createElement('section')
        note.id='caption'
        note.style.cssText='position:fixed;bottom:0;left:0;right:0;height:126px;background:#082e29;color:white;padding:20px 64px;z-index:1001;font:25px/1.3 Arial,sans-serif;box-shadow:0 -5px 22px #092d2814'
        const h=document.createElement('div')
        h.style.cssText='color:#bff0c6;font:bold 16px Arial;letter-spacing:2px;text-transform:uppercase;margin-bottom:9px'
        h.textContent=title
        note.append(h,document.createTextNode(caption))
        document.body.append(note)
        if(selector){
          const node=document.querySelector(selector)
          if(!node)throw Error('Missing '+selector)
          const b=node.getBoundingClientRect()
          const ring=document.createElement('div')
          ring.id='ring'
          ring.style.cssText='position:fixed;pointer-events:none;z-index:999;border-radius:12px;border:3px solid #f3a724;top:'+(b.y-5)+'px;left:'+(b.x-5)+'px;width:'+(b.width+10)+'px;height:'+(b.height+10)+'px'
          document.body.append(ring)
        }
      },{title,caption,selector})
      const file='frame'+(++count)+'.png'
      await p.screenshot({path:path.join(frames,file)})
      manifest.push('file '+file+'\nduration '+sec)
      seconds+=sec
      await p.evaluate(()=>{document.getElementById('caption')?.remove();document.getElementById('ring')?.remove()})
    }
    const click=async action=>p.locator('[data-action="'+action+'"]').first().click()
    const open=async file=>p.getByRole('button',{name:'Open '+file,exact:true}).click()
    const top=async()=>p.evaluate(()=>window.scrollTo(0,0))
    const bottom=async()=>p.evaluate(()=>window.scrollTo(0,document.body.scrollHeight))
    await capture('Ledgerlight   /   Shaik Shoeb','A city council paid an invoice twice. This walkthrough shows how a clerk can catch a repeat and check what the reader missed.',10)
    await capture('01   /   Import','Choose PDFs or scans. The OCR model runs inside the browser. These seven synthetic invoices include a reissue and a damaged scan.',9,'[data-action="pick"]')
    await p.locator('#picker').setInputFiles(fs.readdirSync('.').filter(x=>/^0[1-7]-/.test(x)).sort())
    await p.getByRole('button',{name:'Open 07-repairs.pdf'}).waitFor()
    await p.waitForFunction(()=>document.querySelectorAll('.rowOpen:not(:disabled)').length===7,null,{timeout:150000})
    assert.equal(await p.locator('.rowOpen').count(),7)
    await capture('02   /   Triage','The first invoice is ready for comparison. Its reissue is a duplicate. The third invoice is on hold even though its fields are legible.',10)
    await open('01-harbour.pdf')
    await capture('03   /   Match the original','The document stays on the left. On the right, compare the supplier, number and dates. A heading is a suggested vendor name.',9)
    await p.locator('[data-key="number"]').focus()
    await capture('04   /   Trace the evidence','Selecting the number highlights its source line. This is HBR-2048. Its punctuation will matter when the second copy arrives.',9,'[data-field="number"]')
    await p.locator('[data-key="total"]').focus()
    await bottom()
    await capture('05   /   Reconcile','The three items total 520 dollars. Adding 52 in tax gives 572. The app checks quantities, unit prices, line amounts and the final sum.',10,'.totals')
    await p.locator('[data-key="tax"]').fill('53.00')
    await top()
    await capture('06   /   Catch an edit','A simulated typing error changes the tax to 53. The check immediately flags a one-dollar mismatch and blocks review.',9,'#checks')
    await p.locator('[data-key="tax"]').fill('52.00')
    await p.locator('#note').fill('Compared three lines and tax with the original. Checked supplier reference.')
    await p.locator('#confirm').click()
    await click('finish')
    await p.getByText('Review recorded. Payment is separate.').waitFor()
    await capture('07   /   Human decision','After correcting the entry and comparing it to the source, the clerk records a review. This action cannot release money.',10,'#state')
    const download=p.waitForEvent('download')
    await click('export')
    const data=JSON.parse(fs.readFileSync(await (await download).path(),'utf8'))
    assert.equal(data.paymentAuthorised,false)
    assert.equal(data.fields.total,'572.00')
    await capture('08   /   Handoff','The JSON download includes the original extraction, current fields, review note and timestamp. It explicitly leaves payment unauthorised.',9,'[data-action="export"]')
    await click('home');await open('02-reissue.pdf')
    assert.match(await p.locator('#state').innerText(),/Duplicate/)
    await capture('09   /   Stop a repeat','This supplier wrote HBR2048 without the dash. Normalising the supplier and number exposes the match, even though the files differ.',11,'#checks')
    await click('home');await open('03-park.pdf')
    await capture('10   /   A supplier discrepancy','Linden Park shows 780 pounds. The subtotal and tax add to 720. The clerk should request clarification from the supplier.',10,'#checks')
    await p.locator('[data-key="total"]').focus();await bottom()
    assert.ok(await p.locator('[data-action="finish"]').isDisabled())
    await capture('11   /   Keep the evidence','Leave 780 as printed. Changing a supplier’s total just to pass a check would hide the problem. The invoice stays on hold.',10,'.totals')
    await click('home');await open('04-cleaning.jpg')
    await capture('12   /   Inspect a difficult scan','A line crosses the first item. The date 04/05 could mean April or May. The app proposes day first and asks for a check.',10,'#checks')
    await click('view')
    await capture('13   /   Read the OCR text','The text view shows what the model actually read. A page score cannot guarantee that every item and digit is correct.',9)
    await click('view');await bottom()
    await capture('14   /   Repair the extraction','If the original is clear, add a missed row and explain the correction. If the text is unreadable, request a better scan.',9,'[data-action="add"]')
    await click('home');await open('05-hardware.pdf')
    await capture('15   /   Image-only PDF','This PDF has no text layer. Neural OCR reads its fields. Even a balanced scan carries a warning to check the original.',10,'#checks')
    await click('home');await open('06-transit.pdf')
    await capture('16   /   Missing information','No invoice number or due date appears here. The dollar sign does not identify a currency. Missing fields stay empty.',10,'#checks')
    await click('home');await open('07-repairs.pdf')
    await capture('17   /   Check both pages','Keystone lists a repair on the first page and fittings on the next. Both lines belong to the same invoice.',9)
    await click('next');await p.locator('[data-key="tax"]').focus();await bottom()
    await capture('18   /   Check tax components','On page two, two tax amounts of 855 rupees give 1,710. Their combined value must be verified against both printed rows.',10,'.totals')
    await click('home');await p.locator('[data-filter="Flagged"]').click()
    await capture('19   /   Work the exceptions','Filter to the invoices still needing attention. Reviewed fingerprints stay in this browser only. The council ledger remains the final check.',11)
    await p.reload()
    await capture('Ledgerlight   /   Shaik Shoeb','Try the included samples. No account or API key is needed. Export before refreshing because the working inbox is temporary.',10)
    assert.ok(seconds>=180&&seconds<=300)
    manifest.push('file frame'+count+'.png')
    fs.writeFileSync(path.join(frames,'frames.txt'),manifest.join('\n'))
    // Keep the English track from the released video. Require the same scene
    // boundaries so a timing edit cannot silently put the voice out of sync.
    assert.deepEqual([...starts,seconds],[0,10,19,29,38,47,57,66,76,85,96,106,116,126,135,144,154,164,173,183,194,204])
    const output=path.join(frames,'walkthrough.mp4')
    const ffmpeg=(...args)=>execFileSync(process.env.FFMPEG||'ffmpeg',
      ['-hide_banner','-loglevel','error',...args],{maxBuffer:8*1024*1024})
    ffmpeg('-y','-f','concat','-safe','0','-i',path.join(frames,'frames.txt'),'-i','demo.mp4',
      '-map','0:v:0','-map','1:a:0','-vf','fps=10,format=yuv420p','-c:v','libx264',
      '-preset','fast','-crf','17','-c:a','copy','-movflags','+faststart',output)
    const pcm=ffmpeg('-i',output,'-map','0:a:0','-ac','1','-ar','8000','-f','s16le','-')
    assert.ok(Math.abs(pcm.length/16000-seconds)<0.1,'Audio duration mismatch')
    starts.forEach((start,i)=>{
      const end=Math.min(pcm.length,(starts[i+1]??seconds)*16000)
      let voiced=0
      for(let pos=start*16000;pos<end;pos+=2) if(Math.abs(pcm.readInt16LE(pos))>500) voiced++
      assert.ok(voiced>8000,'Missing or quiet audio in scene '+(i+1))
    })
    console.log('Verified English audio in all',starts.length,'scenes')
    // Avoid replacing the existing fast-start container for an identical capture.
    const pictureHash=file=>ffmpeg('-i',file,'-map','0:v:0','-c:v','copy','-f','hash','-hash','sha256','-')
    if(!pictureHash(output).equals(pictureHash('demo.mp4'))) fs.copyFileSync(output,'demo.mp4')
    console.log('Duration',seconds,'seconds. Bytes',fs.statSync('demo.mp4').size)
    const offline=await browser.newPage({viewport:{width:390,height:844}})
    await offline.goto('http://127.0.0.1:'+server.address().port+'/portable')
    await offline.context().setOffline(true)
    await offline.getByRole('button',{name:'Try a sample'}).click()
    await offline.getByText('Ready to review',{exact:true}).waitFor({timeout:60000})
    assert.equal(await offline.locator('[data-key="number"]').inputValue(),'HBR-2048')
    assert.equal(await offline.locator('[data-key="total"]').inputValue(),'572.00')
    assert.match(await offline.locator('#source').innerText(),/OCR confidence [1-9]/)
    assert.ok(await offline.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth))
    console.log('Offline portable build passes mobile PDF, neural OCR, fields and width checks.')
  }finally{await browser.close()}
}
main().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close())
