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
const shared=`{% comment %} That Moment: Star Map. Time zones: @photostructure/tz-lookup, CC0.
Star and constellation data: d3-celestial, https://github.com/ofrohn/d3-celestial, under this license:

${fs.readFileSync('data/LICENSE-d3-celestial.txt','utf8').trim()}
{% endcomment %}
{% raw %}<style>${css}</style>
<script>${tz}</script>
<script>${js}</script>{% endraw %}
`;
fs.writeFileSync('plugin/shared.liquid',shared);
const icon="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28"><circle cx="14" cy="14" r="13"/><path d="M14 4l2.6 7.4L24 14l-7.4 2.6L14 24l-2.6-7.4L4 14l7.4-2.6z" fill="#fff"/></svg>');
// Framework text classes for each layout: title, date, details
const text={
 full:['title title--large lg:title--xxlarge portrait:title--xlarge lg:portrait:title--xxlarge','label label--large lg:label--xxlarge','label lg:label--xlarge'],
 half_horizontal:['title title--large lg:title--xxlarge','label label--large lg:label--xxlarge','label lg:label--xlarge'],
 half_vertical:['title title--large lg:title--xlarge','label label--large portrait:label--base lg:label--xlarge lg:portrait:label--xlarge','label lg:label--large'],
 quadrant:['title title--small lg:title--large','label label--small lg:label--large','label label--small lg:label--base'],
};
for(const [l,size] of [['full',464],['half_horizontal',226],['half_vertical',350],['quadrant',226]]){
 const [t,d,m]=text[l];
 fs.writeFileSync(`plugin/${l}.liquid`,`{% assign f = trmnl.plugin_settings.custom_fields_values %}
{% if f.background == 'night' %}{% assign bg = 'bg--black' %}{% assign fg = 'text--white' %}{% else %}{% assign bg = 'bg--white' %}{% assign fg = 'text--black' %}{% endif %}
<div class="layout sd sd-${l} {{ bg }}" data-date="{{ f.special_date | escape }}" data-time="{{ f.special_time | escape }}" data-location="{{ f.location | escape }}" data-background="{{ f.background | escape }}" data-ink="{{ f.ink | escape }}" data-locale="{{ trmnl.user.locale | escape }}" data-size="${size}">
  <div class="sd-in">
    <div class="sd-chart"></div>
    <div class="sd-text flex flex--col gap--xsmall">
      <span class="sd-title ${t} {{ fg }}">{{ f.occasion | escape }}</span>
      <span class="sd-date ${d} {{ fg }}"></span>
      <span class="sd-time ${m} {{ fg }}"></span>
      <span class="sd-place ${m} {{ fg }}">{{ f.place_name | escape }}</span>
      <span class="sd-coords ${m} {{ fg }}${l=='quadrant'?' hidden lg:block':l=='half_vertical'?' hidden portrait:block lg:block':''}"></span>
    </div>
  </div>
</div>
{% unless f.title_bar == false or f.title_bar == 'false' %}<div class="title_bar"><img class="image" src="${icon}"><span class="title">That Moment</span>{% unless trmnl.plugin_settings.instance_name contains 'That Moment' %}<span class="instance">{{ trmnl.plugin_settings.instance_name | escape }}</span>{% endunless %}</div>{% endunless %}
<script>StarDate.run();</script>
`);
}
fs.copyFileSync('src/settings.yml','plugin/settings.yml');
for(const f of fs.readdirSync('plugin')) console.log(f,fs.statSync('plugin/'+f).size);
