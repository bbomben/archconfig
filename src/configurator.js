/**
 * The configurator: holds the customer's choices (state), turns them into the
 * values the page template shows (renderVals), and keeps the 3D viewer in sync.
 *
 * Ported from the Design canvas version (design-canvas/Main.dc.html). The logic
 * is the same; the canvas runtime is replaced by a small setState/render loop
 * built on lit-html.
 */
import { render } from 'lit-html';
import * as ShedViewer from './viewer/shed-viewer.js';
import { CATALOG } from './catalog.js';
import { template } from './template.js';

export class Configurator {
  /**
   * @param {HTMLElement} root  element the page renders into
   * @param {{startLook?: string, units?: 'imperial'|'metric'}} props
   */
  constructor(root, props = {}) {
    this.root = root;
    this.props = props;
    this.state = {};
    this._queued = false;
  }

  mount() {
    this._alive = true;
    this.paint();
    this.componentDidMount();
  }

  unmount() {
    this.componentWillUnmount();
    render(null, this.root);
  }

  setState(patch) {
    this.state = Object.assign({}, this.state, patch);
    if (this._queued) return;
    this._queued = true;
    queueMicrotask(() => {
      this._queued = false;
      if (!this._alive) return;
      this.paint();
      this.componentDidUpdate();
    });
  }

  paint() {
    render(template(this.renderVals()), this.root);
  }

  cat() {
    return CATALOG;
  }

  startLook() {
    const looks = this.cat().looks;
    const id = this.props.startLook ?? 'monolith';
    return looks.find((l) => l.id === id) || looks[0];
  }

  st() {
    const base = {
      mode: 'day', units: this.props.units ?? 'imperial', view: 'hero', viewNonce: 0, explode: false, spin: true,
      touched: false, ready: false, glError: false, winWalls: ['right'], heated: false, pot: false, batt: true,
      iso: null, spread: true, layer: -1, hoverLayer: -1, lastWall: 'front'
    };
    return Object.assign(base, this.startLook().cfg, this.state || {});
  }

  effWalls(s) {
    const order = ['front', 'right', 'rear', 'left'];
    const want = Array.isArray(s.winWalls) ? s.winWalls : ['right'];
    const list = order.filter((w) => want.includes(w) && !(w === 'front' && s.door !== 'solid'));
    return list.length ? list : ['right'];
  }

  viewCfg() {
    const s = this.st();
    return {
      size: s.size, roof: s.roof, clad: s.clad, colour: s.colour, trim: s.trim, door: s.door, win: s.win,
      winWalls: this.effWalls(s), heated: !!s.heated, deck: s.deck, light: s.light, pot: s.pot, solar: s.solar, batt: !!s.batt || !!s.heated,
      mode: s.mode, view: s.view, viewNonce: s.viewNonce, explode: s.explode, spin: s.spin,
      iso: s.explode ? s.iso : null, spread: s.spread,
      layer: s.hoverLayer >= 0 ? s.hoverLayer : s.layer
    };
  }

  componentDidMount() {
    this._alive = true;
    this.boot();
  }

  componentDidUpdate() {
    if (this.viewer) this.viewer.set(this.viewCfg());
  }

  componentWillUnmount() {
    this._alive = false;
    clearTimeout(this._bootT);
    if (this._onScroll) {
      document.removeEventListener('scroll', this._onScroll, true);
      window.removeEventListener('resize', this._onScroll);
      if (this._mq && this._mq.removeEventListener) this._mq.removeEventListener('change', this._onScroll);
      if (this._ro) { this._ro.disconnect(); this._ro = null; }
    }
    if (this._raf2) cancelAnimationFrame(this._raf2);
    if (this.viewer) { this.viewer.dispose(); this.viewer = null; }
  }

  boot() {
    if (!this._alive || this.viewer) return;
    if (!this._canvas) {
      this._tries = (this._tries || 0) + 1;
      if (this._tries < 150) this._bootT = setTimeout(() => this.boot(), 100);
      else this.setState({ glError: true });
      return;
    }
    try {
      this.viewer = ShedViewer.create(this._canvas, {
        onInteract: () => this.onInteract(),
        onReady: () => { if (this._alive) this.setState({ ready: true }); },
        onSelect: (id) => this.isolate(id),
        onLayer: (n) => { const s = this.st(); this.setState({ layer: s.layer === n ? -1 : n, hoverLayer: -1 }); }
      });
      this.viewer.set(this.viewCfg());
    } catch (e) {
      this.viewer = null;
      this.setState({ glError: true });
    }
  }

  isolate(id) {
    const s = this.st();
    const patch = { iso: id, layer: -1, hoverLayer: -1, spread: true, spin: false, view: null, touched: true, explode: true };
    if (id && id.indexOf('wall-') === 0) patch.lastWall = id.slice(5);
    this.setState(patch);
  }

  onInteract() {
    const s = this.st();
    if (s.spin || !s.touched || s.view) this.setState({ spin: false, touched: true, view: null });
  }

  appRef() {
    if (!this._appFn) this._appFn = (el) => { this._appEl = el; };
    return this._appFn;
  }

  viewerRef() {
    if (!this._vFn) this._vFn = (el) => { this._viewerEl = el; this.bindScroll(); };
    return this._vFn;
  }

  panelRef() {
    if (!this._pFn) this._pFn = (el) => { this._panelEl = el; this.bindScroll(); };
    return this._pFn;
  }

  /**
   * Phones: the sticky viewer's visible height follows the top of the options panel,
   * so it shrinks one pixel per pixel scrolled until it reaches its compact size.
   * The model scales with it (a transform, no re-render), so the motion stays smooth.
   */
  bindScroll() {
    if (this._onScroll || !this._viewerEl || !this._panelEl) return;
    this._mq = window.matchMedia ? window.matchMedia('(max-width: 960px)') : null;
    const vars = ['--vh', '--vfull', '--k', '--p'];
    const update = () => {
      this._raf2 = 0;
      const v = this._viewerEl, pnl = this._panelEl;
      if (!v || !pnl) return;
      if (this._mq && !this._mq.matches) {
        if (v.hasAttribute('data-c')) { v.removeAttribute('data-c'); vars.forEach((n) => v.style.removeProperty(n)); }
        return;
      }
      const full = v.offsetHeight;
      // Not laid out yet (still detached, or hidden): measuring now would park the
      // divider line mid-viewer until the first scroll. The ResizeObserver retries.
      if (!full) return;
      const min = parseFloat(getComputedStyle(v).getPropertyValue('--vmin')) || 260;
      const h = Math.max(min, Math.min(full, pnl.getBoundingClientRect().top - v.getBoundingClientRect().top));
      const p = full > min ? (full - h) / (full - min) : 0;
      v.style.setProperty('--vfull', full + 'px');
      v.style.setProperty('--vh', h.toFixed(1) + 'px');
      v.style.setProperty('--k', (h / full).toFixed(4));
      v.style.setProperty('--p', p.toFixed(4));
      const c = p > 0.5 ? '1' : '0';
      if (v.getAttribute('data-c') !== c) v.setAttribute('data-c', c);
    };
    this._onScroll = () => { if (!this._raf2) this._raf2 = requestAnimationFrame(update); };
    document.addEventListener('scroll', this._onScroll, { capture: true, passive: true });
    window.addEventListener('resize', this._onScroll);
    if (this._mq && this._mq.addEventListener) this._mq.addEventListener('change', this._onScroll);
    // The refs fire before lit-html attaches the page, so the first measurement waits a
    // frame; layout shifts with no scroll (web fonts, svh changes) re-measure too.
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(this._onScroll);
      this._ro.observe(this._viewerEl);
      this._ro.observe(this._panelEl);
    }
    this._onScroll();
  }

  canvasRef() {
    if (!this._refFn) {
      this._refFn = (el) => {
        if (el && el !== this._canvas) {
          if (this.viewer) { this.viewer.dispose(); this.viewer = null; }
          this._canvas = el;
          this.boot();
        }
      };
    }
    return this._refFn;
  }

  inches(m) {
    const e = Math.round((m / 0.0254) * 8);
    const whole = Math.floor(e / 8);
    let n = e % 8, d = 8;
    while (n && n % 2 === 0) { n /= 2; d /= 2; }
    return whole + (n ? ' ' + n + '/' + d : '') + '″';
  }

  renderVals() {
    const C = this.cat();
    const s = this.st();
    const imperial = s.units !== 'metric';
    const FT = 0.3048;
    const SV = ShedViewer;
    const set = (patch) => () => this.setState(patch);
    const pick = (key, list) => list.map((o) => Object.assign({}, o, { on: s[key] === o.id, pick: set({ [key]: o.id }) }));
    const nameOf = (list, id) => { const o = list.find((x) => x.id === id); return o ? o.label : ''; };

    const active = C.looks.find((l) => Object.keys(l.cfg).every((k) => l.cfg[k] === s[k]));
    const roofIcon = (id) => (C.roofs.find((r) => r.id === id) || C.roofs[0]).icon;

    const sizeLabel = (o) => imperial ? o.d + ' × ' + o.w + ' ft' : (o.d * FT).toFixed(1) + ' × ' + (o.w * FT).toFixed(1) + ' m';
    const sizeIcon = (o) => {
      const w = o.w * 2.4, h = o.d * 2.4, x = 24 - w / 2, y = 16 - h / 2;
      return 'M' + x + ' ' + y + 'H' + (x + w) + 'V' + (y + h) + 'H' + x + 'Z';
    };
    const sizes = C.sizes.map((o) => ({
      id: o.id, label: sizeLabel(o), icon: sizeIcon(o),
      sub: o.name + ' · ' + (imperial ? (o.w * o.d) + ' ft²' : (o.w * o.d * FT * FT).toFixed(1) + ' m²'),
      on: s.size === o.id, pick: set({ size: o.id })
    }));
    const curSize = C.sizes.find((o) => o.id === s.size) || C.sizes[1];

    const ftIn = (m) => { const inch = Math.round(m / 0.0254); return Math.floor(inch / 12) + '′ ' + (inch % 12) + '″'; };
    const sp = SV && SV.specs ? SV.specs(s) : null;
    const W = curSize.w * FT, D = curSize.d * FT;
    const spec = {
      footprint: sizeLabel(curSize),
      area: imperial ? (curSize.w * curSize.d) + ' ft²' : (W * D).toFixed(1) + ' m²',
      area2: imperial ? (W * D).toFixed(1) + ' m²' : (curSize.w * curSize.d) + ' ft²',
      peak: sp ? (imperial ? ftIn(sp.peak) : sp.peak.toFixed(2) + ' m') : '—',
      peak2: sp ? (imperial ? sp.peak.toFixed(2) + ' m' : ftIn(sp.peak)) : '',
      piles: sp ? sp.piles + ' piles' : '—'
    };

    const roofName = nameOf(C.roofs, s.roof);
    const extrasOn = C.extras.filter((x) => s[x.id]).map((x) => x.label);
    const eff = this.effWalls(s);

    // assembly isolation
    const isoId = s.explode ? s.iso : null;
    const info = isoId && SV && SV.assembly ? SV.assembly(this.viewCfg(), isoId) : null;
    const hl = s.hoverLayer >= 0 ? s.hoverLayer : s.layer;
    const iso = info ? {
      title: info.title,
      order: info.order,
      isWall: isoId.indexOf('wall-') === 0,
      walls: C.walls.map((w) => ({ label: w.label, on: isoId === 'wall-' + w.id, pick: () => this.isolate('wall-' + w.id) })),
      layers: info.layers.map((l) => ({
        num: (l.n < 10 ? '0' : '') + l.n,
        name: l.name,
        spec: l.optional && s.heated ? 'Required when heated' : (l.optional && l.on === false ? 'Not included · ' + l.spec : l.spec),
        on: l.on !== false,
        optional: !!l.optional,
        locked: !!l.optional && !!s.heated,
        active: hl === l.n,
        pick: () => { const c = this.st(); this.setState({ layer: c.layer === l.n ? -1 : l.n }); },
        enter: set({ hoverLayer: l.n }),
        leave: set({ hoverLayer: -1 }),
        toggle: () => { const c = this.st(); if (!c.heated) this.setState({ batt: !c.batt }); }
      })),
      totalLabel: info.total ? 'Total thickness' : 'Foundation',
      total: info.total ? (imperial ? this.inches(info.total) + ' · ' + Math.round(info.total * 1000) + ' mm' : Math.round(info.total * 1000) + ' mm · ' + this.inches(info.total)) : (info.count + ' helical piles')
    } : { title: '', order: '', isWall: false, walls: [], layers: [], totalLabel: '', total: '' };
    const asmOn = isoId ? (isoId.indexOf('wall-') === 0 ? 'walls' : isoId) : 'all';

    return {
      mode: s.mode,
      giant: isoId && info ? info.title.toUpperCase() : (active ? active.label.toUpperCase() : 'CUSTOM'),
      viewLabel: s.view === 'top' && !s.explode ? 'Plan · cut ' + (imperial ? '4′' : '1.22 m') + ' above the floor' : sizeLabel(curSize) + ' · ' + roofName + ' roof',
      planOn: s.view === 'top' && !s.explode && !s.glError,
      modes: pick('mode', C.modes),
      views: C.views.map((o) => ({ label: o.label, on: s.view === o.id, pick: set({ view: o.id, viewNonce: (s.viewNonce || 0) + 1, spin: false }) })),
      explodeOn: !!s.explode,
      spinOn: !!s.spin,
      toggleExplode: set(Object.assign({ explode: !s.explode, iso: null, layer: -1, hoverLayer: -1, spin: false }, s.view === 'top' ? { view: 'hero', viewNonce: (s.viewNonce || 0) + 1 } : {})),
      toggleSpin: set({ spin: !s.spin }),
      asmShow: !!s.explode && !s.glError,
      asmOpts: C.asm.map((a) => ({
        label: a.label, on: asmOn === a.id,
        pick: a.id === 'all' ? set({ iso: null, layer: -1, hoverLayer: -1 }) : () => this.isolate(a.id === 'walls' ? 'wall-' + (this.st().lastWall || 'front') : a.id)
      })),
      asmHint: isoId ? 'Click a layer to highlight it' : 'Pick an assembly, or click a part of the model',
      showHint: !s.touched && !s.glError && !(s.view === 'top' && !s.explode),
      loading: !s.ready && !s.glError,
      glError: !!s.glError,
      canvasRef: this.canvasRef(),
      appRef: this.appRef(),
      viewerRef: this.viewerRef(),
      panelRef: this.panelRef(),
      expandViewer: () => {
        const el = this._appEl;
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else window.scrollTo({ top: 0, behavior: 'smooth' });
      },
      isoOn: !!info,
      notIso: !info,
      iso: iso,
      backToBuilding: set({ iso: null, layer: -1, hoverLayer: -1 }),
      spreadOpts: [
        { label: 'Apart', on: s.spread !== false, pick: set({ spread: true }) },
        { label: 'Together', on: s.spread === false, pick: set({ spread: false }) }
      ],
      unitOpts: [
        { label: 'ft', on: imperial, pick: set({ units: 'imperial' }) },
        { label: 'm', on: !imperial, pick: set({ units: 'metric' }) }
      ],
      spec: spec,
      looks: C.looks.map((l) => ({ label: l.label, sub: l.sub, icon: roofIcon(l.roof), on: active === l, pick: set(Object.assign({}, l.cfg)) })),
      sizes: sizes,
      roofs: pick('roof', C.roofs),
      clads: pick('clad', C.clads),
      colours: pick('colour', C.colours),
      trims: pick('trim', C.trims),
      doors: pick('door', C.doors),
      wins: pick('win', C.wins),
      winWallShow: s.win === 'picture' || s.win === 'round',
      winWalls: C.winWalls.map((w) => ({
        label: w.label, on: eff.includes(w.id), disabled: w.id === 'front' && s.door !== 'solid',
        pick: () => { const c = this.st(); const cur = this.effWalls(c); const next = cur.includes(w.id) ? cur.filter((x) => x !== w.id) : cur.concat(w.id); if (next.length) this.setState({ winWalls: next }); }
      })),
      frontNote: s.door !== 'solid',
      heatedOn: !!s.heated,
      toggleHeated: set({ heated: !s.heated, batt: true }),
      extras: C.extras.map((x) => Object.assign({}, x, {
        on: x.id === 'batt' ? (!!s.batt || !!s.heated) : !!s[x.id],
        locked: x.id === 'batt' && !!s.heated,
        sub: x.id === 'batt' && s.heated ? 'Required when heated' : x.sub,
        pick: set({ [x.id]: !s[x.id] })
      })),
      val: {
        look: active ? active.label : 'Custom',
        size: nameOf(sizes, s.size),
        roof: roofName,
        clad: nameOf(C.clads, s.clad),
        colour: nameOf(C.colours, s.colour),
        trim: nameOf(C.trims, s.trim),
        door: nameOf(C.doors, s.door),
        win: nameOf(C.wins, s.win) + ((s.win === 'picture' || s.win === 'round') ? ' · ' + (eff.length > 2 ? eff.length + ' walls' : eff.map((x) => nameOf(C.winWalls, x)).join(', ')) : ''),
        use: s.heated ? 'Heated' : 'Unheated',
        extras: extrasOn.length ? extrasOn.length + ' added' : 'None'
      },
      summary: (active ? active.label : 'Custom') + ' · ' + sizeLabel(curSize) + ' · ' + roofName + ' roof' + (s.heated ? ' · Heated' : ''),
      reset: set(Object.assign({}, this.startLook().cfg, { explode: false, iso: null, layer: -1, hoverLayer: -1, winWalls: ['right'], heated: false, pot: false, batt: true, view: 'hero', viewNonce: (s.viewNonce || 0) + 1, spin: false }))
    };
  }
}
