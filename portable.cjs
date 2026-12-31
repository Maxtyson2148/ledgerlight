// Build the downloadable HTML with all code, models, examples and notices included.
// No NPM packages or network connection required. Use Node 22+.
const fs=require('node:fs')
const {createHash}=require('node:crypto')
const read=file=>fs.readFileSync(file,'utf8').replaceAll('\r\n','\n')
const svg=file=>'data:image/svg+xml;base64,'+fs.readFileSync(file).toString('base64')
const scripts=[],hashes=[]
let html=read('index.html').replace('<html lang="en">','<html lang="en" data-portable>')
html=html.replace(/<script defer src="([^"]+)"><\/script>/g,(_,src)=>{
  const text=read(src).replaceAll('papers.svg',svg('papers.svg'))
  if(/<\/script/i.test(text))throw Error('Unsafe inline closing tag in '+src)
  hashes.push("'sha256-"+createHash('sha256').update(text).digest('base64')+"'")
  scripts.push('<script>'+text+'</script>')
  return ''
})
const notices=['THIRD-PARTY.txt','Leptonica.txt'].map(read).join('\n').replaceAll('&','&amp;').replaceAll('<','&lt;')
html=html.replaceAll('mark.svg',svg('mark.svg'))
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+read('style.css')+'</style>')
  .replace("script-src 'self'","script-src "+hashes.join(' '))
  .replace('</body>',()=>'<template id="third-party-notices">'+notices+'</template>\n'+scripts.join('\n')+'\n</body>')
if(/<(?:link|script|img)[^>]+(?:src|href)="(?!data:)/.test(html.slice(0,html.indexOf('<template')))||scripts.length!==6)
  throw Error('Unexpected external resource or missing script')
for(const [,script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)){
  const digest=createHash('sha256').update(script).digest('base64')
  if(!html.includes("'sha256-"+digest+"'"))throw Error('Script integrity check failed')
  new (require('node:vm').Script)(script)
}
fs.writeFileSync(process.argv[2]||'Ledgerlight.html',html)
console.log('Bundled '+scripts.length+' verified scripts and all embedded assets.')
