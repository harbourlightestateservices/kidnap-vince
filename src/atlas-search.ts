import type {Place} from '../shared/city'
import {products, stockAt} from '../shared/commerce'

const aliases:Record<string,string>={
  'Helicopter escape':'airport chopper fly helipad',
  'Jailbreak':'jail rescue lockup prison breakout caught swat',
  'Pharmacy':'drug store medicine recovery',
  'Liquor store':'beer alcohol booze',
  'Public restrooms':'toilet bathroom washroom sober',
  'Florist':'wife flowers gift bouquet',
  'Chocolate':'wife gift chocolates',
  'Hospital':'injury recovery sick sober',
  'Bank':'atm money cash',
  'Gadgets':'supplies gear power ups',
  'Skate park':'skateboarding',
  'Side job':'earn cash money work',
}
const normalized=(s:string)=>s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()

// A named product wins over a coincidental street or district name.
// "water" finds the nearest drinks. "Water Street" remains a district search.
const productNames = new Set(['water','gum',...products.flatMap(tray=>tray.map(p=>normalized(p.name)))])
export function stockMatch(p:Place,query:string) {
  if(p.kind!=='shop')return
  const terms=normalized(query)
  if(!terms)return
  return stockAt(p.id).find(item=>{
    const name=normalized(item.name+' '+item.key)
    return terms.split(' ').every(word=>name.includes(word))
  })
}

export function matchesPlace(p: Place,query:string){
  const terms=normalized(query)
  if(!terms)return !query.trim()
  if(productNames.has(terms))return !!stockMatch(p,terms)
  const stock=p.kind==='shop'?stockAt(p.id).map(i=>i.name+' '+i.key).join(' '):''
  const text=normalized([p.game,p.name,p.area,p.kind,p.note,aliases[p.game],stock].join(' '))
  return terms.split(' ').every(term=>text.includes(term))
}
