#version 300 es
precision highp float;
uniform float m[19];
uniform vec2 R;
out vec4 O;
// Anything that passes close by is stretched along the road: at half a metre or more per picture, small detail would flicker.
// m: 0 distance, 1 my place, 2 score, 3 crash, 5 bend, 6.. cars, 16 sideways speed, 18 time
float D, T, F, M, G, W; vec3 L, C[5];
float h(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
float fb(vec2 p) { return n(p) * .5 + n(p * 2.1 + 7.) * .27 + n(p * 4.3 + 3.) * .15 + n(p * 9. + 1.) * .08; }
float bx(vec3 p, vec3 b) { p = abs(p) - b; return length(max(p, 0.)) + min(max(p.x, max(p.y, p.z)), 0.); }
float sm(float a, float b, float k) { float e = max(k - abs(a - b), 0.) / k; return max(a, b) + e * e * k * .25; }
float bend(float z) { return m[5] * z * z * .0011; }

vec3 sky(vec3 d) {
  float y = max(d.y, 0.);
  float c = fb(d.xz / (y + .16) * .9 + vec2(T * .02, D * .002 + 20.));
  vec3 s = mix(vec3(.035, .05, .07), vec3(.24, .31, .36), smoothstep(.3, .75, c));
  s = mix(s, vec3(.36, .40, .40), exp(-y * 7.));
  float a = floor(T / 6. + .84), b = abs(d.x / d.z - .12 - .3 * h(vec2(a, 1)) - .22 * n(vec2(y * 13., a)) - .05 * n(vec2(y * 60., a)));
  return s + F * vec3(.6, .7, .85) * (c * .45 + .003 / (b + .002) * step(0., d.z));
}

// k: 0 our car, 1 traffic. Flat panels, rounded where they meet.
float car(vec3 p, float k) {
  p.x = abs(p.x);
  float s = 1. + k * .28; vec3 q = p; q.y /= s;
  float b = sm(q.y - .76, .2 - q.y, .04);
  b = sm(b, (q.y + .16 * q.z - .80) * .987, .08);
  b = sm(b, (q.z + .4 * q.y - 2.35) * .93, .1);
  b = sm(b, (.34 * (.62 - q.y) * step(q.y, .62) - q.z - .22 * q.y - 1.95) * .94, .06);
  b = sm(b, (q.x + .4 * (q.y - .55) - 1.) * .93, .06);
  b = sm(b, (q.x - .3 * (q.y - .55) - 1.) * .96, .04);
  float c = sm((q.y + .62 * q.z - 1.22) * .85, (q.y - .27 * q.z - 1.21) * .965, .1);
  c = max(sm(c, q.y - 1.13, .06), .62 - q.y);
  c = sm(c, (q.x + .75 * (q.y - .7) - .82) * .8, .08);
  b = -sm(-b, -c, .06);
  float w = length(vec2(abs(p.z + .02) - 1.36, p.y - .36));
  b = max(b, -max(max(w - .44, .62 - p.x), -p.z - 3.));
  if (k < .5) {
    b = min(b, bx(p - vec3(0, 1.1, -1.95), vec3(1., .015, .2)) - .01);
    b = min(b, bx(p - vec3(1., 1.08, -1.95), vec3(.012, .11, .24)));
    b = min(b, bx(p - vec3(.55, .93, -1.85), vec3(.015, .18, .1)));
  }
  float y = max(w - .36, abs(p.x - .9) - .16);
  W = y < b ? 1. : 0.;
  return min(b, y) * .85;
}

float map(vec3 p) {
  float d = 1e3, e, X = p.x - bend(p.z), Z = p.z + D;
  M = 0.;
  vec3 q = p - vec3(m[1] * 5.5, 0, 0);
  e = length(q) - 2.6; if (e < .4) { float a = m[16] * -3.; q.xz *= mat2(cos(a), sin(a), -sin(a), cos(a)); e = car(q, 0.); if (e < d) { L = q; G = W; M = 2.; } } d = min(d, e);
  for (int i = 0; i < 5; i++) { q = p - C[i]; e = length(q) - 2.9; if (e < .4) { e = car(q, 1.); if (e < d) { L = q; G = W; M = 6. + float(i); } } d = min(d, e); }
  // each group is skipped when even its nearest edge is farther than what we have
  if (abs(X + 17.) - 6. < d) {   // houses
  float id = floor(Z / 12.), H = 9. + 24. * h(vec2(id, 3)) * h(vec2(id, 8));
  float cz = mod(Z, 12.) - 6.;
  e = min(bx(vec3(X + 17., p.y - H * .5, cz), vec3(6, H * .5, 5.7)), max(6.15 - abs(cz), abs(X + 17.) - 6.));
  if (e < d) { d = e; M = 3.; L = vec3(X, p.y, Z); }
  }
  if (abs(X + 7.5) - 3.5 < d) {
  // palms, lamp posts, kerb, sea wall
  vec3 t = vec3(X + 7.9, p.y, mod(Z + 12., 24.) - 12.); t.x += sin(t.y * .35) * .3;
  e = max(length(t.xz) - .13 + p.y * .008, p.y - 6.2);
  t.y -= 6.2; float a = length(t) - 2.6;
  if (a < .3) { float g = atan(t.z, t.x) * 1.432, r = length(t.xz); g = (fract(g) - .5) / 1.432; a = max(max(abs(t.y - .55 * r + .26 * r * r) - .02, r * abs(sin(g)) - .24 * (1.05 - r / 2.5)), r - 2.5) * .6; }
  e = min(e, a); if (e < d) { d = e; M = 4.5; L = t; }
  vec3 l = vec3(X + 6.7, p.y, mod(Z, 24.) - 12.);
  e = min(max(length(l.xz) - .07, p.y - 7.), bx(l - vec3(1.2, 7, 0), vec3(1.25, .05, .07)));
  if (e < d) { d = e; M = 4.; }
  }
  e = min(max(p.y - .16, X + 6.2), bx(vec3(X - 6.9, p.y - .3, 0), vec3(.35, .4, 1e3)));
  if (e < d) { d = e; M = 5.; L = vec3(X, p.y, Z); }
  return d;
}
vec3 nor(vec3 p) { vec2 e = vec2(.004, -.004); return normalize(e.xyy * map(p + e.xyy) + e.yyx * map(p + e.yyx) + e.yxy * map(p + e.yxy) + e.xxx * map(p + e.xxx)); }
float hit(vec3 o, vec3 d, int k) {
  float far = d.y < 0. ? min(-o.y / d.y, 120.) : 120., t = .05;
  for (int i = 0; i < k; i++) { float s = map(o + d * t); if (s < .001 * t + .001) return t; t += s; if (t > far) break; }
  M = d.y < 0. && far < 120. ? 1. : 0.;
  return far;
}

// Colour of what a ray meets. N comes back as the normal, S as how much it mirrors.
vec3 look(vec3 o, vec3 d, int k, out vec3 p, out vec3 N, out float S, out float t) {
  t = hit(o, d, k); p = o + d * t; S = 0.; N = vec3(0, 1, 0);
  float mt = M; if (mt < .5) { S = -1.; return sky(d); }
  vec3 l = L, c, glow = vec3(0); float wheel = G;
  if (mt > 1.5) N = nor(p);
  float X = p.x - bend(p.z), Z = p.z + D, ao = 1.;
  if (mt < 1.5) {
    ao = .12 + .88 * smoothstep(0., .36, map(p + vec3(0, .12, 0)));
    float far = exp(-t * .04);
    if (X > 6.5) {                                             // sea
      vec2 q = vec2(X, Z - D * .7) * .16 + T * .2; float a = fb(q), b = fb(q + vec2(0, .12)), e = fb(q + vec2(.12, 0));
      N = normalize(vec3((a - e) * 3. * far, 1, (a - b) * 3. * far)); S = .75;
      c = vec3(.02, .05, .06) + smoothstep(.62, .8, a) * .35 * far;
    } else {
      float g = n(vec2(X * 9., Z * .25)) * .6 + n(vec2(X * 31., Z * .3)) * .4, u = abs(X), wet = smoothstep(.38, .62, n(vec2(X * .55, Z * .16)) * .7 + n(vec2(X * 2., Z * .35)) * .3);
      c = vec3(.055, .057, .06) * (.6 + g * .8);
      float line = smoothstep(.09, .05, abs(u - 5.6)) + smoothstep(.09, .05, abs(u - 1.85)) * smoothstep(.0, .3, abs(mod(Z, 12.) - 6.) - 3.);
      c = mix(c, vec3(.55), min(line, 1.) * .8);
      N = normalize(vec3((n(vec2(X * 2.5, Z * .3 + T * 2.)) - .5) * .05, 1, (n(vec2(X * 2.5 + 9., Z * .3 - T * 2.)) - .5) * .05));
      S = mix(.35, .85, wet);
    }
  } else if (mt < 2.5 || mt > 5.5) {                           // cars
    float ax = abs(l.x), s = mt < 2.5 ? 1. : 1.28, y = l.y / s, back = smoothstep(-1.7, -1.8, l.z);
    float id = mt < 2.5 ? 0. : fract(h(vec2(m[int(mt) * 2 - 5] * 99., 1)) * 7.);
    c = mt < 2.5 ? vec3(.30, .62, .02) : id < .33 ? vec3(.75, .42, .02) : id < .66 ? vec3(.55) : vec3(.42, .02, .02);
    S = .5; ao = .4 + .6 * smoothstep(0., .6, l.y);
    float cab = step(.80, y);
    if (cab > 0. && (N.y < .9 || (mt > 5. && l.z < -.2 && l.z > -1.3 && ax < .62)) && l.z > -1.75) { c = vec3(.006); S = 1.; }
    if (mt < 2.5 && cab > 0. && l.z < -.25 && l.z > -1.65 && ax < .46 + l.z * -.06) { float f = abs(fract(l.z * 4.) - .5); c = mix(vec3(.004), c * .5, smoothstep(.3, .36, f)); S = .3; }
    c *= 1. - .75 * smoothstep(.012, .004, abs(ax - .72)) * step(l.z, -.4) * step(.6, N.y);   // panel gap
    if (mt < 2.5 && l.z < -1.6 && y > .86) { c = vec3(.012); S = .5; }
    if (y < .3) { c = vec3(.015); S = .1; }
    if (back > .5 && y > .5 && y < .72) { c = vec3(.012); S = .3; }
    if (back > .5 && ax < .26 && y > .33 && y < .46) { c = vec3(.6); glow = vec3(.22); S = .1; }
    if (mt < 2.5 && back > .5) { float e = length(vec2(ax - .15, y - .61)); if (e < .075) glow = vec3(.2) * step(.05, e); }
    if (wheel > .5) { c = vec3(.028) * (.7 + .3 * step(.12, fract(ax * 14.))); S = .12; float r = length(vec2(abs(l.z + .02) - 1.36, l.y - .36)); if (r < .25 && ax > .95) { c = vec3(.25); S = .4; } }
    vec2 q = vec2(ax - .74, abs(y - .61)); float a = max(q.y - .008, abs(q.x + .1) - .13); a = min(a, max(abs(q.y - q.x * .45) - .010, abs(q.x - .1) - .1));
    glow += vec3(3.2, .12, .06) * back * (smoothstep(.012, 0., a) + .07 * exp(-max(a, 0.) * 16.));
  } else if (mt < 3.5) {                                       // houses
    float u = abs(N.x) > .5 ? l.z : l.x; vec2 w = vec2(u * .417, l.y * .33), i = floor(w), f = w - i; float id = floor(l.z / 12.), r = h(i + id * 7.);
    c = mix(vec3(.20, .17, .14), vec3(.13, .15, .16), h(vec2(id, 5))) * (.7 + .5 * n(vec2(u * .3, l.y * 1.5)));
    float pane = step(.2, f.x) * step(f.x, .8) * step(.25, f.y) * step(f.y, .8);
    if (abs(N.y) < .5) {
      if (l.y > 4.2) { c = mix(c, vec3(.02), pane); S = pane * .5; glow = pane * step(.62, r) * mix(vec3(1., .62, .25), vec3(.55, .8, .9), step(.9, r)) * (.35 + r * .5); }
      else {                                                   // shops: sign with letters, lit window with shelves, some shutters down
        float k = floor(u / 4.), v = fract(u / 4.) * 4., a = h(vec2(k, 9)), open = step(.35, h(vec2(k, 4)));
        vec3 sign = a < .3 ? vec3(1., .16, .08) : a < .55 ? vec3(.1, .9, .75) : a < .8 ? vec3(1., .6, .12) : vec3(.9, .95, 1.);
        float in4 = step(.25, v) * step(v, 3.75);
        if (l.y > 3.05) { float ch = step(.35, h(floor(vec2(u * 5., l.y * 7.)) + k)) * step(3.3, l.y) * step(l.y, 3.8) * step(.8, v) * step(v, 3.2); glow = sign * in4 * (.12 + 1.5 * ch) * open; c = vec3(.03); }
        else if (in4 > 0. && l.y > .2) {
          float shelf = h(floor(vec2(u * 1.5, l.y * 2.4))); c = vec3(.10) * (.7 + .3 * step(.3, fract(l.y * 6.)));
          if (open > 0.) { c = vec3(.02); S = .4; glow = mix(vec3(1., .74, .42), sign, .25) * (.2 + .3 * shelf * shelf) * (.5 + .22 * l.y) * step(.06, abs(v - 2.)); }
        }
      }
    }
  } else if (mt > 4.2 && mt < 4.8) c = l.y > -.4 ? vec3(.03, .075, .025) : vec3(.10, .08, .06) * (.6 + .4 * step(.2, fract(l.y * 4.)));
  else c = mt < 4.5 ? vec3(.05) : vec3(.17, .17, .165) * (.6 + .6 * n(vec2(l.z * .3, (l.x + l.y) * 6.)));
  // light: sky from above, the nearest street lamp, our headlights, red from our tail lamps
  vec3 e = (vec3(.34, .42, .48) + F * .9) * (.35 + .65 * N.y) * 1.3;
  vec3 v = vec3(-4.3 + bend(p.z), 6.8, p.z + 12. - mod(Z, 24.)) - p; float r = dot(v, v);
  e += vec3(1., .62, .28) * 55. * max(dot(N, v / sqrt(r)), 0.) / (r + 6.);
  float x = p.x - m[1] * 5.5; if (p.z > 2.) e += vec3(.9, .95, 1.) * 5. * exp(-pow(x / (1. + p.z * .1), 2.)) * smoothstep(2., 6., p.z) * exp(-p.z * .045);
  if (mt < 1.5) glow += vec3(.03, .002, .001) * exp(-x * x * .5 - pow(p.z + 3.2, 2.) * .5);
  return c * e * ao + glow;
}

// score, seven bars a digit
float num(vec2 p) {
  int v = int(m[2]), F[10] = int[](119, 36, 93, 109, 46, 107, 123, 37, 127, 111); float a = 0.; p.x -= v > 99 ? .16 : v > 9 ? .08 : 0.;
  for (int k = 0; k < 3; k++) { for (int b = 0; b < 7; b++) if ((F[v % 10] >> b & 1) > 0) { float y = float(b / 3) - 1.; vec2 q = p + (b % 3 == 0 ? vec2(0, y * .1) : vec2(b % 3 == 1 ? .05 : -.05, y * .1 + .05)); q = abs(q) - (b % 3 == 0 ? vec2(.045, 0) : vec2(0, .045)); a = max(a, smoothstep(.016, .010, length(max(q, 0.)))); } v /= 10; if (v < 1) break; p.x += .16; }
  return a;
}
void main() {
  for (int i = 0; i < 5; i++) { float z = m[6 + i * 2] * 6.; C[i] = vec3(m[7 + i * 2] * 5.5 + bend(z), 0, z); }
  D = m[0] * 6.; T = m[18] / 60.; float s = mod(T + 5., 6.); F = s < .08 ? s / .08 : pow(max(1. - (s - .08) / .75, 0.), 2.);
  // a tiny shift each picture: the page mixes in the one before, which smooths every edge
  vec2 u = ((gl_FragCoord.xy + vec2(h(vec2(T, 1)), h(vec2(T, 2))) - .5) * 2. - R) / R.x;
  float X = m[1] * 5.5;
  vec3 o = vec3(X * .82 + (m[3] > 0. ? sin(m[3] * 1.3) * exp(-m[3] * .12) * .35 : 0.), 1.95, -7.4), d = normalize(vec3(u.x * .46 + X * .012, u.y * .46 - .02, 1.)), p, N, q, K; float S, t, a, b;
  vec3 c = look(o, d, 70, p, N, S, t); M = S < 0. || N.y > .98 && p.y < .01 ? 1. : 2.;
  float fog = S < 0. ? 0. : 1. - exp(-t * .0085);
  float f = S * ((M > 1.5 ? .12 : .05) + .9 * pow(1. - max(dot(-d, N), 0.), 4.));
  if (f > .025) { vec3 r = reflect(d, N); vec3 z = look(p + N * .02, r, 26, q, K, a, b); c += min(z, vec3(3.)) * f; }
  c = mix(c, vec3(.30, .35, .36) + F * .12, fog);
  for (int i = 0; i < 6; i++) { float z = 12. - mod(D, 24.) + float(i) * 24.; vec3 l = vec3(-4.3 + bend(z), 6.85, z) - o; float k = dot(l, d); if (k > 0. && k < t + 1.) { float r = length(l - d * k); c += vec3(1., .66, .32) * (.05 / (r * r + .02) + .02 / (r + .2)); } }
  // rain
  for (int i = 1; i < 4; i++) { float k = float(i); vec2 r = vec2(u.x + u.y * .1, u.y) * vec2(9., 1.1) * (1. + k * .7); r.y += T * (7. - k); vec2 g = vec2(floor(r.x), 0); r.y += h(g + k) * 9.; g.y = floor(r.y); float z = h(g + k * 9.); r = fract(r) - vec2(.2 + z * .6, .5); c += step(.6, z) * smoothstep(.035, 0., abs(r.x)) * smoothstep(.22, 0., abs(r.y)) * .10; }
  if (m[3] > 0.) c = mix(c, vec3(1), exp(-m[3] * .25) * .5);
  c *= 1.25; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  c = pow(c, vec3(1. / 2.2)) * (1. - .16 * dot(u, u) * .4); if (m[3] > 0.) c *= .55;
  c = mix(c, vec3(1), num((u - vec2(0, R.y / R.x - .42)) / (m[3] > 0. ? 1.5 : 1.)) * .92);
  O = vec4(c + (h(gl_FragCoord.xy + T) - .5) * .02, 1);
}
