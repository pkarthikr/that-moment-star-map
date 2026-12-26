import fs from 'fs';
import {transformSync} from 'esbuild';
fs.mkdirSync('plugin',{recursive:true});
const A="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_",J=f=>JSON.parse(fs.readFileSync('data/'+f)).features;
const e2=v=>A[v>>6]+A[v&63], pos=([r,d])=>e2(Math.round(((r%360)+360)%360*4096/360)%4096)+e2(Math.round((d+90)*4095/180));
const stars=J('stars.6.json').filter(s=>s.properties.mag<=4.9).sort((a,b)=>a.properties.mag-b.properties.mag).map(s=>pos(s.geometry.coordinates)+A[Math.max(0,Math.min(63,Math.round((s.properties.mag+1.5)*9)))]).join('');
const lines=J('constellations.lines.json').flatMap(c=>c.geometry.coordinates.map(l=>l.map(pos).join(''))).join('.');
const js0=transformSync(fs.readFileSync('src/map.js','utf8'),{minify:true,charset:'utf8'}).code.trim();
const js=js0.replace('@STARS@',()=>stars).replace('@LINES@',()=>lines)+'\n';
let tz=fs.readFileSync('src/tz.js','utf8').replace(/\n?\/\/# source.*$/m,'');
if(/<\/script|endraw/i.test(tz+js)) throw 'unsafe';
const css=transformSync(fs.readFileSync('src/style.css','utf8'),{loader:'css',minify:true}).code;
const shared=`{% comment %} That Moment: Star Map. Star data: d3-celestial (c) Olaf Frohn, BSD-3-Clause. Time zones: @photostructure/tz-lookup, CC0. {% endcomment %}
{% raw %}<style>${css}</style>
<script>${tz}</script>
<script>${js}</script>{% endraw %}
`;
fs.writeFileSync('plugin/shared.liquid',shared);
const icon="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28"><circle cx="14" cy="14" r="13"/><path d="M14 4l2.6 7.4L24 14l-7.4 2.6L14 24l-2.6-7.4L4 14l7.4-2.6z" fill="#fff"/></svg>');
const font=fs.readFileSync('node_modules/@fontsource/young-serif/files/young-serif-latin-400-normal.woff2').toString('base64');
for(const [l,size] of [['full',464],['half_horizontal',226],['half_vertical',350],['quadrant',226]])
 fs.writeFileSync(`plugin/${l}.liquid`,`{% assign f = trmnl.plugin_settings.custom_fields_values %}
<style>@font-face{font-family:"Young Serif";src:url(data:font/woff2;base64,${font}) format("woff2");font-display:block}</style>
<div class="sd sd-${l}{% if f.background == 'night' %} sd--night{% endif %}{% if f.title_bar == 'yes' %} sd--bar{% endif %}" data-date="{{ f.special_date | escape }}" data-time="{{ f.special_time | escape }}" data-location="{{ f.location | escape }}" data-background="{{ f.background | escape }}" data-ink="{{ f.ink | escape }}" data-locale="{{ trmnl.user.locale | escape }}" data-size="${size}">
  <div class="sd-in">
  <div class="sd-chart"></div>
  <div class="sd-text">
    <div class="sd-title">{{ f.occasion | escape }}</div>
    <div class="sd-date"></div>
    <div class="sd-time"></div>
    <div class="sd-place">{{ f.place_name | escape }}</div>
    <div class="sd-coords"></div>
  </div>
  </div>
</div>
{% if f.title_bar == 'yes' %}<div class="title_bar"><img class="image" src="${icon}"><span class="title">That Moment</span>{% unless trmnl.plugin_settings.instance_name contains 'That Moment' %}<span class="instance">{{ trmnl.plugin_settings.instance_name | escape }}</span>{% endunless %}</div>{% endif %}
<script>StarDate.run();</script>
`);
fs.copyFileSync('src/settings.yml','plugin/settings.yml');
for(const f of fs.readdirSync('plugin')) console.log(f,fs.statSync('plugin/'+f).size);
