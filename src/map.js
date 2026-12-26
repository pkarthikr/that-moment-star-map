(function () {
  if (window.StarDate) return;
  var A = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_";
  var STARS = "@STARS@", LINES = "@LINES@";
  var D = Math.PI / 180, sin = Math.sin, cos = Math.cos, atan2 = Math.atan2, sqrt = Math.sqrt;
  function n2(s, i) { return A.indexOf(s[i]) * 64 + A.indexOf(s[i + 1]); }
  function raOf(v) { return v * 360 / 4096; }
  function decOf(v) { return v * 180 / 4095 - 90; }
  function norm(x) { return ((x % 360) + 360) % 360; }

  // ---- time: local wall clock at the place -> UTC, using historical zone rules
  function offsetMs(utc, zone) {
    var o = {};
    new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric", era: "short" })
      .formatToParts(new Date(utc)).forEach(function (p) { o[p.type] = p.value; });
    return Date.UTC(+o.year, o.month - 1, +o.day, +o.hour, +o.minute, +o.second) - utc;
  }
  function toUTC(d, t, lat, lon) {
    var wall = Date.UTC(d[0], d[1] - 1, d[2], t[0], t[1]), zone;
    try {
      zone = tzlookup(lat, lon);
      var u = wall - offsetMs(wall, zone);
      return wall - offsetMs(u, zone);
    } catch (e) { return wall - Math.round(lon / 15) * 36e5; }
  }
  function parseTime(s) {
    var m = /(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap]m)?/i.exec(s || "");
    if (!m) return [21, 0];
    var h = +m[1];
    if (m[3]) h = h % 12 + (/p/i.test(m[3]) ? 12 : 0);
    return [h, +m[2]];
  }

  // ---- low-precision ephemeris (after P. Schlyter); d = days since 1999-12-31 0h UT
  function kepler(M, e) {
    var E = M + e * sin(M) * (1 + e * cos(M));
    for (var i = 0; i < 6; i++) E -= (E - e * sin(E) - M) / (1 - e * cos(E));
    return E;
  }
  function orbit(N, i, w, a, e, M) {
    N *= D; i *= D; w *= D;
    var E = kepler(norm(M) * D, e), x = a * (cos(E) - e), y = a * sqrt(1 - e * e) * sin(E);
    var v = atan2(y, x) + w, r = sqrt(x * x + y * y);
    return [r * (cos(N) * cos(v) - sin(N) * sin(v) * cos(i)), r * (sin(N) * cos(v) + cos(N) * sin(v) * cos(i)), r * sin(v) * sin(i)];
  }
  function toEq(p, d) {
    var o = (23.4393 - 3.563e-7 * d) * D, y = p[1] * cos(o) - p[2] * sin(o), z = p[1] * sin(o) + p[2] * cos(o);
    return [norm(atan2(y, p[0]) / D), atan2(z, sqrt(p[0] * p[0] + y * y)) / D];
  }
  function bodies(d) {
    var ws = 282.9404 + 4.70935e-5 * d, Ms = 356.047 + 0.9856002585 * d;
    var sun = orbit(0, 0, ws, 1, 0.016709 - 1.151e-9 * d, Ms);
    var out = { Sun: toEq(sun, d) };
    var Mj = (19.895 + 0.0830853001 * d) * D, Mt = (316.967 + 0.0334442282 * d) * D;
    var P = {
      Mercury: [48.3313 + 3.24587e-5 * d, 7.0047, 29.1241 + 1.01444e-5 * d, 0.387098, 0.205635, 168.6562 + 4.0923344368 * d],
      Venus: [76.6799 + 2.4659e-5 * d, 3.3946, 54.891 + 1.38374e-5 * d, 0.72333, 0.006773, 48.0052 + 1.6021302244 * d],
      Mars: [49.5574 + 2.11081e-5 * d, 1.8497, 286.5016 + 2.92961e-5 * d, 1.523688, 0.093405, 18.6021 + 0.5240207766 * d],
      Jupiter: [100.4542 + 2.76854e-5 * d, 1.303, 273.8777 + 1.64505e-5 * d, 5.20256, 0.048498, 19.895 + 0.0830853001 * d],
      Saturn: [113.6634 + 2.3898e-5 * d, 2.4886, 339.3939 + 2.97661e-5 * d, 9.55475, 0.055546, 316.967 + 0.0334442282 * d]
    };
    for (var k in P) {
      var p = orbit.apply(null, P[k]), dl = 0;
      if (k == "Jupiter") dl = -0.332 * sin(2 * Mj - 5 * Mt - 67.6 * D) - 0.056 * sin(2 * Mj - 2 * Mt + 21 * D) + 0.042 * sin(3 * Mj - 5 * Mt + 21 * D);
      if (k == "Saturn") dl = 0.812 * sin(2 * Mj - 5 * Mt - 67.6 * D) - 0.229 * cos(2 * Mj - 4 * Mt - 2 * D) + 0.119 * sin(Mj - 2 * Mt - 3 * D);
      var c = cos(dl * D), s = sin(dl * D);
      out[k] = toEq([p[0] * c - p[1] * s + sun[0], p[0] * s + p[1] * c + sun[1], p[2]], d);
    }
    var Nm = 125.1228 - 0.0529538083 * d, wm = 318.0634 + 0.1643573223 * d, Mm = 115.3654 + 13.0649929509 * d;
    var m = orbit(Nm, 5.1454, wm, 60.2666, 0.0549, Mm);
    var Lm = Nm + wm + Mm, Dm = (Lm - ws - Ms) * D, F = (Lm - Nm) * D; Mm *= D; var S = Ms * D;
    var lon = atan2(m[1], m[0]) / D - 1.274 * sin(Mm - 2 * Dm) + 0.658 * sin(2 * Dm) - 0.186 * sin(S) - 0.059 * sin(2 * Mm - 2 * Dm) - 0.057 * sin(Mm - 2 * Dm + S) + 0.053 * sin(Mm + 2 * Dm) + 0.046 * sin(2 * Dm - S) + 0.041 * sin(Mm - S) - 0.035 * sin(Dm) - 0.031 * sin(Mm + S);
    var lat = atan2(m[2], sqrt(m[0] * m[0] + m[1] * m[1])) / D - 0.173 * sin(F - 2 * Dm) - 0.055 * sin(Mm - F - 2 * Dm) - 0.046 * sin(Mm + F - 2 * Dm) + 0.033 * sin(F + 2 * Dm) + 0.017 * sin(2 * Mm + F);
    out.Moon = toEq([cos(lon * D) * cos(lat * D), sin(lon * D) * cos(lat * D), sin(lat * D)], d);
    return out;
  }

  function sky(utc, lat, lon) {
    var jd = utc / 864e5 + 2440587.5, lst = 280.46061837 + 360.98564736629 * (jd - 2451545) + lon;
    var sl = sin(lat * D), cl = cos(lat * D);
    // -> [altitude, azimuth from north through east], degrees
    function altaz(ra, dec) {
      var H = (lst - ra) * D, sd = sin(dec * D), cd = cos(dec * D);
      return [Math.asin(Math.max(-1, Math.min(1, sd * sl + cd * cl * cos(H)))) / D, norm(atan2(-cd * sin(H), sd * cl - cd * sl * cos(H)) / D)];
    }
    // catalog positions are J2000: precess to the date
    var T = (jd - 2451545) / 36525, m = 1.2812 * T, n = 0.5567 * T;
    function star(ra, dec) {
      var c = Math.max(-80, Math.min(80, dec));
      return altaz(ra + m + n * sin(ra * D) * Math.tan(c * D), dec + n * cos(ra * D));
    }
    var b = bodies(jd - 2451543.5), o = {};
    for (var k in b) o[k] = altaz(b[k][0], b[k][1]);
    o.Moon[0] -= 0.95 * cos(o.Moon[0] * D); // parallax
    return { star: star, bodies: o };
  }

  // ---- drawing
  function f(x) { return Math.round(x * 10) / 10; }
  function chart(utc, lat, lon, size, mono, night) {
    var s = sky(utc, lat, lon), C = size / 2, k = Math.max(0.62, Math.min(3, size / 448));
    var rim = Math.round(15 * Math.max(0.8, k)), R = C - rim - 2;
    var gray = mono == "gray", RED = gray ? "#999" : mono ? "#fff" : "#f00", YEL = mono ? "#fff" : "#ff0", ink = night ? "#fff" : "#000";
    function xy(h) { // stereographic, as seen looking up: north at top, east at left
      var r = R * Math.tan((90 - h[0]) / 2 * D);
      return [C - r * sin(h[1] * D), C - r * cos(h[1] * D)];
    }
    var id = "sd" + Math.random().toString(36).slice(2), g = [], i, j;
    g.push('<defs><clipPath id="' + id + '"><circle cx="' + C + '" cy="' + C + '" r="' + (R - 2) + '"/></clipPath></defs>');
    g.push('<circle cx="' + C + '" cy="' + C + '" r="' + R + '" fill="#000"' + (night ? ' stroke="#fff" stroke-width="2"' : "") + "/>");
    g.push('<g clip-path="url(#' + id + ')">');
    var path = "";
    LINES.split(".").forEach(function (l) {
      var pa = null, pb;
      for (j = 0; j < l.length; j += 4) {
        pb = s.star(raOf(n2(l, j)), decOf(n2(l, j + 2)));
        if (pa && (pa[0] > 0 || pb[0] > 0) && pa[0] > -60 && pb[0] > -60) {
          var a = xy(pa), b = xy(pb), dx = b[0] - a[0], dy = b[1] - a[1], q = sqrt(dx * dx + dy * dy), gap = 3 * k;
          if (q > gap * 2.2) path += "M" + f(a[0] + dx / q * gap) + " " + f(a[1] + dy / q * gap) + "L" + f(b[0] - dx / q * gap) + " " + f(b[1] - dy / q * gap);
        }
        pa = pb;
      }
    });
    g.push('<path d="' + path + '" fill="none" stroke="' + RED + '" stroke-width="' + (k > 1.3 ? 2 : 1) + '"' + (mono && !gray ? ' stroke-dasharray="1 3"' : "") + ' shape-rendering="crispEdges"/>');
    var lim = k < 0.8 ? 4.3 : 9;
    for (i = 0; i < STARS.length; i += 5) {
      var mag = A.indexOf(STARS[i + 4]) / 9 - 1.5;
      if (mag > lim) break;
      var h = s.star(raOf(n2(STARS, i)), decOf(n2(STARS, i + 2)));
      if (h[0] < 0.5) continue;
      var p = xy(h), r = k * Math.max(0.5, 3.9 - 0.78 * (mag + 0.6));
      if (r < 1.7) { var w = Math.max(1, Math.round(r * 1.7)); g.push('<rect x="' + Math.round(p[0] - w / 2) + '" y="' + Math.round(p[1] - w / 2) + '" width="' + w + '" height="' + w + '" fill="#fff"/>'); }
      else g.push('<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="' + f(r) + '" fill="#fff"/>');
    }
    var fs = Math.max(11, Math.round(12 * k)), marks = [], names = [];
    function label(p, r, t) { marks.push([p[0] - r, p[1] - r, 2 * r, 2 * r]); names.push([p, r, t]); }
    function clash(a, b) { return a[0] < b[0] + b[2] && b[0] < a[0] + a[2] && a[1] < b[1] + b[3] && b[1] < a[1] + a[3]; }
    // names go on last, Sun and Moon first; one with no free spot nearby is left off
    function drawNames() {
      if (k < 0.8) return;
      names.reverse().forEach(function (n) {
        var x = n[0][0], y = n[0][1], r = n[1], w = n[2].length * fs * 0.6 + 2, h = fs, e = r + 4;
        [[x + e, y - h / 2], [x - e - w, y - h / 2], [x - w / 2, y + e], [x - w / 2, y - e - h], [x + e, y + r], [x - e - w, y + r], [x + e, y - r - h], [x - e - w, y - r - h]].some(function (c) {
          var box = [c[0], c[1], w, h];
          var inside = [0, w].every(function (d) { return Math.hypot(c[0] + d - C, c[1] + h / 2 - C) < R - 8; });
          if (!inside || marks.some(function (m) { return clash(m, box); })) return false;
          marks.push(box);
          g.push('<text x="' + f(c[0] + w / 2) + '" y="' + f(c[1] + fs * 0.85) + '" text-anchor="middle" font-size="' + fs + '" font-weight="700" fill="' + YEL + '" stroke="#000" stroke-width="3" paint-order="stroke">' + n[2] + "</text>");
          return true;
        });
      });
    }
    ["Mercury", "Venus", "Mars", "Jupiter", "Saturn"].forEach(function (n) {
      var h = s.bodies[n]; if (h[0] < 1) return;
      var p = xy(h), r = (n == "Venus" || n == "Jupiter" ? 5 : 4) * k;
      g.push('<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="' + f(r) + '" fill="' + YEL + '" stroke="#000" stroke-width="2"/>');
      label(p, r, n);
    });
    var mh = s.bodies.Moon, sh = s.bodies.Sun;
    if (sh[0] > 0) {
      var sp = xy(sh), sr = 8 * k, rays = "";
      for (i = 0; i < 8; i++) { var q = i * 45 * D; rays += "M" + f(cos(q) * (sr + 3 * k)) + " " + f(sin(q) * (sr + 3 * k)) + "L" + f(cos(q) * (sr + 7 * k)) + " " + f(sin(q) * (sr + 7 * k)); }
      g.push('<g transform="translate(' + f(sp[0]) + " " + f(sp[1]) + ')"><circle r="' + f(sr + 8 * k) + '" fill="#000"/><circle r="' + f(sr) + '" fill="' + YEL + '"/><path d="' + rays + '" stroke="' + YEL + '" stroke-width="2"/></g>');
      label(sp, sr + 7 * k, "Sun");
    }
    if (mh[0] > 0) {
      var a1 = mh[0] * D, a2 = sh[0] * D, dz = (sh[1] - mh[1]) * D, mp = xy(mh), mr = 10 * k;
      var el = Math.acos(Math.max(-1, Math.min(1, sin(a1) * sin(a2) + cos(a1) * cos(a2) * cos(dz))));
      // direction of the sun on the sky, then on the chart
      var up = cos(a1) * sin(a2) - sin(a1) * cos(a2) * cos(dz), side = cos(a2) * sin(dz), q2 = sqrt(up * up + side * side) || 1;
      var t = xy([mh[0] + up / q2 * 0.5, mh[1] + side / q2 * 0.5 / Math.max(0.02, cos(a1))]);
      var rot = atan2(t[1] - mp[1], t[0] - mp[0]) / D, c = cos(el); // c>0 crescent, c<0 gibbous
      g.push('<g transform="translate(' + f(mp[0]) + " " + f(mp[1]) + ") rotate(" + f(rot) + ')"><circle r="' + f(mr + 2) + '" fill="#000"/><circle r="' + f(mr) + '" fill="#000" stroke="' + YEL + '" stroke-width="1"/>' +
        '<path d="M0 ' + -mr + "A" + mr + " " + mr + " 0 0 1 0 " + mr + "A" + f(Math.abs(c) * mr) + " " + mr + " 0 0 " + (c > 0 ? 0 : 1) + " 0 " + -mr + '" fill="' + YEL + '"/></g>');
      label(mp, mr, "Moon");
    }
    drawNames();
    g.push("</g>");
    [["N", 0, -1], ["E", -1, 0], ["S", 0, 1], ["W", 1, 0]].forEach(function (c) {
      var z = R + rim * 0.55;
      g.push('<text x="' + f(C + c[1] * z) + '" y="' + f(C + c[2] * z + fs * 0.36) + '" text-anchor="middle" font-size="' + fs + '" font-weight="700" fill="' + ink + '">' + c[0] + "</text>");
    });
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + " " + size + '">' + g.join("") + "</svg>";
  }

  // false: red and yellow; true: black and white; "gray": white with gray lines
  function inkFor(el, choice) {
    if (choice == "color") return false;
    if (choice == "mono") return true;
    var c = (el.closest(".screen") || {}).className || "";
    if (/screen--color/.test(c)) return false;
    return /screen--(2|4)bit/.test(c) ? "gray" : /screen--(grayscale|1bit)/.test(c);
  }

  function render(el) {
    var v = el.dataset, sel = function (c) { return el.querySelector(".sd-" + c); };
    var dm = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v.date || ""), ll = (v.location || "").split(",").map(parseFloat);
    if (!dm || !(Math.abs(ll[0]) <= 90) || !(Math.abs(ll[1]) <= 180)) {
      el.classList.add("sd--empty");
      sel("title").textContent = !dm ? "Pick a date" : "Pick a location";
      sel("date").textContent = "Open this plugin\u2019s settings to finish setting up your star map.";
      return;
    }
    var d = [+dm[1], +dm[2], +dm[3]], t = parseTime(v.time), box = sel("chart");
    var size = Math.floor(Math.min(box.clientWidth, box.clientHeight)) || +v.size;
    // redraw if the space for the map changes, as when the markup editor switches device
    box.sdSize = size;
    if (!box.sdWatch && window.ResizeObserver) {
      box.sdWatch = new ResizeObserver(function () {
        if (Math.abs(Math.floor(Math.min(box.clientWidth, box.clientHeight)) - box.sdSize) > 1) render(el);
      });
      box.sdWatch.observe(box);
    }
    box.innerHTML = chart(toUTC(d, t, ll[0], ll[1]), ll[0], ll[1], size, inkFor(el, v.ink), v.background == "night");
    var face = new Date(Date.UTC(d[0], d[1] - 1, d[2], t[0], t[1])), loc = v.locale || "en-US";
    function fmt(o) { o.timeZone = "UTC"; try { return face.toLocaleString(loc, o); } catch (e) { return face.toLocaleString("en-US", o); } }
    sel("date").textContent = fmt({ year: "numeric", month: "long", day: "numeric" });
    sel("time").textContent = fmt({ hour: "numeric", minute: "2-digit" });
    sel("coords").textContent = Math.abs(ll[0]).toFixed(2) + "\u00b0 " + (ll[0] < 0 ? "S" : "N") + ", " + Math.abs(ll[1]).toFixed(2) + "\u00b0 " + (ll[1] < 0 ? "W" : "E");
  }
  function run() { [].forEach.call(document.querySelectorAll(".sd"), render); }
  window.StarDate = { run: run, _sky: sky, _toUTC: toUTC };
  document.addEventListener("DOMContentLoaded", run);
})();
