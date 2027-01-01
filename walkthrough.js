const chapters = [
  [0, "The double payment", "Imagine finding the same bill in two different files. Would you pay it twice? Here's how Ledgerlight spots the match."],
  [10, "Import the invoices", "Drop in your documents, or start with the seven examples here. The browser reads each page locally."],
  [19, "Sort the inbox", "Look at the first three results. One is ready for review, one is a repeat, and the third needs a closer look."],
  [29, "Compare with the original", "Open the first bill. Compare the supplier and both dates with the details printed on the left."],
  [38, "Trace the invoice number", "Click the invoice number. The matching line lights up on the document. Remember that little dash after HBR."],
  [47, "Check the total", "The items total five hundred and twenty dollars. With tax, that comes to five hundred and seventy-two."],
  [57, "Catch a typing error", "Let's change the tax by just one dollar. See the warning? We can't complete the review until the figures agree."],
  [66, "Record a review", "We'll check the source again, fix the entry, and mark it reviewed. That records a decision without sending any money."],
  [76, "Export the evidence", "Download the review as a JSON file. It keeps the first reading alongside your edits, notes, and review time."],
  [85, "Find a duplicate", "Here's the same bill again, with the dash missing. Ledgerlight compares the supplier and the number, ignoring punctuation, and catches the repeat."],
  [96, "Spot the £60 difference", "Linden Park billed seven hundred and eighty pounds. The figures add up to just seven hundred and twenty."],
  [106, "Keep the printed amount", "Keep the total exactly as printed. The supplier needs to explain that sixty-pound gap before we take the invoice off hold."],
  [116, "Read a damaged scan", "Now look at this damaged scan. A line cuts across an item, and the date could fall in April or May."],
  [126, "Inspect the extracted text", "Switch to the text view. You can see what the software actually read and spot anything it missed."],
  [135, "Restore a missed item", "If the scan is legible, restore the missing item and record why. If it's unclear, ask for another copy."],
  [144, "Check an image-only PDF", "This document looks like an ordinary PDF, but it's a picture. Even when the numbers balance, check the source."],
  [154, "Handle missing details", "Here we have no invoice number or due date. And several currencies use the dollar sign, so we'll leave those fields blank."],
  [164, "Review both pages", "For Keystone, we need both pages. The first covers the repair. The second adds the cost of fittings."],
  [173, "Add the two taxes", "Each tax charge is eight hundred and fifty-five rupees. Together, that’s one thousand seven hundred and ten."],
  [183, "Follow up on exceptions", "Filter the inbox to see what still needs attention. This browser only knows its own review history, so check the council ledger too."],
  [194, "Try Ledgerlight", "Try the samples yourself. There's no sign-up, and no key to enter. Remember to export your review before you refresh."],
]

// The movie and its captions are immutable. Only the public chapter text is read.
const $ = id => document.getElementById(id)
const video = $('movie')
const chooser = $('voices')
const speech = window.speechSynthesis
const supported = Boolean(speech && window.SpeechSynthesisUtterance)
const help = 'Choose a device voice or turn narration off. Captions stay visible.'
let voices = [], current = -1, active = null, spoken = -1, resumeWord = 0
let failed = false

function announce(message) { $('status').textContent = message }
function refreshVoices() {
  const selected = chooser.value
  voices = speech.getVoices().filter(v => /^en([_-]|$)/i.test(v.lang))
  chooser.length = 2
  for (const voice of voices) {
    const label = voice.name + ' · ' + voice.lang + (voice.localService ? '' : ' · online')
    chooser.add(new Option(label, voice.voiceURI))
  }
  if ([...chooser.options].some(o => o.value === selected)) chooser.value = selected
  if (voices.length && failed && chooser.value === 'off') {
    announce('English voices are now available. Choose one to hear the walkthrough.')
  }
}

function controls() {
  $('symbol').textContent = video.paused ? '▶' : 'Ⅱ'
  $('label').textContent = !video.paused ? 'Pause' : video.ended ? 'Play again' :
    video.currentTime > 0 ? 'Resume' : chooser.value === 'off' ? 'Play video' : 'Play with narration'
}

function stopReading() {
  if (active) {
    clearTimeout(active.watch)
    active = null
    speech.cancel()
    announce(help)
  }
}

function unavailable() {
  stopReading()
  failed = true
  chooser.value = 'off'
  announce('English speech is unavailable in this browser. Play the captioned video, or try a device with an English voice installed.')
  controls()
}

function read() {
  if (active || chooser.value === 'off' || current < 0 || current === spoken || video.paused || video.seeking || video.ended) return
  const [start,,text] = chapters[current]
  const ending = chapters[current+1]?.[0] ?? 204
  const words = text.split(' ')
  const estimate = Math.floor((video.currentTime-start) / (ending-start) * words.length)
  const first = resumeWord || (video.currentTime-start < 1 ? 0 : Math.max(0,estimate-1))
  if (first >= words.length || ending-video.currentTime < .65) return
  const line = words.slice(first).join(' ').replace('JSON', 'Jason').replace('PDF','P D F').replace('HBR','H B R')
  const message = new SpeechSynthesisUtterance(line)
  const voice = voices.find(v=>v.voiceURI===chooser.value) || voices.find(v=>v.default&&v.localService) ||
    voices.find(v=>v.localService) || voices[0]
  if (voice) message.voice = voice
  message.lang = voice?.lang || 'en-US'
  message.rate = Math.min(2.5, Math.max(.55, video.playbackRate * 1.05))
  message.onstart = () => {
    if (active !== message) return
    clearTimeout(message.watch)
    announce('Reading aloud · ' + (voice?.name || 'English') + ' · ' + chapters[current][1])
  }
  message.onboundary = event => {
    if (active !== message || event.name !== 'word') return
    resumeWord = first + (line.slice(0,event.charIndex).match(/\s+/g)||[]).length
  }
  message.onend = () => {
    if (active !== message) return
    clearTimeout(message.watch)
    active = null
    announce(help)
    spoken = current
    resumeWord = 0
  }
  message.onerror = () => { if (active === message) unavailable() }
  active = message
  message.watch = setTimeout(() => {
    if (active === message && !speech.speaking) unavailable()
  }, 4500)
  try { speech.speak(message) } catch { unavailable() }
}

function timestamp(seconds) {
  return Math.floor(seconds/60) + ':' + String(Math.floor(seconds%60)).padStart(2,'0')
}

function highlight() {
  const time = timestamp(video.currentTime)
  $('elapsed').textContent = time
  $('timeline').value = Math.floor(video.currentTime)
  $('timeline').setAttribute('aria-valuetext', time + ' of 3:24')
  let next = chapters.length-1
  while (next >= 0 && chapters[next][0] > video.currentTime) next--
  if (current === next || next < 0) return
  stopReading()
  resumeWord = 0
  spoken = -1
  const list = $('scenes')
  list.children[current]?.removeAttribute('aria-current')
  current = next
  const row = list.children[current]
  row.setAttribute('aria-current','true')
  $('step').textContent = (current+1) + ' of ' + chapters.length
  const box = list.getBoundingClientRect(), rect = row.getBoundingClientRect()
  if (rect.top < box.top || rect.bottom > box.bottom) {
    list.scrollTop += rect.top-box.top - 12
  }
  read()
}

async function play() {
  try {
    const pending = video.play()
    // Some mobile browsers only permit the first speech request within a tap.
    if (video.readyState >= 2 && !video.ended) read()
    await pending
  }
  catch (error) { if (error.name !== 'AbortError') announce('Playback did not start. Try the original video link below.') }
}

chapters.forEach(([time,title,text],index) => {
  const button = document.createElement('button')
  const at = document.createElement('time')
  const description = document.createElement('small')
  at.textContent = timestamp(time)
  description.textContent = text
  button.append(at,title,description)
  button.onclick = () => {
    stopReading()
    resumeWord = 0
    spoken = -1
    video.currentTime = time
    highlight()
    play()
  }
  $('scenes').append(button)
})

if (supported) {
  refreshVoices()
  speech.addEventListener?.('voiceschanged', refreshVoices)
  chooser.disabled = false
} else unavailable()

chooser.onchange = () => {
  stopReading()
  failed = false
  spoken = -1
  announce(chooser.value === 'off' ? 'Narration is off. Captions stay visible.' : help)
  controls()
  read()
}
$('play').onclick = () => video.paused ? play() : video.pause()
video.addEventListener('play', () => { controls(); highlight(); read() })
video.addEventListener('playing', read)
video.addEventListener('timeupdate', highlight)
video.addEventListener('pause', () => { stopReading(); controls() })
video.addEventListener('waiting', stopReading)
video.addEventListener('seeking', () => { stopReading(); resumeWord = 0; spoken = -1 })
video.addEventListener('seeked', () => { highlight(); read() })
video.addEventListener('ratechange', () => { stopReading(); read() })
video.addEventListener('ended', () => { stopReading(); controls() })
video.addEventListener('error', () => {
  stopReading()
  announce('The video could not load. Open the original video below.')
})
window.addEventListener('pagehide', () => { video.pause(); stopReading() })
// Keep the transport below the image so a paused frame's captions stay legible.
$('timeline').oninput = () => { video.currentTime = Number($('timeline').value) }
$('expand').hidden = !document.fullscreenEnabled && !video.webkitEnterFullscreen
$('expand').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.fullscreenEnabled) await $('player').requestFullscreen()
    else video.webkitEnterFullscreen()
  } catch { announce('Full screen is unavailable. You can continue watching here.') }
}
video.controls = false
video.onclick = $('play').onclick
$('transport').hidden = false
$('play').disabled = false
highlight()
controls()
