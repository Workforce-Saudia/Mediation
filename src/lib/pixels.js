// Ad platform pixels: Meta, Snapchat, TikTok, Google Analytics 4 and Google Ads.
// IDs are entered in the dashboard → Website content → "Ad pixels & tracking".
// Loaded on the public website only (never on /admin).
//
// Events sent automatically:
//   website event      Meta              TikTok            Snapchat         Google (GA4 / Ads)
//   every page         PageView          page()            PAGE_VIEW        page_view (GA4 automatic) / Ads remarketing
//   view_cv            ViewContent       ViewContent       VIEW_CONTENT     view_item
//   choose_worker      InitiateCheckout  InitiateCheckout  START_CHECKOUT   begin_checkout
//   booking / other    Lead              SubmitForm        SIGN_UP          generate_lead + Ads "Lead" conversion
//     form sent
//   contact form sent  Contact           Contact           –                contact_form_submit
//   whatsapp_click     Contact           Contact           –                whatsapp_click + Ads "WhatsApp" conversion (if label set)
//   cta_click          –                 ClickButton       –                cta_click
//   filter_workers     –                 Search            SEARCH           search

const RX = {
  meta: /^\d{8,20}$/,
  snap: /^[0-9a-f-]{20,40}$/i,
  tiktok: /^[A-Z0-9]{10,30}$/i,
  ga4: /^G-[A-Z0-9]{4,20}$/i,
  ads: /^AW-\d{5,15}$/i,
  label: /^[\w-]{4,60}$/,
}

const cfg = { meta: '', snap: '', tiktok: '', ga4: '', ads: '', leadLabel: '', waLabel: '' }
let started = false
let pageCount = 0

const clean = (v, rx) => {
  const s = String(v || '').trim()
  return rx.test(s) ? s : ''
}

function addScript(src) {
  const s = document.createElement('script')
  s.async = true
  s.src = src
  document.head.appendChild(s)
}

/** Load the pixels whose IDs are filled in. Safe to call more than once (only the first call counts). */
export function initPixels(settings) {
  if (started || typeof window === 'undefined') return
  cfg.meta = clean(settings.meta_pixel_id, RX.meta)
  cfg.snap = clean(settings.snap_pixel_id, RX.snap)
  cfg.tiktok = clean(settings.tiktok_pixel_id, RX.tiktok)
  cfg.ga4 = clean(settings.ga4_id, RX.ga4).toUpperCase()
  cfg.ads = clean(settings.google_ads_id, RX.ads).toUpperCase()
  cfg.leadLabel = clean(settings.google_ads_lead_label, RX.label)
  cfg.waLabel = clean(settings.google_ads_whatsapp_label, RX.label)
  started = true
  const w = window

  // ---- Meta (official base code) ----
  if (cfg.meta && !w.fbq) {
    const n = (w.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) // eslint-disable-line prefer-rest-params
    })
    if (!w._fbq) w._fbq = n
    n.push = n
    n.loaded = true
    n.version = '2.0'
    n.queue = []
    addScript('https://connect.facebook.net/en_US/fbevents.js')
    w.fbq('init', cfg.meta)
  }

  // ---- Snapchat (official base code) ----
  if (cfg.snap && !w.snaptr) {
    const a = (w.snaptr = function () {
      a.handleRequest ? a.handleRequest.apply(a, arguments) : a.queue.push(arguments) // eslint-disable-line prefer-rest-params
    })
    a.queue = []
    addScript('https://sc-static.net/scevent.min.js')
    w.snaptr('init', cfg.snap, {})
  }

  // ---- TikTok (official base code) ----
  if (cfg.tiktok && !w.ttq) {
    w.TiktokAnalyticsObject = 'ttq'
    const ttq = (w.ttq = w.ttq || [])
    ttq.methods = ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie', 'holdConsent', 'revokeConsent', 'grantConsent']
    ttq.setAndDefer = function (t, e) {
      t[e] = function () {
        t.push([e].concat(Array.prototype.slice.call(arguments, 0))) // eslint-disable-line prefer-rest-params
      }
    }
    for (const m of ttq.methods) ttq.setAndDefer(ttq, m)
    ttq.instance = function (t) {
      const e = ttq._i[t] || []
      for (const m of ttq.methods) ttq.setAndDefer(e, m)
      return e
    }
    ttq.load = function (e, n) {
      const r = 'https://analytics.tiktok.com/i18n/pixel/events.js'
      ttq._i = ttq._i || {}
      ttq._i[e] = []
      ttq._i[e]._u = r
      ttq._t = ttq._t || {}
      ttq._t[e] = +new Date()
      ttq._o = ttq._o || {}
      ttq._o[e] = n || {}
      addScript(`${r}?sdkid=${encodeURIComponent(e)}&lib=ttq`)
    }
    ttq.load(cfg.tiktok)
  }

  // ---- Google tag (GA4 + Google Ads) ----
  const gid = cfg.ga4 || cfg.ads
  if (gid) {
    w.dataLayer = w.dataLayer || []
    if (!w.gtag) {
      w.gtag = function () {
        w.dataLayer.push(arguments) // eslint-disable-line prefer-rest-params
      }
    }
    addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gid)}`)
    w.gtag('js', new Date())
    if (cfg.ga4) w.gtag('config', cfg.ga4) // sends the first page_view; later pages are tracked by GA4 "enhanced measurement"
    if (cfg.ads) w.gtag('config', cfg.ads)
  }
}

/** Call on every page change of the website (including the first page). */
export function pixelPageView() {
  if (!started) return
  const w = window
  pageCount += 1
  if (cfg.meta && w.fbq) w.fbq('track', 'PageView')
  if (cfg.snap && w.snaptr) w.snaptr('track', 'PAGE_VIEW')
  if (cfg.tiktok && w.ttq) w.ttq.page()
  // first page is already sent by gtag('config'); later in-site pages: Google Ads remarketing page view
  if (pageCount > 1 && cfg.ads && w.gtag) w.gtag('event', 'page_view', { send_to: cfg.ads, page_path: w.location.pathname })
}

/** Forward a website event to every configured pixel. */
export function pixelEvent(event, params = {}) {
  if (!started) return
  const w = window
  const fb = (name, p) => cfg.meta && w.fbq && w.fbq('track', name, p)
  const tt = (name, p) => cfg.tiktok && w.ttq && w.ttq.track(name, p)
  const sc = (name, p) => cfg.snap && w.snaptr && w.snaptr('track', name, p)
  const ga = (name, p) => (cfg.ga4 || cfg.ads) && w.gtag && w.gtag('event', name, p)
  const adsConv = (label) => cfg.ads && label && w.gtag && w.gtag('event', 'conversion', { send_to: `${cfg.ads}/${label}` })

  const worker = params.worker ? String(params.worker) : ''
  const item = worker ? { content_ids: [worker], content_type: 'product' } : {}
  const ttItem = worker ? { content_id: worker, content_type: 'product', contents: [{ content_id: worker }] } : {}

  switch (event) {
    case 'view_cv':
      fb('ViewContent', item)
      tt('ViewContent', ttItem)
      sc('VIEW_CONTENT', worker ? { item_ids: [worker] } : {})
      ga('view_item', { items: worker ? [{ item_id: worker }] : [] })
      break
    case 'choose_worker':
      fb('InitiateCheckout', item)
      tt('InitiateCheckout', ttItem)
      sc('START_CHECKOUT', worker ? { item_ids: [worker] } : {})
      ga('begin_checkout', { items: worker ? [{ item_id: worker }] : [] })
      break
    case 'form_submit':
      if (params.form === 'contact') {
        fb('Contact', { content_name: 'contact_form' })
        tt('Contact', { content_name: 'contact_form' })
        ga('contact_form_submit', { form: 'contact' })
      } else {
        fb('Lead', { content_name: params.form, ...item })
        tt('SubmitForm', { content_name: params.form, ...ttItem })
        sc('SIGN_UP', { sign_up_method: params.form })
        ga('generate_lead', { form: params.form })
        adsConv(cfg.leadLabel)
      }
      break
    case 'whatsapp_click':
      fb('Contact', { content_name: 'whatsapp' })
      tt('Contact', { content_name: 'whatsapp' })
      ga('whatsapp_click', { page: params.page })
      adsConv(cfg.waLabel)
      break
    case 'cta_click':
      tt('ClickButton', { content_name: params.cta })
      ga('cta_click', { cta: params.cta })
      break
    case 'filter_workers':
      tt('Search', { query: `${params.filter}:${params.value}` })
      sc('SEARCH', { search_string: `${params.filter}:${params.value}` })
      ga('search', { search_term: `${params.filter}:${params.value}` })
      break
    default:
      break
  }
}
