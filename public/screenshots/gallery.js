const $ = (id) => document.getElementById(id)
const viewer = $('viewer'),
  picture = $('picture'),
  search = $('filter'),
  album = $('album')
const src = (id, small = false) => '/screenshots/frames/' + id + (small ? 's' : '') + '.webp'
const slug = (x) => x.toLowerCase().replace(/[^a-z0-9]+/g, '-')
const normalize = (x) =>
  x
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
const aliases = {
  'Free skate': 'skateboarding skateboard skateboarder skate park ollie flip manual',
  'Snow parks': 'mountain skiing snowboarding tricks powder ski',
  'Sunset Court': 'basketball malik sports',
  'Iron Gull Gym': 'workout exercises gym training boxing fitness',
  'Table for Six': 'board games tabletop lounge',
  'All nine holes': 'putt putt mini golf windmill wharf',
  'SWAT and rescue': 'police jail chase helicopter',
  Home: 'bedroom wife baby stealth',
  'Calls and gifts': 'wife phone chocolate flowers',
  'Optional stops': 'snack break refreshments',
  'A night with the crew': 'new',
  'Shops and supplies': 'new stores shopping items',
  'Competition highlights': 'new games events competitions',
  'After hours': 'new activities challenges',
  'Wedding album': 'new camera photo photography wedding jobs',
  'The finish line': 'new standings ranking',
  'Six seats online': 'new multiplayer online group friends',
  'Chases and comebacks': 'new police swat chase pursuit getaway raid',
}
let sections = [],
  visible = [],
  list = [],
  current,
  timer
// Keep the exact collection and search in shared links, including when
// opening an image from the filtered set and returning with Back.
function galleryURL() {
  const url = new URL(location.pathname, location.origin)
  if (album.value) url.searchParams.set('collection', album.value)
  if (search.value.trim()) url.searchParams.set('q', search.value.trim())
  return url
}
function rememberCollection() {
  const url = galleryURL()
  if (!viewer.open && url.href !== location.href) history.replaceState(null, '', url)
}
const notify = (text) => {
  const el = document.querySelector(viewer.open ? 'dialog .notice' : 'body > .notice')
  clearTimeout(timer)
  el.textContent = text
  timer = setTimeout(() => (el.textContent = ''), 2100)
}
async function share() {
  const url = viewer.open ? location.href : galleryURL().href
  try {
    if (navigator.share) await navigator.share({ title: viewer.open ? current.title : 'Bachelor Party', url })
    else {
      await navigator.clipboard.writeText(url)
      notify('Link copied')
    }
  } catch (error) {
    if (error.name !== 'AbortError') prompt('Copy this link', url)
  }
}
for (const button of document.querySelectorAll('.share')) button.onclick = share
function frame(item) {
  const b = document.createElement('button')
  b.className = 'frame'
  b.dataset.id = item.id
  b.setAttribute('aria-label', 'View ' + item.title)
  const desc = item.title.split(' / ')
  b.innerHTML =
    '<span class="preview"><img loading="lazy" decoding="async" alt="" width="' +
    item.w +
    '" height="' +
    item.h +
    '"><svg aria-hidden="true"><use href="#expand"/></svg></span><span><i>' +
    item.id +
    '</i><b></b></span>'
  const img = b.querySelector('img')
  img.src = src(item.id, true)
  const text = b.querySelector('b')
  text.textContent = desc[0]
  if (desc.length > 1) {
    const sub = document.createElement('span')
    sub.textContent = ' / ' + desc.slice(1).join(' / ')
    text.append(sub)
  }
  b.onclick = () => open(item)
  return b
}
function render(reset = false) {
  const words = normalize(search.value).trim().split(/ +/)
  const pane = document.createDocumentFragment()
  visible = []
  for (const group of sections) {
    if (album.value && album.value !== group.slug) continue
    const matches = group.items.filter((x) => words.every((w) => x.search.includes(w)))
    if (!matches.length) continue
    const section = document.createElement('section')
    const h = document.createElement('h2')
    h.textContent = group.name
    const n = document.createElement('small')
    n.textContent = matches.length
    h.append(n)
    section.append(h)
    // Keep the public shot IDs. A single strip for each aspect ratio
    // keeps portrait/landscape pairs from each occupying a whole row.
    matches.sort((a, b) => Number(a.h > a.w) - Number(b.h > b.w))
    let grid, last
    for (const item of matches) {
      const type = item.h > item.w ? 'phones' : 'wide'
      if (type !== last) {
        grid = document.createElement('div')
        grid.className = 'grid ' + type
        section.append(grid)
        last = type
      }
      const tile = frame(item)
      if (type === 'phones' && item === matches.at(-1) && item.caption) {
        const note = document.createElement('small')
        note.className = 'summary'
        note.textContent = item.caption
        tile.querySelector('b').append(note)
      }
      grid.append(tile)
      visible.push(item)
    }
    pane.append(section)
  }
  $('results').replaceChildren(pane)
  $('status').textContent =
    search.value || album.value ? visible.length + ' of ' + list.length + ' screenshots' : ''
  $('empty').hidden = !!visible.length
  if (reset && $('browse').getBoundingClientRect().top <= 1) window.scrollTo(0, $('browse').offsetTop)
}
function show(item) {
  const index = visible.indexOf(item)
  if (index < 0) return
  current = item
  viewer.classList.toggle('upright', item.h > item.w)
  $('count').innerHTML = '<em>' + (index + 1) + '</em> / ' + visible.length
  $('name').textContent = item.title
  $('group').textContent = item.group
  $('caption').textContent = item.caption || ''
  $('caption').hidden = !item.caption
  picture.alt = item.title
  picture.src = src(item.id)
  $('download').href = picture.src
  $('download').download = 'bachelor-party-' + item.id + '-' + slug(item.title) + '.webp'
  for (const b of document.querySelectorAll('.next,.prev')) b.disabled = visible.length < 2
  if (!viewer.open) viewer.showModal()
}
function open(item) {
  rememberCollection()
  if (!viewer.open) history.pushState({ frame: true }, '', '#shot-' + item.id)
  else history.replaceState(history.state, '', '#shot-' + item.id)
  show(item)
}
function locationChange() {
  const found = list.find((x) => '#shot-' + x.id === location.hash)
  if (found) {
    if (!visible.includes(found)) {
      // A shared image can outlive a renamed collection or a changed caption.
      album.value = ''
      search.value = ''
      render(true)
      const direct = galleryURL()
      direct.hash = location.hash
      history.replaceState(history.state, '', direct)
    }
    show(found)
  } else if (viewer.open) viewer.close()
}
function close() {
  if (history.state?.frame) history.back()
  else {
    history.replaceState(null, '', galleryURL())
    viewer.close()
  }
}
function advance(delta) {
  if (visible.length > 1) open(visible[(visible.indexOf(current) + delta + visible.length) % visible.length])
}
function reset() {
  album.value = ''
  search.value = ''
  render(true)
  rememberCollection()
}
$('clear').onclick = reset
$('close').onclick = close
const details = $('detailsToggle')
details.onclick = () => {
  const expanded = viewer.classList.toggle('show-details')
  details.setAttribute('aria-expanded', String(expanded))
}
viewer.addEventListener('close', () => {
  viewer.classList.remove('show-details')
  details.setAttribute('aria-expanded', 'false')
})
viewer.addEventListener('cancel', (e) => {
  e.preventDefault()
  close()
})
viewer.querySelector('.next').onclick = () => advance(1)
viewer.querySelector('.prev').onclick = () => advance(-1)
// Chrome may suppress the first synthetic click immediately after a swipe.
// Activate deliberate one-finger taps exactly once, leaving keyboard and mouse native.
for (const button of viewer.querySelectorAll('.next, .prev, #close, #detailsToggle')) {
  let contact
  button.addEventListener(
    'touchstart',
    (e) => {
      contact = e.touches.length === 1 ? e.touches[0] : null
    },
    { passive: true },
  )
  button.addEventListener(
    'touchend',
    (e) => {
      const end = e.changedTouches[0]
      if (!contact || e.touches.length || !e.cancelable || end.identifier !== contact.identifier) return
      e.preventDefault()
      if (Math.hypot(end.clientX - contact.clientX, end.clientY - contact.clientY) < 16) button.click()
      contact = null
    },
    { passive: false },
  )
}
viewer.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    advance(e.key === 'ArrowLeft' ? -1 : 1)
  }
})
let start = null
$('stage').addEventListener(
  'touchstart',
  (e) => {
    const p = e.touches[0]
    start =
      e.touches.length === 1 && (window.visualViewport?.scale || 1) <= 1.04 ? [p.clientX, p.clientY] : null
  },
  { passive: true },
)
$('stage').addEventListener('touchcancel', () => (start = null))
$('stage').addEventListener(
  'touchend',
  (e) => {
    if (!start || e.touches.length) return
    const p = e.changedTouches[0],
      dx = p.clientX - start[0],
      dy = p.clientY - start[1]
    if (Math.abs(dx) > 42 && Math.abs(dx) > 1.4 * Math.abs(dy)) {
      if (e.cancelable) e.preventDefault()
      advance(dx < 0 ? 1 : -1)
    }
    start = null
  },
  { passive: false },
)
addEventListener('popstate', locationChange)
addEventListener('hashchange', locationChange)
const responsive = () => (search.placeholder = innerWidth < 650 ? 'Search' : 'Find a game or place')
responsive()
addEventListener('resize', responsive)
const backTop = () => {
  $('up').hidden = viewer.open || scrollY < 700
}
addEventListener('scroll', backTop, { passive: true })
$('up').onclick = () => {
  window.scrollTo(0, 0)
  album.focus({ preventScroll: true })
}
album.onchange = () => {
  search.value = ''
  render(true)
  rememberCollection()
}
search.onchange = rememberCollection
search.oninput = () => render(true)
search.onkeydown = (e) => {
  if (e.key === 'Enter') search.blur()
}
try {
  const data = await fetch('/screenshots/album.json')
  if (!data.ok) throw new Error('Gallery unavailable')
  const raw = await data.json()
  sections = raw.map(({ name, items }) => {
    const id = slug(name)
    album.add(new Option(name, id))
    return {
      name,
      slug: id,
      items: items.map(([id, title, w, h, caption, keywords]) => ({
        id,
        title,
        w,
        h,
        caption,
        group: name,
        search: normalize(
          [name, title, aliases[name], caption, keywords, h > w ? 'phone mobile' : ''].join(' '),
        ),
      })),
    }
  })
  list = sections.flatMap((s) => s.items)
  const params = new URLSearchParams(location.search)
  const collection = params.get('collection')
  album.value = sections.some((g) => g.slug === collection) ? collection : ''
  search.value = (params.get('q') || '').slice(0, 120)
  $('total').textContent = list.length
  render()
  locationChange()
  backTop()
} catch (err) {
  $('status').textContent = 'The screenshots could not load. Check your connection and refresh.'
  console.error(err)
}
