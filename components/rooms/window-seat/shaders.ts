/**
 * Two passes. WORLD paints the land in metres: a side-on camera, so a pixel at depth z shows track distance
 * dist + u*z, which gives parallax for free. GLASS looks at that picture through the window.
 * Every smoothstep has rising edges; reverse fades are written 1.0 - smoothstep(lo, hi, x).
 */
export const FULL = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position=vec4(p*2.0-1.0,0.0,1.0); }`;

const COMMON = `#version 300 es
precision highp float; precision highp int;
float hash(float n, float k){ uint x=uint(int(n))*1597334677u ^ uint(int(k))*3812015801u; x=(x^(x>>16u))*2246822519u; x^=x>>13u; return float(x&0xffffffu)/16777216.0; }
float hash2(vec2 p){ uvec2 q=uvec2(ivec2(floor(p))); uint x=(q.x*1597334677u)^(q.y*3812015801u); x=(x^(x>>16u))*2246822519u; return float(x>>8u)/16777216.0; }
float noise(float x, float k){ float i=floor(x), f=x-i; f=f*f*(3.0-2.0*f); return mix(hash(i,k), hash(i+1.0,k), f); }
float noise2(vec2 p){ vec2 i=floor(p), f=p-i; f=f*f*(3.0-2.0*f); return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x), mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x), f.y); }
`;

export const WORLD = COMMON + `
uniform vec2 res;
uniform float dist, speed, time, horizon, drop, flash, snowCover, rare;
uniform vec4 wx; // cloud, rain, snow, fog
uniform vec3 top, horizonCol, haze, meadow, crop, shade, sunCol, orb; // orb: x, y, isDay
uniform float night;
uniform vec2 tunnel, station;
uniform vec3 pass; // head relative to the camera in metres, length, drawing flag
uniform sampler2D line, sign, ink;
out vec4 outColor;

float px; // one pixel in window heights
const vec3 WINDOW = vec3(1.0, 0.72, 0.38);

vec4 region(float x, float row){ return texture(line, vec2((x/64.0+0.5)/512.0, row)); }
float fill(float d, float w){ return 1.0 - smoothstep(-1.0, 1.0, d/max(w, 1e-4)); }
vec3 air(vec3 c, float z){ float k = 1.0 - exp(-z/mix(3400.0, 130.0, wx.w)); return mix(c, haze, k*0.93); }
vec3 lit(vec3 c){ return c + flash*vec3(0.12,0.13,0.18); }

vec3 sky(vec2 p){
  float h = max(p.y, 0.0);
  vec3 c = mix(horizonCol, top, smoothstep(0.0, 0.55, h + 0.025*noise2(p*vec2(5.0,26.0))));
  // brush bands
  c *= 0.985 + 0.03*noise2(vec2(p.x*3.0+dist*0.0002, p.y*60.0));
  vec2 o = vec2((orb.x-0.5)*res.x/res.y, 1.0-orb.y-horizon);
  float d = length(p-o), clear = 1.0 - wx.x*0.85;
  if (orb.z > 0.5) {
    c += sunCol*(0.35*exp(-d*7.0) + 0.12*exp(-d*2.0))*clear;
    c = mix(c, mix(sunCol, vec3(1.0,0.95,0.8), 0.6), fill(d-0.052, px*1.5)*clear);
  } else {
    float bite = length(p-o-vec2(0.02,0.012));
    c += sunCol*0.12*exp(-d*9.0)*clear;
    c = mix(c, vec3(0.96,0.94,0.86), fill(d-0.038, px*1.5)*(1.0-fill(bite-0.033, px*1.5))*clear);
  }
  float starry = night*(1.0-wx.x)*smoothstep(0.03, 0.3, h);
  if (starry > 0.01) {
    vec2 g = (p + vec2(dist*0.000004,0.0))*90.0; float s = hash2(g);
    if (s > 0.965) c += vec3(1.0,0.96,0.9)*starry*(0.6+0.4*sin(time*2.0+s*400.0))*fill(length(fract(g)-0.5)-0.16*(s-0.965)*30.0, px*90.0);
  }
  if (rare > 0.0 && night > 0.5) { // after five minutes: the northern lights
    float a = noise(p.x*3.0 + time*0.08, 7.0)*0.6 + noise(p.x*9.0 - time*0.13, 8.0)*0.4;
    float base = 0.17 + 0.13*a, curtain = smoothstep(base-0.015, base+0.01, p.y)*exp(-max(p.y-base,0.0)*7.0);
    c += mix(vec3(0.1,0.85,0.55), vec3(0.5,0.2,0.8), smoothstep(0.05,0.3,p.y-base))*curtain*(0.5+0.5*noise(p.x*60.0+time*0.3,9.0))*rare*(1.0-wx.x)*0.9;
  }
  // clouds: flat gouache banks, lit from the sun's side
  vec2 q = vec2(p.x*1.7 + dist*0.00012 + time*0.004, p.y*6.5);
  float n = noise2(q)*0.6 + noise2(q*2.3+9.0)*0.28 + noise2(q*6.0)*0.12;
  float cover = mix(0.72, 0.18, wx.x);
  float m = smoothstep(cover, cover+0.09, n)*smoothstep(0.02, 0.16, p.y);
  float under = smoothstep(cover+0.02, cover+0.2, noise2(q+vec2(0.0,0.45))*0.6+noise2((q+vec2(0.0,0.45))*2.3+9.0)*0.4);
  vec3 cl = mix(mix(horizonCol, vec3(1.0), 0.45*(1.0-night)), mix(top, shade, 0.5), under*0.55 + wx.x*0.35);
  c = mix(c, lit(cl), m*0.92);
  c = mix(c, haze*(0.9 - 0.25*wx.y), wx.x*0.45);
  if (flash > 0.0) {
    float fx = (hash(floor(time*0.7), 3.0)-0.5)*1.2;
    float bolt = abs(p.x - fx - (noise(p.y*14.0, floor(time*0.7))-0.5)*0.16 - (noise(p.y*60.0, 5.0)-0.5)*0.02);
    c += vec3(0.75,0.8,1.0)*flash*(0.5*exp(-abs(p.x-fx)*3.0) + fill(bolt-0.0025, px)*step(0.04,p.y)*1.2);
  }
  return c;
}

/* A ridge of flat facets: one light face, one shaded face. */
void ridge(inout vec3 c, vec2 p, float z, float scale, float base, float amp, float k, vec3 col){
  float X = dist + p.x*z, Y = 3.5 + drop + p.y*z;
  if (Y < 0.0 || Y > base+amp*1.15) return;
  float s = X/scale;
  float h = base + amp*(noise(s,k)*0.65 + noise(s*2.7,k+1.0)*0.28 + noise(s*9.0,k+2.0)*0.07);
  float a = fill(Y-h, px*z*1.5);
  if (a <= 0.0) return;
  float slope = noise(s+0.18 + (h-Y)/(amp+1.0)*0.25, k) - noise(s + (h-Y)/(amp+1.0)*0.25, k);
  float toSun = orb.x < 0.5 ? -1.0 : 1.0;
  vec3 cc = mix(col, mix(col, shade, 0.6), smoothstep(-0.02, 0.02, -slope*toSun));
  if (amp > 250.0) { // snow line
    float cap = smoothstep(-6.0, 6.0, Y - (base+amp*0.55) - 60.0*noise(X/60.0,4.0));
    cc = mix(cc, mix(vec3(0.93,0.94,0.96), horizonCol, 0.35+0.4*night), cap);
  }
  cc = mix(cc, vec3(0.86,0.89,0.94)*(1.0-0.65*night), snowCover*0.6);
  cc *= 0.95 + 0.1*noise2(vec2(X/(scale*0.05), Y/(amp*0.04+1.0)));
  c = mix(c, lit(air(cc, z*0.55)), a);
}

void city(inout vec3 c, vec2 p, float z, float w, float k){
  float X = dist + p.x*z, Y = 3.5 + drop + p.y*z;
  if (Y < 0.0 || Y > 190.0) return;
  float i = floor(X/w), f = fract(X/w);
  float amt = region((i+0.5)*w, 0.25).a;
  if (amt < 0.05) return;
  float r = hash(i,k);
  float h = (14.0 + r*r*r*150.0)*amt;
  if (r > 0.9) h *= 1.0 - 0.3*step(0.5, f);
  float wide = 0.62 + 0.36*hash(i,k+1.0);
  float a = fill(Y-h, px*z) * fill(abs(f-0.5)*w - wide*w*0.5, px*z);
  if (a <= 0.0) return;
  vec3 col = mix(mix(shade, horizonCol, 0.25+0.3*hash(i,k+2.0)), crop, 0.2*hash(i,k+3.0));
  col = mix(col, col*1.25, step(0.62, f));
  vec2 g = vec2(f*w/3.4, Y/4.2);
  float win = step(0.3, fract(g.x))*step(0.35, fract(g.y));
  float on = step(0.62 - 0.1*hash(i,k), hash2(floor(g)+vec2(i*31.0, k)));
  vec3 body = air(col, z);
  body = mix(body, WINDOW, win*on*smoothstep(0.2, 0.7, night)*(1.0-wx.w*0.5)*0.95);
  c = mix(c, lit(body), a);
}

/* Cottages, and one church to a village. */
void village(inout vec3 c, vec2 p, float z, float w, float k){
  float X = dist + p.x*z, Y = 3.5 + drop + p.y*z;
  if (Y < 0.0 || Y > 26.0) return;
  float i = floor(X/w), x = (fract(X/w)-0.5)*w;
  vec4 reg = region((i+0.5)*w, 0.75);
  float amt = max(reg.r, 0.09*(1.0-reg.g));
  float r = hash(i,k);
  if (r > amt*0.85 || region((i+0.5)*w, 0.25).g > 0.5) return;
  float church = step(0.94, hash(i,k+5.0));
  float hw = 3.0 + 3.0*hash(i,k+1.0), wall = 3.0 + 2.5*hash(i,k+2.0), rh = 2.0 + 2.5*hash(i,k+3.0), e = px*z;
  float body = fill(abs(x)-hw, e)*fill(Y-wall, e);
  float roof = fill(Y-wall-rh*(1.0-abs(x)/(hw+0.7)), e)*fill(wall-Y, e)*fill(abs(x)-hw-0.7, e);
  float t = x + hw*0.7;
  float tower = church*fill(abs(t)-1.8, e)*fill(Y-13.0, e);
  float spire = church*fill(Y-13.0-10.0*(1.0-abs(t)/2.2), e)*fill(13.0-Y, e)*fill(abs(t)-2.2, e);
  float pick = hash(i,k+4.0);
  vec3 wallC = pick < 0.34 ? vec3(0.91,0.84,0.70) : pick < 0.67 ? vec3(0.80,0.52,0.38) : vec3(0.72,0.76,0.74);
  wallC = mix(wallC*sunCol, shade, night*0.82);
  vec3 roofC = mix(mix(vec3(0.62,0.24,0.20), vec3(0.24,0.30,0.38), step(0.6,pick)), shade, night*0.6);
  roofC = mix(roofC, vec3(0.9,0.92,0.96)*(1.0-0.6*night), snowCover);
  float win = fill(abs(abs(x)-hw*0.45)-0.55, e)*fill(abs(Y-wall*0.55)-0.7, e);
  float lamp = step(0.3, hash(i + step(0.0,x)*17.0, k+6.0))*smoothstep(0.15,0.6,night);
  vec3 glass = mix(wallC*0.35, WINDOW*1.1, lamp);
  if (body > 0.0) { vec3 b = air(wallC*(x > 0.0 ? 0.86 : 1.0), z); c = mix(c, lit(mix(b, mix(glass, b, wx.w*0.6), win)), body); }
  c = mix(c, lit(air(roofC, z)), roof);
  c = mix(c, lit(air(wallC*0.9, z)), tower);
  c = mix(c, lit(air(roofC*0.85, z)), spire);
  if (tower > 0.0) c = mix(c, glass, tower*fill(abs(t)-0.45, e)*fill(abs(Y-10.0)-0.9, e)*lamp);
}

/* One row of trees: round crowns and pines, two flat tones. base is ground height relative to the rail. */
void trees(inout vec3 c, vec2 p, float z, float w, float tall, float k, float always, float base){
  float X = dist + p.x*z, Y = 3.5 + p.y*z - base;
  if (Y < 0.0 || Y > tall*1.6) return;
  float blur = px*z*1.2 + speed*0.006*smoothstep(0.0, 1.0, 1.0 - z/120.0);
  float cell = floor(X/w);
  for (int n = -1; n <= 1; n++) {
    float i = cell + float(n);
    vec4 reg = region((i+0.5)*w, 0.25);
    float amt = max(reg.r, always*(1.0-reg.a)*(1.0-reg.g));
    if (hash(i,k) > amt) continue;
    float x = X - (i + 0.2 + 0.6*hash(i,k+1.0))*w;
    float h = tall*(0.6 + 0.7*hash(i,k+2.0)), r = h*0.32;
    float pine = step(0.62 - 0.4*region((i+0.5)*w, 0.25).b, hash(i,k+3.0));
    float d;
    if (pine > 0.5) {
      float t = clamp((Y - h*0.14)/(h*0.95), 0.0, 1.0);
      float tier = 1.0 - fract(t*3.6)*0.45;
      d = max(abs(x) - r*1.15*(1.0-t)*tier, max(h*0.14-Y, Y-h*1.09));
    } else {
      vec2 q = vec2(x, (Y - h*0.66)*0.82);
      d = length(q) - r*(1.0 + 0.3*(noise2(vec2(x, Y)*(3.0/r) + i*7.0)-0.5));
    }
    d = min(d, max(abs(x)-h*0.028, Y-h*0.45));
    float a = fill(d, blur);
    if (a <= 0.0) continue;
    float side = (orb.x < 0.5 ? -x : x)/r + (Y-h*0.66)/(h*0.5) + 0.5*(noise2(vec2(x,Y)*(4.0/r))-0.5);
    vec3 green = mix(mix(meadow, shade, 0.45), mix(crop, meadow, 0.5), step(0.82, hash(i,k+4.0))*0.8);
    green = mix(green, shade, 0.3*pine);
    vec3 col = mix(green*0.66, mix(green, sunCol, 0.16*(1.0-night)), smoothstep(-0.08, 0.08, side));
    col = mix(col, vec3(0.88,0.91,0.96)*(1.0-0.62*night), snowCover*smoothstep(0.1, 0.5, side)*0.85);
    c = mix(c, lit(air(col, z)), a);
  }
}

/* Everything far enough to be seen twice: once directly and once in water. */
vec3 backdrop(vec2 p){
  vec3 c = sky(p);
  vec4 here = region(dist + p.x*3200.0, 0.25);
  float m = region(dist + p.x*3200.0, 0.25).b, sea = here.g;
  ridge(c, p, 3200.0, 700.0, 10.0, mix(150.0, 720.0, m)*(1.0-0.75*sea), 41.0, mix(shade, top, 0.45));
  vec4 mid = region(dist + p.x*1200.0, 0.25);
  ridge(c, p, 2000.0, 420.0, 6.0, mix(120.0, 250.0, mid.b)*(1.0-mid.g)*(1.0-0.5*mid.a), 47.0, mix(mix(meadow, shade, 0.5), top, 0.2));
  ridge(c, p, 1200.0, 260.0, 1.0, mix(55.0, 150.0, mid.b)*(1.0-mid.g)*(1.0-0.5*mid.a), 51.0, mix(meadow, shade, 0.4));
  if (rare > 0.0 && night <= 0.5) { // after five minutes: balloons
    for (int n = 0; n < 3; n++) {
      float fn = float(n);
      vec2 o = vec2(mod(0.3*fn + 1.1 - dist*0.00006 - time*0.004, 2.2) - 1.1, 0.19 + 0.07*hash(fn, 61.0) + 0.008*sin(time*0.5+fn*2.0));
      float s = 0.028 + 0.014*hash(fn, 62.0);
      vec2 q = (p-o)/s;
      float env = fill(length(q*vec2(1.0, 0.92 + 0.3*step(q.y, 0.0)*-q.y*0.5)) - 1.0, px/s);
      vec3 bc = mix(vec3(0.8,0.26,0.2), vec3(0.95,0.75,0.35), step(0.5, fract(asin(clamp(q.x/max(sqrt(max(1.0-q.y*q.y, 0.0)), 0.05), -1.0, 1.0))*1.6 + fn*0.5)));
      c = mix(c, air(bc*sunCol, 900.0), env*rare);
      c = mix(c, shade, fill(max(abs(q.x)-0.22, abs(q.y+1.55)-0.18), px/s)*rare);
    }
  }
  return c;
}

/* Land under the horizon: patchwork fields, sea, river, valley. */
vec3 ground(vec2 p){
  float H = 3.5 + drop;
  float z = H / max(-p.y, 1e-4);
  float X = dist + p.x*z;
  vec4 a = region(X, 0.25), b = region(X, 0.75);
  float foot = px*z*z/H; // metres of depth under one pixel
  float row = floor(log(z)*3.2);
  float wide = 40.0 + 60.0*hash(row, 11.0);
  float sx = X/wide + hash(row,12.0)*9.0 + 0.35*(z/40.0 - floor(z/40.0));
  float i = floor(sx);
  float r = hash(i + row*57.0, 13.0);
  vec3 col = r < 0.3 ? meadow : r < 0.52 ? crop : r < 0.68 ? mix(meadow, shade, 0.3) : r < 0.84 ? mix(crop, meadow, 0.55) : mix(crop, vec3(0.62,0.30,0.24)*sunCol, 0.45*(1.0-night));
  // furrows, smeared into streaks by speed where the land is close
  float furrow = noise2(vec2(X/(0.35 + speed*0.09) , z*(r < 0.52 ? 1.6 : 0.7)));
  col *= 1.0 + (furrow-0.5)*0.3*(1.0 - smoothstep(0.3, 2.5, foot));
  col *= 0.94 + 0.12*noise2(vec2(X*0.04, z*0.11));
  float edge = fill(abs(fract(log(z)*3.2)-0.04)*z/3.2 - 0.45, foot*0.7 + 0.05);
  edge = max(edge, fill(min(fract(sx), 1.0-fract(sx))*wide - 0.8, px*z*1.5));
  col = mix(col, shade, edge*0.55*(1.0 - smoothstep(150.0, 600.0, z)));
  col = mix(col, vec3(0.90,0.93,0.97)*(1.0-0.62*night) - 0.03*furrow, snowCover*0.9);
  col = lit(air(col, z));

  float water = smoothstep(0.45, 0.55, b.g - (noise(z/17.0, 21.0)-0.5)*0.5);
  float sea = a.g * smoothstep(34.0, 40.0, z + 6.0*noise(X/24.0, 22.0));
  water = max(water, step(0.5, sea));
  if (b.b > 0.3) water = max(water, fill(abs(z - 170.0 - 70.0*sin(X/230.0)) - 45.0, foot + 1.0));
  if (water > 0.0) {
    float rip = noise2(vec2(X/(1.5 + z*0.03), z*0.55 - time*1.3)) - 0.5;
    vec2 m = vec2(p.x + rip*0.012, -p.y + rip*0.02);
    vec3 far = backdrop(vec2(m.x, max(m.y, 0.001)));
    vec3 w = mix(far*0.82, mix(top, shade, 0.35), 0.22 + 0.18*step(0.12, rip));
    float ox = (orb.x-0.5)*res.x/res.y;
    float glit = step(0.66, noise2(vec2(X/(0.6+z*0.012), z*0.8 - time*2.0)))*exp(-abs(p.x-ox)*(9.0 + 20.0*(-p.y)))*(1.0-wx.x);
    w += sunCol*glit*0.8;
    float foam = a.g*fill(abs(z + 6.0*noise(X/24.0,22.0) - 39.0 - 1.5*sin(time*1.4 + X*0.05)) - 1.0, foot+0.3);
    w = mix(w, vec3(0.93,0.95,0.93)*(1.0-0.5*night), foam);
    col = mix(col, lit(air(w, z*0.5)), water);
    if (p.y > -0.004) col = mix(col, far, 0.5);
    // a sail, now and then
    float bi = floor((X - time*1.5)/260.0);
    float bz = 90.0 + 200.0*hash(bi, 31.0);
    float bx = (dist + p.x*bz - time*1.5) - (bi+0.5)*260.0, by = H + p.y*bz;
    if (region((bi+0.5)*260.0, 0.25).g > 0.9 && by > 0.0 && by < 12.0) {
      float sail = fill(max(max(-bx, bx - (11.0-by)*0.45), 1.2-by), px*bz);
      col = mix(col, air(vec3(0.95,0.9,0.8)*(1.0-0.5*night), bz), sail);
      col = mix(col, air(vec3(0.5,0.15,0.12), bz), fill(max(abs(bx)-4.0, abs(by-0.6)-0.6), px*bz));
    }
  }
  if (a.g > 0.5 && z < 36.0 + 6.0*noise(X/24.0,22.0) && z > 24.0) col = lit(air(mix(crop, vec3(0.93,0.84,0.62)*sunCol, 0.7)*(1.0-0.6*night) + 0.04*furrow, z));
  return col;
}

void near(inout vec3 c, vec2 p){
  float z, X, Y, e;
  vec3 iron = mix(shade, vec3(0.10,0.09,0.10), 0.55);
  float there = 1.0 - region(dist, 0.75).b;
  // embankment, ballast and the other track: all streaks
  if (p.y < 0.0) {
    z = 3.5/max(-p.y, 1e-4);
    if (z < 17.0) {
      X = dist + p.x*z;
      float smear = 0.12 + speed*0.11;
      float g = noise2(vec2(X/smear, z*7.0))*0.6 + noise2(vec2(X/(smear*2.3), z*2.3))*0.4;
      vec3 bal = mix(vec3(0.40,0.32,0.28), meadow, smoothstep(11.0, 12.5, z + 2.0*noise(X/6.0, 71.0)));
      bal = mix(bal*sunCol, shade, night*0.75)*(0.72 + 0.56*g);
      bal = mix(bal, vec3(0.88,0.9,0.95)*(1.0-0.62*night), snowCover*smoothstep(0.1, 0.9, g*0.5+0.4));
      for (int n = 0; n < 2; n++) {
        float rz = 6.4 + float(n)*1.45;
        float d = abs(z - rz)*3.5/(rz*rz);
        bal = mix(bal, iron, fill(d - 0.008, px));
        bal = mix(bal, mix(horizonCol, vec3(1.0), 0.3)*(1.0-0.4*night), fill(abs(-p.y - 3.5/rz - 0.0065) - 0.0016, px));
      }
      c = mix(c, lit(bal), there*(1.0 - smoothstep(13.0, 17.0, z))*1.0);
      float bay = abs(mod(p.x*z, 3.4) - 1.7);
      float pool = (1.0 - smoothstep(0.7, 1.25, bay))*smoothstep(5.0, 7.0, z)*(1.0 - smoothstep(9.0, 13.0, z));
      c += vec3(0.95,0.62,0.3)*pool*(0.55+0.9*g)*smoothstep(0.3, 0.8, night)*0.17*there;
    }
  }
  // viaduct parapet with its posts
  float via = region(dist + p.x*5.0, 0.75).b;
  if (via > 0.5) {
    z = 5.0; X = dist + p.x*z; Y = 3.5 + p.y*z; e = px*z;
    float wallA = fill(Y - 0.85, e);
    vec3 stone = mix(vec3(0.66,0.55,0.45)*sunCol, shade, 0.2+night*0.6) * (0.9 + 0.2*noise2(vec2(X/1.4 + 0.5*step(0.5,fract(Y*2.2)), floor(Y*2.2))));
    float pier = fill(abs(mod(X, 14.0)-7.0) - 0.45, e + speed*0.006)*fill(Y-1.35, e);
    c = mix(c, lit(stone), max(wallA, pier));
    c = mix(c, lit(stone*1.25), fill(abs(Y-0.88)-0.07, e));
    c = mix(c, iron, fill(abs(Y-1.28)-0.035, e));
  }
  // telegraph poles
  z = 10.5; X = dist + p.x*z; Y = 3.5 + p.y*z; e = px*z + speed*0.008;
  float pi = floor(X/41.0), x = X - (pi+0.3+0.4*hash(pi, 73.0))*41.0;
  if (there > 0.5) {
    float pole = fill(abs(x)-0.11, e)*fill(Y-6.4, e) + fill(abs(x)-0.8, e)*fill(abs(Y-6.0)-0.06, px*z);
    c = mix(c, lit(iron), clamp(pole, 0.0, 1.0)*(1.0 - 0.25*smoothstep(10.0, 40.0, speed)));
    float t = fract(X/41.0 - 0.3);
    c = mix(c, iron, fill(abs(Y - 6.0 + 0.55*4.0*t*(1.0-t)) - 0.012, px*z)*0.7);
  }
  // catenary: masts, cantilever arm, the dipping messenger wire and the level contact wire
  z = 6.0; X = dist + p.x*z; Y = 3.5 + p.y*z; e = px*z + speed*0.007;
  float t = fract(X/52.0);
  x = (t - step(0.5, t))*52.0;
  float mast = fill(abs(x)-0.13, e)*fill(-0.4-Y, px*z);
  mast = fill(abs(x)-0.13, e)*fill(Y-6.9, px*z)*fill(-0.3-Y, px*z);
  float arm = fill(abs(Y - 6.55 + clamp(x, 0.0, 2.4)*0.3)-0.05, px*z)*fill(abs(x-1.2)-1.2, e) + fill(abs(Y-5.55)-0.04, px*z)*fill(abs(x-1.2)-1.2, e);
  c = mix(c, lit(iron), clamp(mast+arm, 0.0, 1.0));
  float msg = 6.55 - 0.85*4.0*t*(1.0-t);
  float wires = fill(abs(Y-msg)-0.014, px*z) + fill(abs(Y-5.5)-0.014, px*z) + fill(abs(fract(X/6.5)-0.5)*6.5-0.012, e*0.5)*step(5.5, Y)*step(Y, msg);
  c = mix(c, iron, clamp(wires, 0.0, 1.0)*0.85);
}

void halt(inout vec3 c, vec2 p){
  float z = 7.0, X = dist + p.x*z, Y = 3.5 + p.y*z, e = px*z;
  float x = X - station.x;
  if (abs(x) > 34.0 || station.y < 0.5) return;
  vec3 dusk = vec3(1.0) * (1.0 - 0.55*night);
  float plat = fill(abs(x)-32.0, e)*fill(Y-0.9, e)*step(p.y, 1.0);
  c = mix(c, mix(vec3(0.55,0.46,0.42), shade, 0.25+0.4*night)*(0.9+0.2*noise2(vec2(X*3.0,Y*9.0))), plat);
  c = mix(c, vec3(0.92,0.88,0.76)*dusk, fill(abs(Y-0.88)-0.05, e)*fill(abs(x)-32.0, e));
  // waiting shelter
  float s = x + 12.0;
  c = mix(c, vec3(0.62,0.25,0.2)*dusk, fill(abs(s)-4.2, e)*fill(abs(Y-2.2)-1.3, e));
  c = mix(c, vec3(0.2,0.24,0.3)*dusk, fill(abs(s)-5.2, e)*fill(abs(Y-3.75)-0.22 - 0.1*step(0.5,fract(s*2.0)), e));
  c = mix(c, mix(shade, vec3(1.0,0.75,0.4), smoothstep(0.1,0.5,night)), fill(abs(abs(s)-2.0)-0.9, e)*fill(abs(Y-2.3)-0.7, e));
  // lamps and their pools of light
  float l = mod(x + 6.0, 16.0) - 8.0;
  if (abs(x) < 30.0) {
    c = mix(c, vec3(0.12,0.12,0.15), fill(abs(l)-0.06, e)*step(0.9, Y)*fill(Y-3.9, e));
    c += vec3(1.0,0.7,0.35)*night*0.5*exp(-length(vec2(l, (Y-3.9)))*1.4);
    c = mix(c, vec3(1.0,0.9,0.65), fill(length(vec2(l, Y-3.95))-0.2, e));
  }
  // the name board
  vec2 q = vec2(x/7.4 + 0.5, (Y-1.85)/1.55);
  c = mix(c, vec3(0.12,0.12,0.15), fill(abs(abs(x)-3.0)-0.09, e)*step(0.9, Y)*fill(Y-2.0, e));
  if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) c = texture(sign, vec2(q.x, 1.0-q.y)).rgb*(1.0 - 0.3*night);
}

void otherTrain(inout vec3 c, vec2 p){
  float z = 7.4, x = p.x*z - pass.x, Y = 3.5 + p.y*z, e = px*z + 0.02;
  if (pass.y <= 0.0 || x < -1.0 || x > pass.y+1.0) return;
  float nose = x - max(0.0, (Y-1.6)*0.5) - max(0.0, (Y-1.6)*(Y-1.6))*0.25;
  float body = fill(-nose, e)*fill(x-pass.y, e)*fill(Y-6.1, px*z)*fill(0.35-Y, px*z);
  vec3 paint = mix(vec3(0.70,0.22,0.17), vec3(0.95,0.86,0.66), step(Y, 2.35)*step(1.95, Y) + step(5.5, Y));
  paint *= (1.0 - 0.45*night)*(0.92 + 0.16*noise2(vec2(x*0.5, Y*14.0)));
  float car = mod(x, 22.0);
  paint = mix(paint, vec3(0.08), fill(abs(car-0.25)-0.25, e));
  paint = mix(paint, vec3(0.24,0.25,0.29)*(1.0-0.4*night), step(5.7, Y));
  c = mix(c, lit(paint), body);
  // underframe and bogies
  float span = fill(abs(x-pass.y*0.5)-pass.y*0.5, e);
  c = mix(c, vec3(0.09,0.08,0.09), span*fill(abs(Y-0.22)-0.16, px*z));
  float axle = min(abs(car-3.2), min(abs(car-5.0), min(abs(car-17.0), abs(car-18.8))));
  c = mix(c, vec3(0.05,0.05,0.06), span*fill(length(vec2(axle, Y+0.05))-0.45, e));
  float wi = floor((car-2.0)/3.1), f = fract((car-2.0)/3.1)*3.1;
  if (car > 2.0 && wi < 6.0 && body > 0.0 && x > 3.0 && x < pass.y-2.0) {
    vec2 q = vec2((f-0.35)/2.4, (Y-2.75)/2.2);
    float win = fill(max(abs(q.x-0.5)*2.4-1.2, abs(q.y-0.5)*2.2-1.1), e);
    vec3 in_ = mix(vec3(0.99,0.78,0.45), vec3(0.75,0.45,0.3), smoothstep(0.0, 1.0, 1.0-q.y));
    float who = hash(wi + floor(x/22.0)*7.0, 81.0);
    if (who > 0.55) { // head and shoulders, each leaning their own way
      vec2 m = (q - vec2(0.3+0.4*fract(who*9.0), 0.0))*vec2(2.4,2.2);
      float lean = (fract(who*23.0)-0.5)*0.3;
      float head = length((m - vec2(lean, 0.86))*vec2(1.15, 1.0)) - 0.25;
      float sh = (length((m - vec2(0.0,-0.05))*vec2(1.0, 0.85)) - 0.58);
      in_ = mix(in_, vec3(0.24,0.13,0.14), fill(min(head, sh), e));
    }
    // the second window along carries whatever you last drew on yours
    if (pass.z > 0.5 && floor(x/22.0) == 1.0 && wi == 2.0) {
      vec2 t = clamp(vec2(q.x, 1.0-q.y), 0.0, 1.0);
      float m = texture(ink, t).a;
      in_ = mix(vec3(0.82,0.87,0.9), in_*0.7, smoothstep(0.1, 0.6, m));
    }
    c = mix(c, in_, win*body);
  }
}

void passage(inout vec3 c, vec2 p){
  float z = 4.0, X = dist + p.x*z, Y = 3.5 + p.y*z, e = px*z;
  float inside = fill(tunnel.x - X, e)*fill(X - tunnel.y, e);
  float portal = max(fill(abs(X - tunnel.x + 1.0)-1.6, e), fill(abs(X - tunnel.y - 1.0)-1.6, e));
  if (inside > 0.0) {
    vec2 q = vec2(X/(1.0+speed*0.09), Y*3.0);
    vec3 rock = vec3(0.035,0.030,0.040)*(0.6 + 1.2*noise2(q)) ;
    rock += vec3(0.02,0.015,0.015)*fill(abs(mod(X, 9.0)-4.5)-0.3, e + speed*0.012);
    float lx = mod(X, 34.0)-17.0;
    float streak = exp(-abs(Y-4.6)*16.0)*fill(abs(lx)-0.25-speed*0.03, 0.2+speed*0.02);
    rock += vec3(1.0,0.66,0.3)*(streak + 0.16*exp(-length(vec2(lx*0.5, Y-4.6))*1.3));
    c = mix(c, rock, inside);
  }
  if (portal > 0.0) c = mix(c, mix(vec3(0.5,0.42,0.38), shade, 0.3+0.5*night)*(0.8+0.4*noise2(vec2(floor(X*1.4), floor(Y*1.4)))), portal);
}

void main(){
  vec2 uv = gl_FragCoord.xy/res;
  px = 1.0/res.y;
  vec2 p = vec2((uv.x-0.5)*res.x/res.y, uv.y-horizon);
  float H = 3.5 + drop;
  vec3 c = p.y < 0.0 ? ground(p) : backdrop(p);
  city(c, p, 900.0, 46.0, 91.0);
  city(c, p, 420.0, 30.0, 93.0);
  trees(c, p, 520.0, 16.0, 17.0, 101.0, 0.55*smoothstep(0.45, 0.7, noise((dist+p.x*520.0)/230.0, 103.0)), -drop);
  trees(c, p, 260.0, 12.0, 13.0, 111.0, 0.6*smoothstep(0.55, 0.75, noise((dist+p.x*260.0)/150.0, 113.0)), -drop);
  village(c, p, 210.0, 24.0, 121.0);
  village(c, p, 125.0, 19.0, 131.0);
  trees(c, p, 82.0, 13.0, 9.0, 141.0, 0.04 + 0.5*smoothstep(0.62, 0.8, noise((dist+p.x*82.0)/80.0, 143.0)), -drop);
  trees(c, p, 46.0, 10.0, 10.0, 151.0, 0.0, -drop);
  // hedges
  if (drop < 1.0) {
    float z = 27.0, X = dist + p.x*z, Y = 3.5 + p.y*z;
    if (Y > 0.0 && Y < 3.0) {
      vec4 a = region(X, 0.25);
      float grow = smoothstep(0.5, 0.68, noise(X/55.0, 161.0));
      float on = step(0.01, grow)*(1.0-a.g)*(1.0-region(X,0.75).g);
      float h = (0.9 + 0.7*noise(X/2.3, 162.0) + 0.5*noise(X/0.9, 163.0))*sqrt(grow);
      vec3 col = mix(meadow, shade, 0.55)*(0.8+0.4*noise2(vec2(X*1.5/(1.0+speed*0.1), Y*3.0)));
      col = mix(col, vec3(0.85,0.88,0.94)*(1.0-0.6*night), snowCover*step(h-0.3, Y));
      c = mix(c, lit(air(col, z)), fill(Y-h, px*z*2.0)*on);
    }
  }
  trees(c, p, 19.0, 8.0, 8.5, 171.0, 0.0, -drop);
  near(c, p);
  otherTrain(c, p);
  halt(c, p);
  passage(c, p);
  // weather in the air
  float open_ = fill(tunnel.x - (dist + p.x*4.0), px) * fill(dist + p.x*4.0 - tunnel.y, px);
  float out_ = 1.0 - open_;
  c = mix(c, haze, wx.w*0.34*(1.0 - smoothstep(0.1, 0.5, abs(p.y)))*out_);
  if (wx.y > 0.01) for (int n = 0; n < 2; n++) {
    float k = float(n);
    vec2 q = vec2(p.x + p.y*(0.25+speed*0.018) + time*(speed*0.02), p.y + time*(1.9+k*0.5))*vec2(70.0 - k*30.0, 5.0 - k*2.0);
    float d = step(0.86, hash2(q))*(1.0-abs(fract(q.x)-0.5)*2.0)*sin(3.14159*fract(q.y));
    c = mix(c, mix(horizonCol, vec3(0.85,0.9,1.0), 0.6), d*wx.y*0.3*out_);
  }
  if (wx.z > 0.01) for (int n = 0; n < 4; n++) {
    float k = float(n), s = 58.0 - k*10.0;
    vec2 q = (p + vec2(time*(speed*0.008*(1.0+k*0.6)) + 0.02*sin(time+k*3.0+p.y*9.0), time*(0.07+0.04*k)))*s;
    float h = hash2(q + k*113.0);
    if (h > 0.82) {
      vec2 f = fract(q)-0.5-(vec2(fract(h*31.0), fract(h*57.0))-0.5)*0.6;
      f.x *= 1.0/(1.0+speed*0.008*k);
      c = mix(c, vec3(0.95,0.96,1.0)*(1.0-0.3*night), fill(length(f)-0.05-0.014*k, px*s*2.0)*wx.z*0.8*out_);
    }
  }
  outColor = vec4(c, 1.0);
}`;

/* Drops are point sprites writing a dome into a height field. */
export const DROP_V = `#version 300 es
layout(location=0) in vec4 d; // x, y in 0..1 from the top left, radius in window heights, stretch
uniform vec2 res;
out float st;
void main(){ gl_Position = vec4(d.x*2.0-1.0, 1.0-d.y*2.0, 0.0, 1.0); gl_PointSize = max(d.z*res.y*2.0, 2.0); st = d.w; }`;
export const DROP_F = `#version 300 es
precision highp float;
in float st; out vec4 o;
void main(){ vec2 q = gl_PointCoord*2.0-1.0; q.y *= 1.0 + 0.25*q.y; float r = 1.0 - dot(q,q); if (r <= 0.0) discard; o = vec4(sqrt(r)*st, 0.0, 0.0, 1.0); }`;
export const FADE_F = `#version 300 es
precision highp float;
uniform float a; out vec4 o;
void main(){ o = vec4(0.0,0.0,0.0,a); }`;

export const GLASS = COMMON + `
uniform vec2 res;
uniform sampler2D scene, height, mist;
uniform float time, night, inTunnel, frost, wet, hazy, shake;
out vec4 outColor;

/* The carriage behind you, seen in the glass: lamps, the rack with a case on it, the seat opposite and someone in it. */
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p)-b+r; return length(max(q,0.0)) + min(max(q.x,q.y),0.0) - r; }
float ink_(float d){ return 1.0 - smoothstep(-0.006, 0.016, d); } // soft: it is only a reflection
vec3 carriage(vec2 uv){
  float a = res.x/res.y;
  vec2 p = vec2((uv.x-0.5)*a, uv.y);
  float k = min(a, 1.3); // keeps the furniture inside a tall window
  vec3 c = vec3(0.075, 0.048, 0.034)*(0.4 + uv.y);
  // the far window, a dim oblong with its own passing lamps
  float far = box(p - vec2(0.3*k, 0.52), vec2(0.15*k, 0.13), 0.05);
  c = mix(c, vec3(0.03,0.04,0.07) + vec3(0.5,0.35,0.2)*exp(-abs(fract(p.x*1.4 - time*0.9)-0.5)*26.0)*exp(-abs(p.y-0.54)*30.0), ink_(far));
  c += vec3(0.5,0.34,0.2)*ink_(abs(far)-0.006);
  for (int n = 0; n < 2; n++) {
    vec2 l = p - vec2((n == 0 ? 0.3 : -0.34)*k, 0.9);
    c += vec3(1.0,0.72,0.42)*(ink_(box(l, vec2(0.045,0.014), 0.014))*0.9 + exp(-length(l*vec2(1.0,2.4))*11.0)*0.55 + exp(-length(l)*4.0)*0.14);
  }
  // rack: two rails and their brackets
  c += vec3(0.62,0.47,0.3)*(ink_(abs(p.y-0.755)-0.003)*0.7 + ink_(abs(p.y-0.73)-0.002)*0.4);
  c += vec3(0.5,0.38,0.24)*ink_(abs(mod(p.x, 0.34)-0.17)-0.003)*step(0.73, p.y)*step(p.y, 0.79)*0.5;
  vec2 s = p - vec2(-0.17*k, 0.815);
  float bag = box(s, vec2(0.12,0.052), 0.018);
  c = mix(c, vec3(0.40,0.19,0.13), ink_(bag));
  c = mix(c, vec3(0.62,0.42,0.22), ink_(max(bag, abs(abs(s.x)-0.065)-0.008)));
  c = mix(c, vec3(0.3,0.16,0.1), ink_(max(abs(box(s - vec2(0.0,0.058), vec2(0.035,0.014), 0.012))-0.004, -s.y+0.052)));
  // the seat opposite: high back, two wings, a linen cover
  vec2 t = p - vec2(-0.3*k, 0.14);
  float seat = min(box(t, vec2(0.15,0.24), 0.07), box(vec2(abs(t.x)-0.135, t.y-0.14), vec2(0.04,0.09), 0.035));
  c = mix(c, vec3(0.36,0.13,0.13)*(0.85+0.3*noise2(p*140.0)) * (1.0 - 0.3*smoothstep(0.06,0.15,abs(t.x))), ink_(seat));
  c = mix(c, vec3(0.75,0.69,0.56), ink_(box(t - vec2(0.0,0.185), vec2(0.075,0.04), 0.012))*0.8);
  // somebody reading, or asleep
  vec2 h = p - vec2(-0.285*k, 0.27 + 0.003*sin(time*1.3));
  float who = min(length(h - vec2(0.012,0.055))-0.043, box(h + vec2(0.0,0.11), vec2(0.082,0.115), 0.07));
  c = mix(c, vec3(0.085,0.06,0.07) + vec3(0.25,0.16,0.09)*smoothstep(0.0,0.09,h.x)*smoothstep(-0.02,0.1,h.y), ink_(who)*0.85);
  c = mix(c, vec3(0.7,0.65,0.52), ink_(box(h - vec2(-0.005,-0.085), vec2(0.058,0.042), 0.004))*0.85);
  return c;
}

void main(){
  vec2 uv = gl_FragCoord.xy/res;
  vec2 suv = uv + vec2(0.0, shake);
  vec2 e = vec2(1.7/res.x, 1.7/res.y);
  vec4 h = texture(height, uv);
  float hl = texture(height, uv-vec2(e.x,0.0)).r, hr = texture(height, uv+vec2(e.x,0.0)).r;
  float hd = texture(height, uv-vec2(0.0,e.y)).r, hu = texture(height, uv+vec2(0.0,e.y)).r;
  vec2 g = vec2(hr-hl, hu-hd);
  float drop = smoothstep(0.08, 0.42, h.r);
  vec3 c = textureLod(scene, suv, 0.0).rgb;

  // condensation and fog on the pane, cleared by a finger
  float m = texture(mist, vec2(uv.x, 1.0-uv.y)).r;
  float grain = noise2(gl_FragCoord.xy*0.55);
  float ragged = (noise2(gl_FragCoord.xy/res.y*14.0)-0.5)*0.5 + (noise2(gl_FragCoord.xy/res.y*55.0)-0.5)*0.22;
  float breath = smoothstep(0.06, 0.75, m + (ragged*(1.0-smoothstep(0.35, 0.75, m)) + (grain-0.5)*0.12)*step(0.02, m));
  if (breath > 0.0) {
    vec2 j = (vec2(grain, noise2(gl_FragCoord.yx*0.55))-0.5)*0.012;
    vec3 soft = (textureLod(scene, suv+j, 5.0).rgb + textureLod(scene, suv-j, 4.0).rgb)*0.5;
    vec3 milk = mix(vec3(0.78,0.82,0.86), vec3(0.34,0.39,0.5), night);
    milk = mix(milk, vec3(0.16,0.14,0.15), inTunnel*0.7);
    vec3 fogged = mix(soft, milk, 0.68) + (grain-0.5)*0.05;
    c = mix(c, fogged, breath*0.97);
    // water gathers along the edge of a finger mark
    float mr = texture(mist, vec2(uv.x+e.x*1.5, 1.0-uv.y)).r - texture(mist, vec2(uv.x-e.x*1.5, 1.0-uv.y)).r;
    float mu = texture(mist, vec2(uv.x, 1.0-uv.y-e.y*1.5)).r - texture(mist, vec2(uv.x, 1.0-uv.y+e.y*1.5)).r;
    c += (mu*0.22 - mr*0.08)*(1.0-night*0.5);
  }

  float refl = 0.035 + 0.11*night + 0.62*inTunnel;
  c += carriage(uv + vec2(sin(time*9.0)*0.0006, 0.0))*refl*(1.0 - 0.6*breath);

  // drops: each is a small lens showing the world upside down
  if (h.r > 0.04) {
    vec2 off = -g*vec2(0.09*res.y/res.x, 0.09);
    vec3 lens = textureLod(scene, clamp(suv + off*1.6, 0.0, 1.0), 0.6).rgb;
    lens += carriage(uv)*refl;
    float rim = smoothstep(0.02, 0.5, length(g));
    lens = lens*(1.16 - 0.34*rim*smoothstep(-0.2, 0.4, g.y)) + 0.05;
    lens += vec3(0.95,0.97,1.0)*smoothstep(0.12, 0.45, dot(g, vec2(0.6,-0.8)))*(0.38-0.22*night);
    c = mix(c, lens, drop);
  }
  if (wet > 0.01) {
    vec2 q = gl_FragCoord.xy/res.y*130.0;
    float d = hash2(q);
    if (d > 0.9) {
      vec2 f = fract(q)-0.5;
      float a = (1.0-smoothstep(0.1,0.34,length(f)))*wet*(1.0-drop);
      c = mix(c, textureLod(scene, suv - f*0.02, 2.0).rgb + 0.1*max(-f.y, 0.0), a*0.8);
    }
  }
  // frost feathers in from the corners
  if (frost > 0.01) {
    float a = res.x/res.y;
    vec2 p = vec2(uv.x*a, uv.y);
    vec2 k = min(p, vec2(a,1.0)-p);
    float d = length(k*vec2(0.8,1.0));
    vec2 w = p + 0.03*vec2(noise2(p*14.0), noise2(p*14.0+7.0));
    float fern = abs(noise2(w*vec2(38.0,11.0))-0.5) + abs(noise2(w*vec2(12.0,44.0))-0.5) + 0.3*noise2(w*150.0);
    float ice = smoothstep(0.0, 0.16, frost*(0.42 + 0.3*noise2(p*6.0)) - d + (0.35-fern)*0.16);
    vec3 white = mix(vec3(0.9,0.94,0.98), vec3(0.42,0.5,0.68), night);
    c = mix(c, mix(textureLod(scene, suv, 3.0).rgb, white, 0.55 + 0.45*(1.0-smoothstep(0.05,0.3,fern))), ice*0.9);
  }
  // paper grain and a soft edge
  c *= 0.965 + 0.07*noise2(gl_FragCoord.xy*0.7);
  vec2 v = uv*(1.0-uv);
  c *= 0.86 + 0.14*smoothstep(0.0, 0.1, min(v.x*3.0, v.y*2.0));
  outColor = vec4(c, 1.0);
}`;
