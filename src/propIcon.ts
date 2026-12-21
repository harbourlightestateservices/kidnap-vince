import { kits } from '../shared/loadout'
import { propIcons } from '../shared/data'

const smoke = `<svg aria-hidden="true" viewBox="0 0 40 40" width="1.35em" height="1.35em" style="vertical-align:middle" stroke="#182e39" stroke-width="1.9" stroke-linejoin="round">
<path fill="#edf6fb" d="M22 18c-5-3-4-10 2-10 1-6 10-6 11 0 6 1 5 10-2 10z"/>
<g transform="rotate(-20 17 23)">
<circle cx="10" cy="9" r="4" fill="none" stroke="#edac40"/>
<path fill="#a0bcca" d="M13 14V7h12l4 13-3 1-4-10h-3v3z"/>
<rect x="8" y="13" width="18" height="23" rx="4" fill="#548171"/>
<path fill="#fff2cf" d="M8 19h18v9H8z"/>
<path stroke="#efb02e" d="M11 31h12"/>
<path fill="none" d="M12 24q2-4 5-1t5 0"/>
</g></svg>`
export const kitIcon = (id: number) => (id === 1 ? smoke : kits[id].icon)
export const pickupIcon = (id: number) => (id === 28 ? smoke : propIcons[id])
