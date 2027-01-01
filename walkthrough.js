const chapters = [
  [0, "The double payment", "A city council paid the same invoice twice. Let's see how Ledgerlight helps a clerk catch that second copy before it gets paid."],
  [10, "Import the invoices", "Start with a PDF or a scan. We'll use seven sample invoices, all processed right here in your browser."],
  [19, "Sort the inbox", "Look at the first three bills. The first is ready for review. The second is a repeat, and the third is on hold."],
  [29, "Compare with the original", "Open the first invoice. Compare the supplier, invoice number, and dates on the right with the original on the left."],
  [38, "Trace the invoice number", "Select the invoice number to highlight it on the page. Notice the dash just after the letters HBR."],
  [47, "Check the total", "The items add up to five hundred and twenty dollars. With fifty-two dollars in tax, the total comes to five hundred and seventy-two."],
  [57, "Catch a typing error", "What if we enter fifty-three instead? The totals no longer match, so even a one-dollar error blocks the review."],
  [66, "Record a review", "Let's compare the tax with the original, correct the entry, and mark it reviewed. This records our decision without authorizing a payment."],
  [76, "Export the evidence", "Download the review as a JSON file. It includes the original values, our corrections, and the time of review."],
  [85, "Find a duplicate", "Now open the second bill. The dash is missing, but the supplier and invoice number still match. Ledgerlight catches the repeat."],
  [96, "Spot the £60 difference", "Linden Park billed seven hundred and eighty pounds. But the subtotal and tax add up to just seven hundred and twenty."],
  [106, "Keep the printed amount", "Keep the total as printed. Leave the invoice on hold and ask the supplier to explain the sixty-pound difference."],
  [116, "Read a damaged scan", "On this scan, a line cuts through the first item. The date needs checking too. Does it mean the fourth of May, or April fifth?"],
  [126, "Inspect the extracted text", "Open the text view to see what the software picked up. Even a high confidence score can hide a missing item."],
  [135, "Restore a missed item", "If the original is clear, add the missing row and explain the change. Otherwise, ask for a better scan."],
  [144, "Check an image-only PDF", "This PDF contains only an image. The browser reads the text from that image. Even when the totals balance, check the original."],
  [154, "Handle missing details", "There's no invoice number or due date here. A dollar sign alone can't tell us which currency to use, so those fields stay blank."],
  [164, "Review both pages", "Keystone's invoice spans two pages. The first lists the repair, and the second adds the cost of fittings."],
  [173, "Add the two taxes", "Each tax line shows eight hundred and fifty-five rupees. Check both lines against the combined tax of one thousand seven hundred and ten."],
  [183, "Follow up on exceptions", "Use the filter to find bills that still need attention. Review history stays in this browser, so always check the council ledger too."],
  [194, "Try Ledgerlight", "Try the samples in Ledgerlight. You don't need an account or a key. Just export your review before you refresh the page."],
]

// Chapter navigation only uses the MP4 clock. Sound is part of the movie.
const $ = id => document.getElementById(id)
const video = $('movie')
const player = $('player')
const list = $('scenes')
const timeline = $('timeline')
let current = -1

function timestamp(seconds) {
  return Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0')
}

function highlight() {
  const time = timestamp(video.currentTime)
  $('elapsed').textContent = time
  timeline.value = Math.floor(video.currentTime)
  timeline.setAttribute('aria-valuetext', time + ' of 3:24')
  let next = chapters.length-1
  while (next > 0 && chapters[next][0] > video.currentTime) next--
  if (current === next) return
  list.children[current]?.removeAttribute('aria-current')
  current = next
  const row = list.children[current]
  row.setAttribute('aria-current','true')
  $('step').textContent = (current+1) + ' of ' + chapters.length
  const box = list.getBoundingClientRect(), rect = row.getBoundingClientRect()
  if (rect.top < box.top || rect.bottom > box.bottom) list.scrollTop += rect.top - box.top - 10
}

function controls() {
  $('symbol').textContent = video.paused ? '▶' : 'Ⅱ'
  $('label').textContent = !video.paused ? 'Pause' : video.ended ? 'Replay' :
    video.currentTime > 0 ? 'Resume' : 'Play'
  const silent = video.muted || video.volume === 0
  $('volume').value = silent ? 0 : Math.round(video.volume*100)
  $('mute').setAttribute('aria-label',silent ? 'Unmute' : 'Mute')
  $('mute').title = silent ? 'Unmute' : 'Mute'
  $('waves').style.display = silent ? 'none' : ''
  $('cross').style.display = silent ? '' : 'none'
}

function playbackError() {
  $('status').hidden = false
  controls()
}

async function play() {
  $('status').hidden = true
  try { await video.play() }
  catch (error) { if (error.name !== 'AbortError') playbackError() }
}

chapters.forEach(([time,title,text]) => {
  const button = document.createElement('button')
  const at = document.createElement('time')
  const description = document.createElement('small')
  at.textContent = timestamp(time)
  description.textContent = text
  button.append(at,title,description)
  button.onclick = () => {
    video.currentTime = time
    highlight()
    play()
  }
  list.append(button)
})

timeline.oninput = () => { video.currentTime = Number(timeline.value) }
$('play').onclick = () => video.paused ? play() : video.pause()
video.onclick = $('play').onclick
$('mute').onclick = () => {
  if (!video.volume) { video.volume = 1; video.muted = false }
  else video.muted = !video.muted
}
$('volume').oninput = () => {
  video.volume = Number($('volume').value)/100
  video.muted = !video.volume
  controls()
}

function theatre(on) {
  player.classList.toggle('theatre',on)
  document.body.classList.toggle('expanded',on)
  $('expand').setAttribute('aria-pressed',String(on))
}
$('expand').onclick = async () => {
  if (player.classList.contains('theatre')) return theatre(false)
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.fullscreenEnabled) await player.requestFullscreen()
    else if (video.webkitEnterFullscreen) video.webkitEnterFullscreen()
    else theatre(true)
  } catch { theatre(true) }
}
document.addEventListener('keydown', e => { if (e.key === 'Escape') theatre(false) })
for (const name of ['play','pause','ended','volumechange','seeked']) video.addEventListener(name,controls)
for (const name of ['timeupdate','seeking','loadedmetadata']) video.addEventListener(name,highlight)
video.addEventListener('error', playbackError)
window.addEventListener('pagehide', () => video.pause())
highlight()
controls()
if (video.error) playbackError()
// Keep native playback as a fallback until all chapter controls have loaded.
video.controls = false
$('transport').hidden = false
