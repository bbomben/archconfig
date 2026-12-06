/**
 * Page markup, written as a lit-html template.
 * `v` is the object returned by Configurator.renderVals(): every value and
 * click handler the page shows comes from there.
 */
import { html, nothing } from 'lit-html';
import { ref } from 'lit-html/directives/ref.js';

export const template = (v) => html`
<div class="app" data-mode="${v.mode}" ${ref(v.appRef)}>

<header class="top">
<div class="brand" style="display: flex; align-items: center; gap: 10px; font-size: 16px; font-weight: 700; letter-spacing: 0.02em">
<span aria-hidden="true" style="width: 14px; height: 14px; background: #111111; display: block"></span>
<span>[BRAND]</span>
</div>
<div class="crumbs mono" style="color: #5E5C57">Shed 01 / Configure</div>
<div class="mono" style="display: flex; align-items: center; gap: 8px; border: 1px solid #111111; height: 28px; padding: 0 10px">
<span aria-hidden="true" style="width: 7px; height: 7px; background: #FF4F00; display: block"></span>
<span>Placeholder model</span>
</div>
</header>

<div class="main">

<section class="viewer" aria-label="3D model viewer" ${ref(v.viewerRef)}>
<div class="stage">
<div class="giant" aria-hidden="true">${v.giant}</div>
<canvas class="gl" ${ref(v.canvasRef)} aria-label="Interactive 3D model of your shed. Drag to orbit, scroll or pinch to zoom."></canvas>
</div>
<div class="vline" aria-hidden="true"></div>

<div class="ov ov-tl">
<span class="mono">Shed 01</span>
<span class="vl" style="font-size: 15px; font-weight: 500; letter-spacing: -0.01em">${v.viewLabel}</span>
</div>

<button type="button" class="ov ov-expand vbtn" @click=${v.expandViewer} aria-label="Show the full viewer"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" style="fill: none; stroke: currentColor; stroke-width: 1.6"><path d="M7 9l5-5 5 5M7 15l5 5 5-5"></path></svg>Full view</button>

<div class="ov ov-tr">
<div class="seg" role="group" aria-label="Lighting">
${v.modes.map((it) => html`
<button type="button" class="vbtn" aria-pressed="${it.on}" @click=${it.pick}>${it.label}</button>
`)}
</div>
</div>

${v.asmShow ? html`
<div class="ov ov-asm">
<div class="seg" role="group" aria-label="Assembly">
${v.asmOpts.map((it) => html`
<button type="button" class="vbtn" aria-pressed="${it.on}" @click=${it.pick}>${it.label}</button>
`)}
</div>
<span class="mono" style="opacity: 0.75; pointer-events: none">${v.asmHint}</span>
</div>
` : nothing}

<div class="ov ov-bl">
<div class="seg" role="group" aria-label="Camera view">
${v.views.map((it) => html`
<button type="button" class="vbtn" aria-pressed="${it.on}" @click=${it.pick}>${it.label}</button>
`)}
</div>
</div>

<div class="ov ov-br">
<button type="button" class="vbtn" aria-pressed="${v.explodeOn}" @click=${v.toggleExplode}><span class="dot" aria-hidden="true"></span>Explode</button>
<button type="button" class="vbtn" aria-pressed="${v.spinOn}" @click=${v.toggleSpin}><span class="dot" aria-hidden="true"></span>Rotate</button>
</div>

${v.showHint ? html`
<div class="ov ov-hint mono">Drag to orbit · Scroll or pinch to zoom</div>
` : nothing}

${v.planOn ? html`
<div class="ov ov-hint mono">Scroll to zoom · Drag to pan</div>
` : nothing}

${v.loading ? html`
<div class="ov ov-load mono">Loading model</div>
` : nothing}

${v.glError ? html`
<div class="ov ov-load mono">The 3D preview needs WebGL. Try another browser.</div>
` : nothing}
</section>

<aside class="panel" aria-label="Configure your shed" ${ref(v.panelRef)}>
<div class="panel-in">
<div class="scroll-cue" aria-hidden="true">
<span class="mono">Scroll to configure</span>
<svg viewBox="0 0 24 24" width="16" height="16" style="fill: none; stroke: currentColor; stroke-width: 1.6"><path d="M6 9l6 6 6-6"></path></svg>
</div>

${v.isoOn ? html`
<div class="intro" style="padding: 28px 28px 20px">
<button type="button" class="lnk mono" @click=${v.backToBuilding}>← Back to the building</button>
<div class="mono" style="color: #5E5C57; margin-top: 28px">Assembly</div>
<h1 class="h1" style="margin: 12px 0 0; font-size: 64px; line-height: 0.9; font-weight: 600; letter-spacing: -0.05em">${v.iso.title}</h1>
<p style="margin: 16px 0 0; font-size: 16px; line-height: 1.45; color: #4F4D48; max-width: 34ch">${v.iso.order}. Select a layer to highlight it, or click one in the model.</p>
</div>
${v.iso.isWall ? html`
<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 28px 16px; flex-wrap: wrap">
<span class="mono" style="color: #5E5C57">Wall</span>
<div class="seg" role="group" aria-label="Which wall">
${v.iso.walls.map((it) => html`
<button type="button" class="vbtn" aria-pressed="${it.on}" @click=${it.pick} style="height: 36px; padding: 0 12px">${it.label}</button>
`)}
</div>
</div>
` : nothing}
<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 28px 16px">
<span class="mono" style="color: #5E5C57">Layers</span>
<div class="seg" role="group" aria-label="Layer spacing">
${v.spreadOpts.map((it) => html`
<button type="button" class="vbtn" aria-pressed="${it.on}" @click=${it.pick} style="height: 36px; padding: 0 12px">${it.label}</button>
`)}
</div>
</div>
<div style="border-top: 1px solid #111111">
${v.iso.layers.map((it) => html`
<div class="lrow" data-on="${it.on}">
<button type="button" class="lbtn" aria-pressed="${it.active}" @click=${it.pick} @mouseenter=${it.enter} @mouseleave=${it.leave} @focus=${it.enter} @blur=${it.leave}>
<span class="lnum mono">${it.num}</span>
<span class="ltext"><span class="lname">${it.name}</span><span class="lspec mono">${it.spec}</span></span>
</button>
${it.optional ? html`
<button type="button" class="tmini" aria-pressed="${it.on}" @click=${it.toggle} ?disabled=${it.locked} aria-label="Include batt insulation"><span class="track" aria-hidden="true"><span class="knob"></span></span></button>
` : nothing}
</div>
`)}
</div>
<div style="display: flex; align-items: baseline; justify-content: space-between; gap: 12px; padding: 18px 28px 32px">
<span class="mono" style="color: #5E5C57">${v.iso.totalLabel}</span>
<span style="font-size: 20px; font-weight: 500; letter-spacing: -0.02em">${v.iso.total}</span>
</div>
` : nothing}

${v.notIso ? html`
<div class="intro" style="padding: 32px 28px 28px">
<div class="mono" style="color: #5E5C57">Model 01</div>
<h1 class="h1" style="margin: 12px 0 0; font-size: 72px; line-height: 0.88; font-weight: 600; letter-spacing: -0.05em">Shed 01</h1>
<p style="margin: 16px 0 0; font-size: 16px; line-height: 1.45; color: #4F4D48; max-width: 34ch">Start from a look, then change anything. The model updates as you go.</p>
</div>

<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 0 28px 12px">
<span class="mono" style="color: #5E5C57">Specifications</span>
<div class="seg" role="group" aria-label="Units">
${v.unitOpts.map((it) => html`
<button type="button" class="vbtn" aria-pressed="${it.on}" @click=${it.pick} style="height: 30px; padding: 0 10px">${it.label}</button>
`)}
</div>
</div>
<div class="specs">
<div class="cell">
<span class="mono" style="color: #5E5C57">Footprint</span>
<span style="font-size: 20px; font-weight: 500; letter-spacing: -0.02em; white-space: nowrap">${v.spec.footprint}</span>
</div>
<div class="cell">
<span class="mono" style="color: #5E5C57">Floor area</span>
<span style="font-size: 20px; font-weight: 500; letter-spacing: -0.02em; white-space: nowrap">${v.spec.area}</span>
<span class="mono" style="color: #5E5C57; text-transform: none; letter-spacing: 0.02em">${v.spec.area2}</span>
</div>
<div class="cell">
<span class="mono" style="color: #5E5C57">Peak height</span>
<span style="font-size: 20px; font-weight: 500; letter-spacing: -0.02em; white-space: nowrap">${v.spec.peak}</span>
<span class="mono" style="color: #5E5C57; text-transform: none; letter-spacing: 0.02em">${v.spec.peak2}</span>
</div>
<div class="cell">
<span class="mono" style="color: #5E5C57">Foundation</span>
<span style="font-size: 20px; font-weight: 500; letter-spacing: -0.02em; white-space: nowrap">${v.spec.piles}</span>
<span class="mono" style="color: #5E5C57; text-transform: none; letter-spacing: 0.02em">Helical piles, included</span>
</div>
</div>

<section class="sec" aria-labelledby="s1">
<div class="sec-h">
<span class="mono" style="color: #5E5C57">01</span>
<h2 id="s1" class="h2" style="margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.02em; flex: 1">Start from</h2>
<span class="mono">${v.val.look}</span>
</div>
<div class="grid g2">
${v.looks.map((it) => html`
<button type="button" class="opt" aria-pressed="${it.on}" @click=${it.pick}>
<span class="mark" aria-hidden="true"></span>
<svg class="ico" viewBox="0 0 48 32" aria-hidden="true"><path d="${it.icon}"></path></svg>
<span><span class="oname">${it.label}</span><span class="osub mono">${it.sub}</span></span>
</button>
`)}
</div>
</section>

<section class="sec" aria-labelledby="s2">
<div class="sec-h">
<span class="mono" style="color: #5E5C57">02</span>
<h2 id="s2" class="h2" style="margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.02em; flex: 1">Size</h2>
<span class="mono">${v.val.size}</span>
</div>
<div class="grid g3">
${v.sizes.map((it) => html`
<button type="button" class="opt" aria-pressed="${it.on}" @click=${it.pick}>
<span class="mark" aria-hidden="true"></span>
<svg class="ico" viewBox="0 0 48 32" aria-hidden="true"><path d="${it.icon}"></path></svg>
<span><span class="oname">${it.label}</span><span class="osub mono">${it.sub}</span></span>
</button>
`)}
</div>
</section>

<section class="sec" aria-labelledby="s3">
<div class="sec-h">
<span class="mono" style="color: #5E5C57">03</span>
<h2 id="s3" class="h2" style="margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.02em; flex: 1">Roof</h2>
<span class="mono">${v.val.roof}</span>
</div>
<div class="grid g3">
${v.roofs.map((it) => html`
<button type="button" class="opt" aria-pressed="${it.on}" @click=${it.pick}>
<span class="mark" aria-hidden="true"></span>
<svg class="ico" viewBox="0 0 48 32" aria-hidden="true"><path d="${it.icon}"></path></svg>
<span class="oname">${it.label}</span>
</button>
`)}
</div>
</section>

<section class="sec" aria-labelledby="s4">
<div class="sec-h">
<span class="mono" style="color: #5E5C57">04</span>
<h2 id="s4" class="h2" style="margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.02em; flex: 1">Cladding</h2>
<span class="mono">${v.val.clad}</span>
</div>
<div class="grid g2">
${v.clads.map((it) => html`
<button type="button" class="opt" aria-pressed="${it.on}" @click=${it.pick}>
<span class="mark" aria-hidden="true"></span>
<svg class="ico" viewBox="0 0 48 32" aria-hidden="true"><path d="${it.icon}"></path></svg>
<span><span class="oname">${it.label}</span><span class="osub mono">${it.sub}</span></span>
</button>
`)}
</div>
</section>

<section class="sec" aria-labelledby="s5">
<div class="sec-h">
<span class="mono" style="color: #5E5C57">05</span>
<h2 id="s5" class="h2" style="margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.02em; flex: 1">Colour</h2>
<span class="mono">${v.val.colour}</span>
</div>
<div class="sws">
${v.colours.map((it) => html`
<button type="button" class="sw" aria-pressed="${it.on}" @click=${it.pick} aria-label="${it.label}">
<span class="chip" style="background: ${it.hex}"></span>
<span class="swl mono">${it.label}</span>
</button>
`)}
</div>
</section>

<section class="sec" aria-labelledby="s6">
<div class="sec-h">
<span class="mono" style="color: #5E5C57">06</span>
<h2 id="s6" class="h2" style="margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.02em; flex: 1">Trim and roof</h2>
<span class="mono">${v.val.trim}</span>
</div>
<div class="sws">
${v.trims.map((it) => html`
<button type="button" class="sw" aria-pressed="${it.on}" @click=${it.pick} aria-label="${it.label}">
<span class="chip" style="background: ${it.hex}"></span>
<span class="swl mono">${it.label}</span>
</button>
`)}
</div>
</section>

<section class="sec" aria-labelledby="s7">
<div class="sec-h">
<span class="mono" style="color: #5E5C57">07</span>
<h2 id="s7" class="h2" style="margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.02em; flex: 1">Door</h2>
<span class="mono">${v.val.door}</span>
</div>
<div class="grid g2">
${v.doors.map((it) => html`
<button type="button" class="opt" aria-pressed="${it.on}" @click=${it.pick}>
<span class="mark" aria-hidden="true"></span>
<svg class="ico" viewBox="0 0 48 32" aria-hidden="true"><path d="${it.icon}"></path></svg>
<span><span class="oname">${it.label}</span><span class="osub mono">${it.sub}</span></span>
</button>
`)}
</div>
</section>

<section class="sec" aria-labelledby="s8">
<div class="sec-h">
<span class="mono" style="color: #5E5C57">08</span>
<h2 id="s8" class="h2" style="margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.02em; flex: 1">Windows</h2>
<span class="mono">${v.val.win}</span>
</div>
<div class="grid g2">
${v.wins.map((it) => html`
<button type="button" class="opt" aria-pressed="${it.on}" @click=${it.pick}>
<span class="mark" aria-hidden="true"></span>
<svg class="ico" viewBox="0 0 48 32" aria-hidden="true"><path d="${it.icon}"></path></svg>
<span><span class="oname">${it.label}</span><span class="osub mono">${it.sub}</span></span>
</button>
`)}
</div>
${v.winWallShow ? html`
<div style="display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 16px; flex-wrap: wrap">
<span class="mono" style="color: #5E5C57">Walls · pick any</span>
<div class="seg" role="group" aria-label="Window walls">
${v.winWalls.map((it) => html`
<button type="button" class="vbtn" aria-pressed="${it.on}" @click=${it.pick} ?disabled=${it.disabled} style="height: 36px; padding: 0 12px">${it.label}</button>
`)}
</div>
</div>
${v.frontNote ? html`
<p class="mono" style="margin: 10px 0 0; color: #5E5C57; text-transform: none; letter-spacing: 0.02em; font-size: 12px; text-align: right">The front wall works with the solid door.</p>
` : nothing}
` : nothing}
</section>

<section class="sec" aria-labelledby="s9">
<div class="sec-h">
<span class="mono" style="color: #5E5C57">09</span>
<h2 id="s9" class="h2" style="margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.02em; flex: 1">Use</h2>
<span class="mono">${v.val.use}</span>
</div>
<div class="list">
<button type="button" class="tog" aria-pressed="${v.heatedOn}" @click=${v.toggleHeated}>
<span class="tog-t">
<span style="font-size: 16px; font-weight: 500; letter-spacing: -0.01em">Heated and occupied</span>
<span class="mono" style="color: #5E5C57; text-transform: none; letter-spacing: 0.01em; font-size: 12px">Adds a ductless heat pump and a hydro meter</span>
</span>
<span class="track" aria-hidden="true"><span class="knob"></span></span>
</button>
</div>
</section>

<section class="sec" aria-labelledby="s10" style="border-bottom: 0">
<div class="sec-h">
<span class="mono" style="color: #5E5C57">10</span>
<h2 id="s10" class="h2" style="margin: 0; font-size: 22px; font-weight: 500; letter-spacing: -0.02em; flex: 1">Extras</h2>
<span class="mono">${v.val.extras}</span>
</div>
<div class="list">
${v.extras.map((it) => html`
<button type="button" class="tog" aria-pressed="${it.on}" @click=${it.pick} ?disabled=${it.locked}>
<span class="tog-t">
<span style="font-size: 16px; font-weight: 500; letter-spacing: -0.01em">${it.label}</span>
<span class="mono" style="color: #5E5C57; text-transform: none; letter-spacing: 0.01em; font-size: 12px">${it.sub}</span>
</span>
<span class="track" aria-hidden="true"><span class="knob"></span></span>
</button>
`)}
</div>
</section>
` : nothing}

</div>

<div class="foot">
<div style="display: flex; justify-content: space-between; align-items: flex-end; gap: 16px">
<div style="min-width: 0">
<div class="mono" style="color: #5E5C57">Your build</div>
<div aria-live="polite" style="font-size: 15px; font-weight: 500; margin-top: 6px; letter-spacing: -0.01em">${v.summary}</div>
</div>
<div style="text-align: right; flex: none">
<div class="mono" style="color: #5E5C57">Estimate</div>
<div style="font-size: 24px; font-weight: 600; letter-spacing: -0.02em; margin-top: 4px">[PRICE]</div>
</div>
</div>
<button type="button" class="cta">
<span>Request a quote</span>
<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" style="fill: none; stroke: currentColor; stroke-width: 1.6"><path d="M4 12h15M13 6l6 6-6 6"></path></svg>
</button>
<div style="display: flex; justify-content: space-between; align-items: center; gap: 12px">
<span class="mono fnote" style="color: #5E5C57">Prices and lead times to come</span>
<button type="button" class="lnk mono" @click=${v.reset}>Reset</button>
</div>
</div>
</aside>

</div>
</div>
`;
