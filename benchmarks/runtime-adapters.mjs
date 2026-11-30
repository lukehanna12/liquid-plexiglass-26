// Each entry exercises a documented upstream API, not a reimplementation.
// Default optical parameters, regular/light variant only if explicitly supported.
// Captures are exploratory until matched to native frames and audited for material fidelity.
export const adapters = {
  "deepika-builds/liquid-glass": {scripts:["liquid-glass.js"], code:"liquidGlass(lens);"},
  "VII-Cae/hyalite--liquid-glass": {scripts:["hyalite.js"], code:"lens.style.backdropFilter='var(--hyalite,blur(6px))';lens.style.boxShadow='var(--hyalite-edge,none)';Hyalite.attach(lens);"},
  "naughtyduk/liquidGL": {scripts:["scripts/liquidGL.js"], code:"lens.className='liquidGL';liquidGL({target:'.liquidGL',snapshot:'body',engine:'auto',resolution:2});"},
  "srdavo/liquid-glass": {scripts:["displacement-utils.js","glass-element.js"], code:"const el=document.createElement('glass-element');el.setAttribute('width','320');el.setAttribute('height','64');el.setAttribute('radius','32');el.style.cssText=lens.style.cssText;lens.replaceWith(el);el.id='lens';"},
  "tomacco/amazing-glass": {module:"dist/amazing-glass.min.js", css:["dist/amazing-glass.css"], code:"const el=document.createElement('ag-glass');el.setAttribute('variant','regular');el.style.cssText=lens.style.cssText;lens.replaceWith(el);el.id='lens';"},
  "huozhi/vaso": {bundle:"import {createGlass} from './src/core/index.ts';createGlass(lens,{radius:32});"},
  "amarnath3003/quickLiquid": {bundle:"import {LiquidGlassEngine} from './packages/quick-liquid/src/core/index.ts';new LiquidGlassEngine(lens,{material:'regular',appearance:'light'});"},
  "nordify/css-liquid-glass": {bundle:"import {createLiquidGlass} from './src/glass/liquid-glass.ts';createLiquidGlass(lens,{radius:32});"},
  "rdev/liquid-glass-react": {bundle:"import React from 'react';import {createRoot} from 'react-dom/client';import LiquidGlass from './src/index.tsx';createRoot(lens).render(React.createElement(LiquidGlass,{padding:'0',cornerRadius:32},React.createElement('div',{style:{width:320,height:64}})));"},
  "0kzh/glisse": {bundle:"import React from 'react';import {createRoot} from 'react-dom/client';import {Glass} from './src/glass.tsx';import './src/styles.css';createRoot(lens).render(React.createElement(Glass,{style:{width:320,height:64,borderRadius:32}}));"},
  "ybouane/liquidglass": {bundle:"import {LiquidGlass} from './src/index.ts';await LiquidGlass.init({root:document.body,glassElements:[lens]});"},
  "samasante/liquid-glass": {bundle:"import React from 'react';import {createRoot} from 'react-dom/client';import {Glass} from './src/index.ts';createRoot(lens).render(React.createElement(Glass,{width:320,height:64,radius:32,style:{width:320,height:64}}));"},
  "9und30/glassy-liquid": {"bundle":"import './src/elements.ts';const el=document.createElement('glass-surface');el.setAttribute('radius','32');el.style.cssText=lens.style.cssText+';display:block;width:320px;height:64px';el.id='lens';lens.replaceWith(el);"},
  "shayann07/liquidglass": {"bundle":"import './ports/npm/index.mjs';const el=document.createElement('liquid-glass');el.setAttribute('shape','capsule');el.setAttribute('variant','regular');el.setAttribute('scheme','light');el.style.cssText=lens.style.cssText+';display:block;width:320px;height:64px';el.id='lens';lens.replaceWith(el);"},
  "zakisheriff/Liquid-Glass": {"bundle":"import React from 'react';import {createRoot} from 'react-dom/client';import {GlassButton} from './src/components/GlassButton/GlassButton.tsx';createRoot(lens).render(React.createElement(GlassButton,{variant:'glass',style:{width:'100%',height:'100%',padding:0,borderRadius:32}},' '));"},
  "lucaperullo/simple-liquid-glass": {"bundle":"import React from 'react';import {createRoot} from 'react-dom/client';import LiquidGlass from './src/index.tsx';createRoot(lens).render(React.createElement(LiquidGlass,{radius:32,style:{width:'100%',height:'100%',padding:0}},' '));"}
};
