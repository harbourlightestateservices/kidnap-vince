import { active, names, props } from '../shared/data.ts'
import {
  assignments,
  jobFor,
  canSendCash,
  pizzaRound,
  slicePrice,
  pizzaGuests,
  dinerPrice,
  boxPrice,
  citizen,
  counter,
  disguise,
  jobs,
  limitUse,
  canChat,
  faceGuest,
  neighbour,
  streetPerson,
  talkRange,
  notes,
  procured,
  ribbon,
  risk,
  stockAt,
  usableBag,
  within,
  type Offer,
} from '../shared/commerce.ts'
import { chooseNext, jobStops, place, shops, venueDistance } from '../shared/city.ts'
import { dist, type Point } from '../shared/sim.ts'
import { vehicleOf } from '../shared/fleet.ts'
import { searchSpot, landmarks } from '../shared/hiding.ts'
import { impaired } from '../shared/buzz.ts'
import { advanceClock } from '../shared/weather.ts'
import { detour, startFair } from '../shared/fair.ts'
import { paradeStep, settleParade } from './fair.ts'
import { choiceFor, pendingExtra, requestFor, weddingExtras } from '../shared/weddingExtras.ts'
import { artist, metLocal, triedPocket } from '../shared/streetActs.ts'
import { markLocal, streetPlay, checkStreetPlays } from './streetActs.ts'
import { sceneAnswer,sceneFor } from '../shared/stories.ts'
import { conversation, localOffer, storyFor, profession, memory, wary, type Memory } from '../shared/locals.ts'
import { conceal } from '../shared/loadout.ts'
import { photoFrame, photoStops, photoFee, albumRelief } from '../shared/album.ts'
import { pinPersonal, select, finishDetour } from './city.ts'
import {clearTrades, exchange} from './exchange.ts'
import { credit } from './rewards.ts'
import type { Street } from './street.ts'

export class Commerce {
  private next = names.map(() => -1)
  private nextOffer = names.map(() => -1)
  private chat = new Map<number,{id:number; until:number}>()
  private spoken = names.map(() => 0)
  constructor(readonly t: Street) {}
  setup() {
    const { w, game } = this.t,
      c = w.city
    if (!c) return
    const choices = [
      shops,
      shops.filter((_, i) => i % 6 === 3),
      shops.filter((_, i) => i % 6 === 4),
      shops,
      [16, 20, 21],
      shops.filter((_, i) => i % 6 === 2),
    ]
    c.offers = jobStops.map((from, kind) => {
      const base = place(from)
      const near = choices[kind].filter(
        (n) => venueDistance(base, place(n)) > 94 && venueDistance(base, place(n)) < 900,
      )
      const list = near.length ? near : choices[kind]
      return { from, to: list[game.pick(list.length)], kind, code: game.pick(27) }
    })
    c.met = []
  }
  private receive(i: number, key: string) {
    const { w } = this.t
    const shop = counter(w, i)
    if (!shop || shop.kind !== 'shop') return
    const item = stockAt(shop.id).find((it) => it.key === key)
    if (!item) return
    this.t.party.feed(i, this.purchase(i, item))
  }
  purchase(i: number, item: import('../shared/commerce.ts').Product, thanks?: { name: string; grant: number }) {
    const { s, w } = this.t,
      a = s.players[i],
      p = w.people[i]
    const warning = procured(s, i, item)
    if (warning) return warning
    if (item.price > (a.cash ?? 0)) return 'Short $' + (item.price - (a.cash ?? 0)) + ' · Try a side job'
    if (item.prop !== undefined) (a.bag ??= []).push(item.prop)
    else if (item.key === 'flowers' || item.key === 'chocolate') p.gift = item.key
    else if (item.key === 'shield') a.safetyPass = true
    else if (item.key === 'hush') a.silent = true
    else if (item.key === 'slippers') a.slippers = true
    else return 'Sold out'
    credit(a, -item.price)
    if (thanks) {
      const grants = ((w.city!.grants ??= {})[i] ??= [])
      grants.push(thanks.grant)
      return item.name + ' · $' + item.price + ' with ' + thanks.name + '’s discount'
    }
    return item.name + ' · −$' + item.price + ' · $' + a.cash + ' left'
  }
  private use(i: number, index: number, id: number) {
    const { s, w, now, party } = this.t,
      a = s.players[i],
      p = w.people[i]
    if (!usableBag(w, i) || !a.bag || a.bag[index] !== id || (id !== 35 && now < (p.itemAt ?? 0)) || limitUse(w, i, id))
      return
    if (id === 31 && p.buzz?.heroUntil) return
    const saved = p.held
    const pocket = w.loot.find((l) => l.who === i && l.id === saved)
    if (pocket) pocket.who = -4
    const item = { x: p.x, z: p.z, id, who: i }
    w.loot.push(item)
    p.held = id
    party.consume(i)
    if (item.who === -3) a.bag.splice(index, 1)
    w.loot.splice(w.loot.indexOf(item), 1)
    if (pocket) pocket.who = i
    p.held = saved
  }
  private meet(i: number, key: string, id: number) {
    const { w, s, now, game, party, witnesses } = this.t,
      p = w.people[i],
      city = w.city!
    // Hold the identity of the person addressed. A passer-by can walk
    // between the pair while the player reads the question.
    const focus=this.chat.get(i)
    const speaker = focus && focus.until > now && focus.id === id ? streetPerson(w, id) : undefined
    const target = speaker && dist(p, speaker) < 4.75 ? speaker : neighbour(w, p, talkRange)
    if (!target || target.id !== id || city.guests?.[i] || city.acts?.[i] && city.acts[i].id !== id) return
    const past = memory(w, i, id)
    const remember = (last: Memory['last'], owed?: number) => {
      const records = ((city.memories ??= {})[i] ??= {})
      records[profession(w, id)] = { last, owed }
    }
    if (key === 'return' && wary(past)) {
      const amount = past?.owed ?? 0
      if ((s.players[i].cash ?? 0) < amount) return party.feed(i, 'Need $' + amount + ' to pay it back')
      if (amount) {
        credit(s.players[i], -amount)
        game.log(names[i] + ' returned the cash', -4)
      }
      remember('amends')
      faceGuest(w, target, p, now + 2300)
      return party.feed(i, citizen(w, target).name + (amount ? ' · Returned $' + amount + ' · −4 Group Sus' : ' · Apology accepted'))
    }
    if (key === 'story' && !artist(id)) {
      if (wary(past) || jobFor(city,i) || city.contacts?.[i]?.[profession(w,id)] || city.acts?.[i]) return
      const existing=assignments(city).find(a=>a.source===id)
      if(existing){
        ;(existing.members??=[existing.owner]).push(i)
        pinPersonal(this.t,i,existing.to)
        party.feed(i,'Helping '+names[existing.owner]+' · '+sceneFor(existing.code).title)
        return
      }
      if (metLocal(city,i,id)) return
      const q=storyFor(w,target)
      if(!q)return
      this.accept(i,q.offer)
      faceGuest(w, target, p, now + 2400)
      markLocal(this.t,i,id)
      party.feed(i,citizen(w,target).name+' · '+q.story.clues[sceneAnswer(q.code)])
      return
    }
    if (key !== 'tip' && metLocal(city, i, id)) return
    if (artist(id) && key !== 'tip') {
      if (key === 'dance' || key === 'pick') return
      return streetPlay(this.t, i, id, key)
    }
    const person = citizen(w, target)
    if (key === 'tip') {
      const stop = place(chooseNext(w))
      party.feed(i, person.name + ' · Head to ' + stop.area + ' for ' + stop.game)
      return
    }
    if (['help', 'left', 'right'].includes(key)) {
      const offer = localOffer(s, i, target),
        me = s.players[i]
      if ((key !== 'help') !== (offer.id === 7)) return
      if (offer.why) return party.feed(i, offer.why)
      let reply = ''
      switch (offer.id) {
        case 0:
          game.log('June vouched for ' + names[i], -5)
          reply = 'You were with me. −5 Group Sus'
          break
        case 1:
          ;(me.bag ??= []).push(25)
          reply = 'One pizza to go! −$5'
          break
        case 2:
          p.gift = 'flowers'
          reply = 'Flowers packed. −$12'
          break
        case 3:
          w.scanUntil = Math.max(now + 35000, w.scanUntil ?? 0)
          reply = 'Keep an ear out. Crew scan for 35s'
          break
        case 4: {
          const item = [32, 14, 20, 25, 19, 34, 28, 33][game.pick(8)]
          ;(me.bag ??= []).push(item)
          reply = 'Packed ' + props[item] + '. −$6'
          break
        }
        case 5:
          credit(me, 11)
          p.visibility = (p.visibility || 0) + 1
          p.dance = now + 2200
          reply = 'Got the shot! +$11, +1 visibility'
          break
        case 6:
          if (!conceal(s, i, 1)) return party.feed(i, 'Already at minimum visibility')
          reply = 'Sharp! −1 visibility, −$7'
          break
        case 7: {
          const hand = game.pick(2) ? 'left' : 'right'
          if (key === hand) credit(me, 8)
          reply = key === hand ? 'You found it! +$5 net' : 'Other hand! −$3'
          break
        }
        default:
          return
      }
      if (offer.price) credit(me, -offer.price)
      remember('help')
      party.feed(i, person.name + ' · ' + reply)
      faceGuest(w, target, p, now + 2390)
    } else if (key === 'dance') {
      faceGuest(w, target, p, now + 2600)
      p.dance = now + 2500
      const money = game.pick(6) + 2
      credit(s.players[i], money)
      if (!wary(past)) remember('dance')
      party.feed(i, person.name + ' tipped $' + money + ' for the dance!')
      game.log(names[i] + ' dances in the street', 2)
      witnesses.observe(p)
    } else if (key === 'pick') {
      if (triedPocket(city, id)) return party.feed(i, 'Someone tried this pocket already · Other choices are still open')
      p.gesture = { kind: 'pick', at: now, x: target.x, z: target.z }
      const caught = game.random() < risk(s, i, target)
      if (caught) {
        remember('caught', past?.owed)
        delete p.swipeAt
        game.log(person.name + ' caught ' + names[i] + ' pickpocketing', 15)
        witnesses.incident(p, true)
        this.t.startSquad()
        party.feed(i, person.name + ' called SWAT! +15 Group Sus')
      } else {
        p.swipeAt = now
        const money = person.low + game.pick(person.extra)
        remember('lift', (past?.owed ?? 0) + money)
        credit(s.players[i], money)
        game.log(names[i] + ' lifted $' + money, 4)
        party.feed(i, 'Found $' + money + ' · +4 Group Sus')
      }
    } else return
    markLocal(this.t, i, id, key === 'pick')
  }
  private accept(i: number, offer: Offer, extra = false) {
    const { w } = this.t,
      c = w.city!,
      avoid = detour(c),
      request = extra ? requestFor(offer, avoid) : undefined,
      d = request ? venueDistance(place(offer.from), place(request.stop), avoid) +
        venueDistance(place(request.stop), place(offer.to), avoid) : venueDistance(place(offer.from), place(offer.to), avoid)
    const from = w.people[i], to = place(offer.to)
    const trip = offer.source===undefined ? d : Math.abs(from.x-to.x)+Math.abs(from.z-to.z)
    const ms = Math.round((trip / (offer.kind === 3 ? 8 : 5.1) + (offer.kind === 3 ? 28 : 74)) * 1000)
    const j: import('../shared/commerce.ts').Errand = {
      ...offer,
      owner: i,
      progress: 0,
      damage: 0,
      ms,
      total: ms,
      members: [i],
      lastBump: this.t.now,
    }
    if (!c.job) c.job = j
    else (c.otherJobs ??= []).push(j)
    if (offer.kind === 0) {
      const q = place(offer.to)
      const spot = landmarks()
        .filter((l) => l.kind === 'Dumpster')
        .sort((a, b) => dist(q, a) - dist(q, b))[0]
      j.target = { x: spot.x, z: spot.z }
    }
    if (request) {
      j.request = request
      j.to = request.stop
    }
    c.offers = c.offers!.filter((q) => q !== offer)
    pinPersonal(this.t, i, j.to)
    this.t.party.feed(i, request ? weddingExtras[request.kind].title + ' · ' + place(j.to).name :
      place(offer.from).name + ' • ' + jobs[offer.kind].goal)
  }
  private extra(i: number, choice: number) {
    const { w, party } = this.t, c = w.city!, p = w.people[i], job = jobFor(c, i)
    const request = job && pendingExtra(job)
    if (!job || !request || !within(p.seat >= 0 ? vehicleOf(w, p.seat) : p, place(request.stop), p.seat >= 0)) return
    request.filled = choice === choiceFor(job.code, request)
    job.to = request.destination
    const text = request.filled ? weddingExtras[request.kind].thanks + ' +$10 on delivery.' : 'Wrong item · Base pay still available.'
    for (const n of job.members ?? [i]) {
      pinPersonal(this.t, n, job.to)
      party.feed(n, text + ' Next · ' + place(job.to).name)
    }
  }
  private end(win: boolean, i: number, text: string) {
    const { game, w, s } = this.t,
      city = w.city!,
      j = jobFor(city, i)
    if (!j) return
    if (city.job === j) city.job = city.otherJobs?.shift()
    else city.otherJobs = city.otherJobs?.filter((other) => other !== j)
    for (const n of j.members ?? [j.owner]) {
      if (win && active(s.players[n])) game.creditMoment(n, j.kind === 6 || j.kind === 7 ? 'help' : 'delivery')
      if (city.personalPins?.[n] === j.to) delete city.personalPins[n]
    }
    let receipt = text
    if (j.kind === 7) receipt = settleParade(this.t, i, j, win)
    else if (j.kind===6) {
      const role=Math.floor(j.code/3)
      const story=sceneFor(j.code)
      const record=city.contacts??={}
      const title=story.title
      for(const n of j.members??[j.owner]){
        if(!active(s.players[n]))continue
        const player=record[n]??={}
        player[role]=win?1:-1
        const pay=win?(n===i?jobs[j.kind].pay:7):0
        if(pay)credit(s.players[n],pay)
        this.t.party.feed(n,win?'Order delivered · +$'+pay+' · −6 Group Sus · $3 off at the counter':'Wrong order · +3 Group Sus')
      }
      game.log(title+(win?' delivered':' missed'),win?-6:3)
      receipt=title+(win?' · Delivered!':' · Wrong order')
    } else if (win) {
      const money = jobs[j.kind].pay - (j.kind === 2 ? 7 * j.damage : 0) + (j.request?.filled ? 10 : 0)
      for (const [n, a] of s.players.entries())
        if (active(a)) credit(a, n === i ? money : j.members?.includes(n) ? 12 : 6)
      receipt +=
        ' · ' +
        names[i] +
        ' +$' +
        money +
        ' · Crew +$6' +
        ((j.members?.length ?? 1) > 1 ? ' · Helpers +$12 total' : '')
      game.log(place(j.from).name + ' complete', -7)
    } else game.log(place(j.from).name + ' missed', 3)
    this.t.say(receipt)
    if (city.pin === j.to) select(w, chooseNext(w))
  }
  search(i: number, spot: Point) {
    const c = this.t.w.city,
      j = c && jobFor(c, i)
    if (!j || j.kind !== 0 || pendingExtra(j) || !j.target || dist(j.target, spot) > 0.1) return false
    this.end(true, i, 'Ring box recovered')
    return true
  }
  private finish(i: number, choice: number) {
    const { w, s, party } = this.t,
      p = w.people[i],
      a = s.players[i],
      job = w.city && jobFor(w.city, i)
    if (!job || pendingExtra(job) || job.kind === 0 || job.kind === 7 || !within(p.seat >= 0 ? vehicleOf(w, p.seat) : p, place(job.to), p.seat >= 0))
      return
    if(job.kind===6){
      if(!Number.isInteger(choice)||choice<0||choice>2)return
      return this.end(choice===sceneAnswer(job.code),i,'')
    }
    if (job.kind === 5) {
      if (disguise(p.held)) {
        const item = w.loot.find((q) => q.who === i)
        if (item) item.who = -3
        p.held = -1
      } else {
        const k = a.bag?.findIndex(disguise) ?? -1
        if (k < 0) return party.feed(i, 'Find a disguise at the market first')
        a.bag!.splice(k, 1)
      }
    }
    if (job.kind === 1 && choice !== job.code % 3) return this.end(false, i, 'Wrong ribbon · +3 Sus')
    if (job.kind === 4) {
      if (choice !== notes(job.code)[job.progress]) return this.end(false, i, 'Wrong song · +3 Sus')
      if (++job.progress < 3) return
    }
    this.end(true, i, 'Wedding saved!')
  }
  input(i: number, v: string) {
    const { w, now } = this.t,
      c = w.city,
      p = w.people[i]
    if (!c || p.ring || v.length > 44) return
    if (v.startsWith('trade:')) {
      if (impaired(p, now) && !v.startsWith('trade:no:')) return
      return exchange(this.t, i, v, this.nextOffer)
    }
    if (now < this.next[i] && !v.startsWith('local:') && !/^bag:[0-3]:35$/.test(v)) return
    const recovery = /^bag:[0-3]:(32|35)$/.test(v) && !p.buzz?.blackout
    if (impaired(p, now) && !recovery) return
    const args = v.split(':')
    if (args[0] !== 'local') this.next[i] = now + 110
    if (args[0] === 'bag' && /^bag:[0-3]:\d{1,2}$/.test(v)) return this.use(i, +args[1], +args[2])
    const a = this.t.s.players[i]
    if (/^stow:\d{1,2}$/.test(v) && usableBag(w, i)) {
      if (p.held < 0 || p.held !== Number(args[1])) return
      const item = w.loot.find((l) => l.who === i && l.id === p.held)
      if (!item) return
      if ((a.bag?.length ?? 0) >= 4) return this.t.party.feed(i, 'Bag full · four items max')
      ;(a.bag ??= []).push(item.id)
      p.held = -1
      item.who = -3
      this.t.party.feed(i, props[item.id] + ' saved in your pack')
      return
    }
    if (args[0] === 'local' && args[1] === 'bye') {
      const chat = this.chat.get(i)
      if (!chat || chat.id !== Number(args[2])) return
      this.chat.delete(i)
      const other = [...this.chat.values()].some(x => x.id === chat.id && x.until > now)
      const a = streetPerson(w, chat.id)
      if (a && !other && a.pause === chat.until) faceGuest(w, a, p, now + 450)
      return
    }
    if (args[0] === 'local' && args[1] === 'chat') {
      if (!canChat(w, p)) return
      // A phone may render a slightly older frame. Bind the addressed
      // pedestrian explicitly, and still check distance on the server.
      const target = args[2] ? streetPerson(w, Number(args[2])) : neighbour(w, p)
      if (!target || dist(target, p) >= talkRange + 0.8) return
      faceGuest(w, target, p, now + 26000)
      this.chat.set(i, { id: target.id, until: now + 26000 })
      return
    }
    if (args[0] === 'social') {
      if (!canChat(w, p)) return
      const id = Number(args[2])
      if (artist(id) && args[1]?.startsWith('play')) this.next[i] = now + 60
      return this.meet(i, args[1], id)
    }
    if (w.step !== 'road' || w.raid || w.incident || w.jail) return
    if (args[0] === 'snap') {
      const shot=photoFrame(w,i,p.yaw,p.pitch)
      if (!shot || v!=='snap:'+shot.id || !photoStops(w).includes(shot.id)) return
      if (!shot.ready) return this.t.party.feed(i,shot.hint)
      ;(c.album??={})[shot.id]=i
      const count=photoStops(w).filter(id=>c.album?.[id]!==undefined).length
      credit(a,photoFee)
      conceal(this.t.s,i,1)
      for(const [j,person] of this.t.s.players.entries()){
        if(c.photoPins?.[j]===shot.id)finishDetour(this.t,j,shot.id)
        if(person.online && active(person))this.t.party.feed(j, (j===i?'Photo saved · +$'+photoFee:names[i]+' took a photo')+' · '+count+'/3')
      }
      if(count===3){
        this.t.game.log('Wedding album complete',-albumRelief)
        this.t.say('Wedding album complete · −'+albumRelief+' Group Sus')
      }
      return
    }
    if (args[0] === 'pizza') {
      const offer = pizzaRound(this.t.s,i)
      if (!offer || offer.bought) return
      const {game,s,party} = this.t
      const diner = v === offer.id+':diner', shared = v === offer.id+':box'
      if (!diner && !shared && v !== offer.id) return
      if (diner && !p.buzz?.units) return party.feed(i,'Already sober · try a slice')
      const guests = shared ? pizzaGuests(s,i) : []
      if (shared && !guests.length) return party.feed(i,c.sharedPizza!==undefined?'One box per round':'Move closer to a friend')
      const price = diner ? dinerPrice : shared ? boxPrice : slicePrice
      if ((a.cash ?? 0) < price) return party.feed(i,'Short $' + (price-(a.cash??0))+' · ask a friend')
      const relief = offer.relief + (shared?2:0)
      const saved = Math.min(s.sus, relief)
      credit(a,-price)
      ;(c.slices ??= []).push(i)
      conceal(s,i,1)
      if (diner) {
        this.t.buzz.recover(i,2)
        p.focusUntil = Math.max(p.focusUntil??0,now+60000)
      } else if (shared) {
        c.sharedPizza=i
        for (const j of guests) {
          const cooler = conceal(s,j,1)
          party.feed(j,names[i]+' shared pizza'+(cooler?' · −1 visibility':''))
        }
      }
      game.log(names[i]+' · pizza break',-relief)
      const what=diner?'Diner · focus 60s':shared?'Fed '+(guests.length+1):'Slice'
      party.feed(i, what+' · −$' + price + (saved?' · −'+saved+' Group Sus':''))
      if (!offer.count) for (const [j,other] of s.players.entries())
        if (j!==i && other.online && active(other) && pizzaRound(s,j)) party.feed(j,names[i]+' ordered pizza · join in Pack')
      return
    }
    if (/^share:[0-5]$/.test(v)) {
      const j = Number(args[1])
      if (!canSendCash(this.t.s, i, j)) return this.t.party.feed(i, 'Get closer to your friend')
      if ((a.cash ?? 0) < 5) return this.t.party.feed(i, 'Need $5 to share')
      this.next[i] = now + 800
      credit(a, -5)
      credit(this.t.s.players[j], 5)
      this.t.party.feed(i, 'Gave ' + names[j] + ' $5')
      this.t.party.feed(j, names[i] + ' gave you $5')
      return
    }
    if (args[0] === 'local') {
      const job = jobFor(c, i)
      if (p.seat >= 0 && (counter(w, i) || (job && within(vehicleOf(w, p.seat), place(job.to), true)))) {
        const v = vehicleOf(w, p.seat)
        v.speed = v.slide = 0
      }
      return
    }
    if (args[0] === 'shop' && counter(w, i)?.id === Number(args[1])) return this.receive(i, args[2])
    if (args[0] === 'job') {
      if (/^job:parade:[0-4]:[0-2]$/.test(v)) {
        const result = paradeStep(this.t, i, Number(args[2]), Number(args[3]))
        if (result) this.end(result !== 'late', i, '')
        return
      }
      if (/^job:extra:[01]$/.test(v)) return this.extra(i, Number(args[2]))
      if (/^job:finish:[0-3]$/.test(v)) return this.finish(i, Number(args[2]))
      if (!/^job:\d+(:extra)?$/.test(v)) return
      const q = counter(w, i)
      if (!jobFor(c, i) && q?.kind === 'job' && Number(args[1]) === q.id) {
        const offer = c.offers?.find((a) => a.from === q.id)
        if (offer) this.accept(i, offer, args[2] === 'extra')
        else if (args[2] === undefined) {
          const existing = assignments(c).find((j) => j.from === q.id)
          if (!existing) return
          ;(existing.members ??= [existing.owner]).push(i)
          pinPersonal(this.t, i, existing.to)
          this.t.party.feed(i, 'Joined ' + names[existing.owner] + ' · ' + jobs[existing.kind].goal)
        }
      }
    }
  }
  tick(dt: number) {
    if (this.t.w.city?.trades) clearTrades(this.t)
    checkStreetPlays(this.t)
    const { w, s, now, party } = this.t,
      c = w.city
    for (const p of w.people) {
      if (p.swipeAt !== undefined && now - p.swipeAt > 1250) delete p.swipeAt
      if (p.flairUntil !== undefined && now >= p.flairUntil) {
        delete p.flair
        delete p.flairUntil
      }
    }
    if (!c || w.step !== 'road' || w.raid || w.incident || w.jail) return
    advanceClock(w, now, s.season)
    c.fair ??= startFair(w.voiceSeed ?? 0, s.season)
    for (const [i, p] of w.people.entries()) {
      if (
        c.guests?.[i] ||
        !s.players[i].online ||
        !active(s.players[i]) ||
        p.seat >= 0 ||
        now < this.spoken[i] ||
        (p.flairUntil ?? 0) > now
      )
        continue
      if (c.acts?.[i]) continue
      const target = neighbour(w, p, 4.3)
      if (!target) continue
      const person = citizen(w, target)
      party.feed(i, person.name + ' · ' + conversation(s, i, target))
      this.spoken[i] = now + 13500
    }
    for (const j of assignments(c)) {
      const members = j.members ?? [j.owner]
      if (members.every((i) => c.guests?.[i])) continue
      j.ms -= Math.round(dt * 1000)
      if (j.ms <= 0) {
        this.end(false, j.owner, 'Out of time · +3 Sus')
        continue
      }
      if (
        j.kind === 2 &&
        members.some((i) => {
          const p = w.people[i]
          return p.seat >= 0 && (vehicleOf(w, p.seat).bumpAt ?? -1) > (j.lastBump ?? -1)
        })
      ) {
        j.lastBump = now + 1100
        if (++j.damage >= 3) {
          this.end(false, j.owner, 'Cake ruined · +3 Sus')
          continue
        }
        for (const i of members) party.feed(i, 'Cake wobble! ' + (3 - j.damage) + ' tiers left')
      }
    }
  }
}
