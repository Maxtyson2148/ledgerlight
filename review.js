// All money checks use integer minor units. Never infer a missing total or tax.
globalThis.Review = (() => {
  const labels = {vendor:'Vendor', number:'Invoice number', issued:'Invoice date',
    due:'Due date', currency:'Currency', subtotal:'Subtotal', tax:'Tax', total:'Invoice total'}
  const currencies = ['USD','GBP','EUR','INR','AUD','NZD','CAD','SGD','ZAR','AED','CHF','HKD']
  const moneyPattern = /^(?:(?:\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})|\d+)(?:\.\d{1,2})?$/
  function cents(value) {
    const raw = String(value ?? '').trim()
    if (!moneyPattern.test(raw)) return null
    const [whole,part=''] = raw.replaceAll(',','').split('.')
    if (whole.length > 12) return null
    return Number(whole)*100 + Number(part.padEnd(2,'0'))
  }
  function display(n) {return (n/100).toFixed(2)}
  function money(value) {
    const n = cents(value)
    return n === null ? '' : display(n)
  }
  function dateOf(raw) {
    const s = raw.trim().replaceAll(',','').replace(/\s+/g,' ')
    let y,m,d,ambiguous=false, a
    if ((a=s.match(/^(\d{4})[.\/-](\d{1,2})[.\/-](\d{1,2})$/))) {
      ;[,y,m,d]=a
    } else if ((a=s.match(/^(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4})$/))) {
      ;[,d,m,y]=a
      if (+m>12 && +d<=12) [m,d]=[d,m]
      else ambiguous=+m<=12 && +d<=12 && +d!==+m
    } else {
      const parts=s.toLowerCase().split(' ')
      if(parts.length!==3) return null
      if(isNaN(+parts[0])) [parts[1],parts[0]]=[parts[0],parts[1]]
      ;[d,m,y]=parts
      m=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'].indexOf(m.slice(0,3))+1
    }
    const date=new Date(Date.UTC(+y,+m-1,+d))
    if (+y<1900 || date.getUTCFullYear()!==+y || date.getUTCMonth()+1!==+m || date.getUTCDate()!==+d) return null
    return {value:date.toISOString().slice(0,10),ambiguous}
  }

  const dateToken = /^(?:\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4}|\d{1,2}\s+[A-Za-z]{3,9},?\s+\d{4}|[A-Za-z]{3,9}\s+\d{1,2},?\s+\d{4})\b/
  const dateTags = {
    due:/\b(?:due\s*date|payment\s*due(?:\s*date)?|due(?:\s*by)?|pay\s*by)\s*[:#-]?\s*/i,
    issued:/\b(?:invoice\s*date|date\s*(?:of\s*issue|issued)|issued(?:\s*on)?|bill\s*date)\s*[:#-]?\s*|^date\s*[:#-]?\s*/i
  }
  const tailAmount = /(?:^|[\s:])(?:[A-Z]{3}\s*)?[$£₹€]?\s*([0-9][\d,]*(?:\.\d{1,2})?)$/
  const headers = /(?:qty|quantity|description|particulars|unit price).*(?:amount|rate|price|total|cost)/i
  const codePattern=new RegExp('\\b('+currencies.join('|')+')\\b','g')
  function extract(lines) {
    const data=Object.fromEntries(Object.keys(labels).map(k=>[k,'']))
    data.items=[]
    const evidence={}, warnings=[], holds=[], codes=new Set(), taxParts=new Map()
    let inside=false, firstName=null, guessed=false, page=-1
    function warn(key,message) {
      if (!warnings.some(w=>w.message===message)) warnings.push({key,message})
    }
    function set(key,value,line) {
      if (!value) return
      if (data[key] && data[key]!==value) warn(key,'Conflicting '+labels[key].toLowerCase()+' values. Check the original.')
      else if (!data[key]) { data[key]=value; evidence[key]=line }
    }
    for (const line of lines) {
      const s=line.text.trim().replace(/[|]+/g,' ').replace(/\s+/g,' ').slice(0,1500)
      if(!s) continue
      if (/^(?:credit (?:memo|note)|pro[ -]?forma|quotation|void(?:ed)?|cancelled|paid in full)\b/i.test(s)
          && !holds.some(h=>h.key==='document'))
        holds.push({key:'document',message:'This may be a credit, quote, void or paid document. Refer it for separate review.'})
      if(page!==line.page) { inside=false;page=line.page }
      for(const m of s.matchAll(codePattern)) {codes.add(m[1]);set('currency',m[1],line)}
      for(const [symbol,code] of [['£','GBP'],['€','EUR'],['₹','INR']])
        if(s.includes(symbol)){codes.add(code);set('currency',code,line)}
      const vendor=s.match(/^(?:supplier|vendor|from|sold by)(?: name)?\s*[:\-]\s*(.+?)(?=\s+invoice\b|$)/i)
      if(vendor) set('vendor',vendor[1],line)
      if(!firstName && /^[\p{L}\d]/u.test(s) && /\p{L}{2}/u.test(s) &&
        !/^(?:invoice\b|original\b|page\b|duplicate\b|date\b|bill\b|tax\b|customer\b|proforma\b|due\b|receipt\b|copy\b|ship\b|po\b|reference\b|credit\b|to\b|description\b|tel\b|phone\b|email\b|gstin\b)/i.test(s))
        firstName={value:s.split(/\s+(?:tax )?invoice\b/i)[0],line}
      const id=s.match(/\b(?:inv(?:oice)?\.?|bill)\s*(?:number\b|no\b\.?|num\b\.?|id\b|ref\b\.?|#|:)\s*[:#-]?\s*([a-z0-9][\w./-]{0,79})\b/i)
        || s.match(/\binvoice\s+([a-z]*[-/]?\d[\w./-]*)\b/i)
        || s.match(/^((?:INV|BILL)[-\/]\d[\w./-]*)\b/i)
      if(id && !/^(?:date|due|no|number|bill|invoice|total|na|none)$/i.test(id[1])) set('number',id[1],line)
      for(const [key,tag] of Object.entries(dateTags)){
        const match=s.match(tag)
        if (!match) continue
        const found=s.slice(match.index+match[0].length).match(dateToken)
        if (!found) continue
        const date=dateOf(found[0])
        if (date?.ambiguous) warn(key,found[0]+' was read day first. Confirm the date format.')
        if(date) set(key,date.value,line)
      }
      if(headers.test(s)){inside=true;continue}
      const last=money(s.replace(codePattern,'').trim().match(tailAmount)?.[1])
      if(/^(?:sub[\s-]*total|net (?:amount|total)|taxable (?:amount|value))\b/i.test(s)) {
        inside=false;set('subtotal',last,line);continue
      }
      const tax=s.match(/^(?:(?:total|sales)\s+)?(tax|[ics]?gst|vat)\b/i)
      if(tax && !/^tax (?:invoice|id|registration|number)/i.test(s)){
        inside=false
        const kind=tax[1].toUpperCase()
        if(last && /^(?:CGST|SGST|IGST)$/.test(kind)){
          if (taxParts.has(kind)) warn('tax','Multiple '+kind+' entries. Check combined tax.')
          taxParts.set(kind,{line,value:cents(last)})
        }else set('tax',last,line)
        continue
      }
      if(/^(?:(?:grand |invoice |gross |final )?total(?: amount| due| payable)?|amount (?:due|payable)|balance due)\b/i.test(s)){
        inside=false;set('total',last,line);continue
      }
      if (/^(?:shipping|delivery charge|discount|round off|amount paid|credit note|freight|adjustment|previous balance)\b/i.test(s))
        warn('total','Additional charges, credits or discounts may need separate handling.')
      if (/^(?:page\s+\d|sample document|terms\b|payment\b|bank\b|note\b)/i.test(s)) continue
      const clean=s.replace(/[$£€₹]/g,'').replace(codePattern,'').replace(/\s+/g,' ').trim()
      const item=clean.match(/^(.+?)\s+(\d+(?:\.\d{1,3})?)\s+(?:x\s+)?([\d,]+(?:\.\d{1,2})?)\s+([\d,]+(?:\.\d{1,2})?)$/i)
      if(item && (inside || /\p{L}/u.test(item[1])) && !/^(?:invoice|date|due|tel|bill to|tax|phone|mobile|account|contact|gstin|fax)\b/i.test(item[1])){
        evidence['item'+data.items.length]=line
        data.items.push({description:item[1],qty:item[2],price:money(item[3]),amount:money(item[4])})
      } else if (inside && /\d/.test(s)) warn('items','An item row could not be read. Compare the table to the source.')
    }
    if(!data.vendor && firstName){
      set('vendor',firstName.value,firstName.line)
      guessed=true
    }
    if(taxParts.size) {
      const parts=Array.from(taxParts.values())
      set('tax',display(parts.reduce((acc,t)=>acc+t.value,0)),parts[0].line)
      if(parts.length>1) warn('tax','Combined taxes. Check each tax line against the invoice.')
    }
    if(codes.size>1) warn('currency','Multiple currency codes appear in this document.')
    if(warnings.some(w=>w.key==='number' && w.message.startsWith('Conflicting')))
      holds.push({key:'number',message:'Multiple invoice numbers found. Request one invoice per file.'})
    return {data,evidence,warnings,holds,guessed}
  }
  function normalize(value){
    return String(value).normalize('NFKC').toUpperCase().replace(/[^\p{L}\p{N}]/gu,'')
  }
  function key(data){
    const v=normalize(data.vendor),n=normalize(data.number)
    return v && n ? v+'|'+n : ''
  }
  function duplicateOf(record,queue) {
    return queue.find(other=>other!==record && other.data &&
      (other.status==='reviewed'||other.order<record.order) &&
      ((record.hash && other.hash===record.hash) || (key(record.data) && key(other.data)===key(record.data))))
  }
  function validate(record,queue=[]) {
    const d=record.data, problems=[...(record.holds||[])], warnings=[...(record.warnings||[])]
    const fail=(key,message)=>problems.push({key,message})
    const duplicate=duplicateOf(record,queue)
    if (duplicate||record.remembered) fail('duplicate',duplicate?'Matches '+duplicate.name+' in this inbox.':'Matches a reviewed invoice saved in this browser.')
    if(normalize(d.vendor).length<2) fail('vendor','Enter the supplier’s name.')
    if(!normalize(d.number) || /^(?:na|none|unknown)$/i.test(normalize(d.number))) fail('number','Check the invoice number with the supplier.')
    if(!currencies.includes(d.currency)) fail('currency','Select the currency. A dollar symbol alone is ambiguous.')
    for(const k of ['issued','due']) if(!d[k] || dateOf(d[k])?.value!==d[k])fail(k,'Enter a valid '+labels[k].toLowerCase()+'.')
    if (d.due && d.issued && d.issued>d.due) fail('due','Due date is earlier than the invoice date.')
    for(const k of ['subtotal','tax','total']) {
      if(cents(d[k])===null) fail(k,'Check '+labels[k].toLowerCase()+'. Use up to two decimal places.')
    }
    if(cents(d.total)===0) fail('total','A zero balance cannot be cleared here.')
    if(!d.items.length)fail('items','Enter at least one item from the invoice.')
    let sum=0n, valid=true
    d.items.forEach((row,i)=>{
      const price=cents(row.price),amount=cents(row.amount),k='item'+i
      const qty=/^\d{1,9}(?:\.\d{1,3})?$/.test(row.qty)?Math.round(Number(row.qty)*1000):0
      if(!qty||price===null||amount===null||!row.description.trim()){
        fail(k,'Complete item '+(i+1)+' with a positive quantity and valid amounts.')
        valid=false
      } else {
        const expected=(BigInt(qty)*BigInt(price)+500n)/1000n
        if(expected!==BigInt(amount)) fail(k,'Item '+(i+1)+' does not match quantity × unit price.')
        sum+=BigInt(amount)
      }
    })
    if(valid && d.items.length && cents(d.subtotal)!==null && sum!==BigInt(cents(d.subtotal)))
      fail('subtotal','Line items add up to '+display(Number(sum))+'. Check the subtotal.')
    if([d.subtotal,d.tax,d.total].every(v=>cents(v)!==null)){
      const expected=cents(d.subtotal)+cents(d.tax)
      if(expected!==cents(d.total))fail('total','Subtotal + tax is '+display(expected)+'. The invoice shows '+money(d.total)+'.')
    }
    if(record.ocrOnly) warnings.push({key:'scan',message:'Read from a scan. Verify every digit against the image.'})
    if(record.lowQuality) warnings.push({key:'scan',message:'Low OCR confidence. Request a clearer copy if needed.'})
    return {problems,warnings}
  }
  return {extract,validate,key,normalize,cents,money,labels,currencies,dateOf}
})()
