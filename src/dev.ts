import { names } from '../shared/data'
import type { Stage } from './stage'
export function debug(stage: Stage) {
  const query = new URLSearchParams(location.search)
  const w = query.has('wardrobe'),
    panel = document.createElement('div')
  if (!w && !query.has('lab')) return
  panel.className = 'devmenu'
  document.body.append(panel)
  if (w) {
    document.getElementById('ui')!.style.display = 'none'
    document.getElementById('veil')!.style.display = 'none'
    panel.innerHTML =
      '<select aria-label="Model">' +
      names.map((n) => '<option>' + n + '</option>').join('') +
      '</select><button>Normal / overloaded</button><a href="/?lab">Scenarios</a>'
    const select = panel.querySelector('select')!
    function refresh() {
      stage.panel = 'wardrobe'
      stage.focus = select.value
      stage.painted = ''
    }
    select.onchange = refresh
    panel.querySelector('button')!.onclick = () => {
      stage.dt = 1 - stage.dt
      refresh()
    }
    const timer = setInterval(() => {
      refresh()
      if (stage.ready) clearInterval(timer)
    }, 150)
    refresh()
  } else {
    const list = [
      'Polls',
      'Surprise',
      'Axe throwing',
      'Laser tag',
      'Fishing',
      'Go-karts',
      'Bull',
      'Squad recovery',
      'Bedtime',
      'Wedding',
      'Caught crew',
      'Groom out',
    ]
    panel.innerHTML =
      '<select aria-label="Scenario">' +
      list.map((n, i) => '<option value="' + i + '">' + n + '</option>').join('') +
      '</select><input aria-label="Seed" type="number" min="0" value="175" style="width:90px"><button>Set for next room</button><a href="/?wardrobe">Wardrobe</a>'
    panel.querySelector('button')!.onclick = () => {
      const q = new URLSearchParams({
        seed: panel.querySelector('input')!.value,
        scenario: panel.querySelector('select')!.value,
      })
      history.replaceState({}, '', '/?' + q.toString())
      panel.remove()
    }
  }
}
