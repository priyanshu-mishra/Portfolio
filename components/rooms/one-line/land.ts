/** The night in WebGL: a sky with a moon, land whose shape is data about the music, and ribbons for the melodies. */
const COMMON = `#version 300 es
precision highp float;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
`;
const SKY_V = `#version 300 es
in vec2 p;out vec2 v;void main(){v=p;gl_Position=vec4(p,.9999,1.);}`;
const SKY_F = COMMON + `
in vec2 v;out vec4 o;uniform vec3 sky,low,disc;uniform float horizon,aspect,phase,dawn,time;uniform vec3 moon;
void main(){
  float h=clamp((v.y-horizon)/(1.-horizon),0.,1.),k=pow(1.-h,2.2)*(1.+dawn*.6)*8.,b=(floor(k)+smoothstep(.42,.58,fract(k)))/8.;
  vec3 c=mix(sky,low,min(1.,b)); c=mix(c,disc,dawn*.38*pow(1.-h,5.));
  vec2 q=v*vec2(aspect,1.)*46.,id=floor(q);float r=hash(id);vec2 at=id+.2+.6*vec2(hash(id+3.1),hash(id+7.7));float size=.035+.07*hash(id+1.3),d=length(q-at);
  float tw=.65+.35*sin(time*(.4+r*1.6)+r*40.),e=max(fwidth(d),1e-4);c=mix(c,vec3(.96,.93,.88),step(.83,r)*(1.-clamp((d-size)/e+.5,0.,1.))*tw*h*(1.-dawn*.8));
  vec2 m=(v-moon.xy)*vec2(aspect,1.)/moon.z;float l=length(m),a=max(fwidth(l),1e-4),inside=1.-clamp((l-1.)/a+.5,0.,1.);
  float x=m.x/max(sqrt(max(1.-m.y*m.y,0.)),1e-3),t=phase<.5?1.-phase*4.:3.-phase*4.,lit=phase<.5?clamp((x-t)/max(fwidth(x),1e-4)+.5,0.,1.):1.-clamp((x-t)/max(fwidth(x),1e-4)+.5,0.,1.);
  c=mix(c,mix(mix(sky,low,.45),disc,lit),inside);
  o=vec4(c+(hash(gl_FragCoord.xy)-.5)/190.,1.);
}`;
const LAND_V = COMMON + `
in vec2 p;uniform mat4 vp;uniform float now,mixf,beat;uniform vec2 form;uniform sampler2D A;out vec3 w;out vec3 n;out float bt;
float one(float f,float b,float z,vec4 a){
  float back=smoothstep(3.2,8.,-z),front=smoothstep(3.4,9.,z),far=smoothstep(12.,34.,-z),g=-.55+a.g*.5,q=noise(vec2(b*.11,z*.13)),r=noise(vec2(b*.29+9.,z*.31));
  float ridge=a.r*3.*exp(-pow((-z-9.5)/3.6,2.)),line=a.a*6.5*exp(-pow((-z-24.)/6.5,2.));
  float y=g*(1.-back)+back*(-.4+ridge+line)-front*(.7+q*.5);
  if(f<.5)y+=back*(q*1.3+r*.35+far*q*2.6);
  else if(f<1.5){float t=back*(q*1.6+far*2.8*noise(vec2(floor(b*.5)*.37,floor(z*.4)*.9)));y+=t;y=mix(y,floor(y*1.5)/1.5,back);}
  else if(f<2.5){float s=fract(z*.085+b*.03+q*.5);y+=back*(pow(s<.72?s/.72:(1.-s)/.28,1.6)*2.1+far*1.6*q);}
  else if(f<3.5){float s=1.-abs(2.*noise(vec2(b*.13,z*.12))-1.);y+=back*(s*s*2.2+far*s*s*7.5+r*.5*far);}
  else{y=mix(y,-.5+ridge*.35+line*.5,back)+(back+front)*.1*sin(length(vec2(b-now,z*1.1+4.))*1.5-beat*3.14159);}
  return y;
}
float height(float b,float z){vec4 a=texture(A,vec2(b/128.,.5));return mix(one(form.x,b,z,a),one(form.y,b,z,a),mixf);}
void main(){
  float s=.5,b=p.x+floor(now/s)*s,z=p.y,x=b-now,h=height(b,z),e=.22;
  n=vec3(height(b-e,z)-height(b+e,z),2.*e,height(b,z-e)-height(b,z+e));w=vec3(x,h,z);bt=b;gl_Position=vp*vec4(w,1.);
}`;
const LAND_F = COMMON + `
in vec3 w,n;in float bt;out vec4 o;uniform sampler2D A,B;uniform vec3 ground,hill,low,second;uniform vec3 eye;uniform float hit,travel,dawn,road,hills;
float cut(float x,float k){float f=x*k,a=max(fwidth(f),1e-4);return(floor(f)+clamp((fract(f)-1.)/a+1.,0.,1.))/k;}
void main(){
  vec3 m=n/max(length(n),1e-4);float l=dot(m,vec3(-.52,.62,.586))*.5+.5,q=cut(clamp(l,0.,1.),7.);
  vec3 c=mix(ground*.62,hill*1.16,smoothstep(.45,1.,q));float back=smoothstep(3.3,5.,-w.z);
  float f=w.y*1.7,a=max(fwidth(f),1e-4),line=1.-clamp(abs(fract(f)-.5)/a-.35,0.,1.);c=mix(c,second,line*.26*back*(1.-smoothstep(.25,.9,a)));
  c=mix(mix(low,c,.3),c,mix(1.,hills,back));
  vec4 s=texture(B,vec2(bt/128.,.5));float ez=max(fwidth(w.z),1e-4),lane=(1.-clamp((abs(w.z)-3.)/ez+.5,0.,1.))*travel;
  float g=fract(bt*4.),col=texture(B,vec2(bt/128.-.25/128.,.5)).a,edge=step(.02,abs(col-s.a))*(1.-smoothstep(.1,.2,g));
  float lit=1.-smoothstep(0.,3.5,abs(w.x-.6));vec3 k=s.rgb*(.62+.3*lit+hit*.3*lit);k=mix(k,k*1.22,step(.5,fract(bt*.5))*.35*(1.-smoothstep(14.,34.,w.x)));k*=1.-edge*.6;k=mix(low*.8,k,.12+.88*road);
  c=mix(c,k,lane*(1.-smoothstep(30.,62.,w.x)));
  c=mix(c,low*(1.+dawn*.4),smoothstep(24.,84.,distance(w,eye))*.94);o=vec4(c,1.);
}`;
const RIB_V = `#version 300 es
in vec3 p;in vec4 d;uniform mat4 vp;out vec4 v;void main(){v=d;gl_Position=vp*vec4(p,1.);}`;
const RIB_F = `#version 300 es
precision highp float;in vec4 v;out vec4 o;uniform vec3 col,low;uniform float alpha;
void main(){float s=v.x,past=1.-smoothstep(-.05,.05,v.y),far=smoothstep(26.,58.,v.y);vec3 c=col*mix(.66,1.04,s);c=mix(c,col*1.06,(1.-smoothstep(.0,.1,v.z)));c=mix(c*.9,c,past);
o=vec4(mix(c,low,far),alpha*v.w*(1.-smoothstep(48.,60.,v.y)));}`;

type RGB = readonly [number, number, number];
export interface Scene {
  vp: Float32Array; eye: RGB; now: number; beat: number; form: [number, number]; mixf: number; sky: RGB; low: RGB; ground: RGB; hill: RGB; second: RGB; disc: RGB;
  horizon: number; aspect: number; moon: RGB; phase: number; dawn: number; time: number; hit: number; travel: number; road: number; hills: number;
  ribbons: { data: Float32Array; count: number; col: RGB; alpha: number }[];
}

export class Land {
  private gl: WebGL2RenderingContext;
  private prog: Record<'sky' | 'land' | 'rib', { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }>;
  private vao: WebGLVertexArrayObject[]; private bufs: WebGLBuffer[] = []; private count: number; private tex: WebGLTexture[];
  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2'); this.gl = gl;
    const link = (v: string, f: string, names: string) => {
      const p = gl.createProgram()!; for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const h = gl.createShader(t)!; gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h) ?? 'shader'); gl.attachShader(p, h); gl.deleteShader(h); }
      gl.bindAttribLocation(p, 0, 'p'); gl.bindAttribLocation(p, 1, 'd'); gl.linkProgram(p); return { p, u: Object.fromEntries(names.split(' ').map((n) => [n, gl.getUniformLocation(p, n)])) };
    };
    this.prog = { sky: link(SKY_V, SKY_F, 'sky low disc horizon aspect phase dawn time moon'), land: link(LAND_V, LAND_F, 'vp now mixf beat form A B ground hill low second eye hit travel dawn road hills'), rib: link(RIB_V, RIB_F, 'vp col low alpha') };
    const vbo = (data: Float32Array | number, use: number) => { const b = gl.createBuffer()!; this.bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); if (typeof data === 'number') gl.bufferData(gl.ARRAY_BUFFER, data, use); else gl.bufferData(gl.ARRAY_BUFFER, data as Float32Array<ArrayBuffer>, use); };
    this.vao = [0, 1, 2].map(() => gl.createVertexArray()!);
    gl.bindVertexArray(this.vao[0]); vbo(new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    // Finer rows and columns near the road, wider ones far away.
    const xs: number[] = [], zs: number[] = []; for (let x = -26; x < 34; x += 0.5) xs.push(x); for (let x = 34; x <= 110; x += 1) xs.push(x); for (let z = 13; z > -52;) { zs.push(z); z -= z > -14 ? 0.42 : 0.8; }
    const pos = new Float32Array(xs.length * zs.length * 2), idx: number[] = []; zs.forEach((z, j) => xs.forEach((x, i) => { pos[(j * xs.length + i) * 2] = x; pos[(j * xs.length + i) * 2 + 1] = z; if (i && j) { const a = j * xs.length + i, b = a - 1, c = a - xs.length, d = c - 1; idx.push(a, b, c, b, d, c); } }));
    gl.bindVertexArray(this.vao[1]); vbo(pos, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer()!; this.bufs.push(ib); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW); this.count = idx.length;
    gl.bindVertexArray(this.vao[2]); vbo(7 * 4 * 1400, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 28, 12); gl.bindVertexArray(null);
    this.tex = [gl.LINEAR, gl.NEAREST].map((f) => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; });
  }
  draw(s: Scene, a: Uint8Array, b: Uint8Array) {
    const { gl } = this; if (gl.isContextLost()) return;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.clear(gl.DEPTH_BUFFER_BIT);
    [a, b].forEach((d, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, this.tex[i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, d.length / 4, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); });
    let { p, u } = this.prog.sky; gl.useProgram(p); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.uniform3fv(u.sky, s.sky); gl.uniform3fv(u.low, s.low); gl.uniform3fv(u.disc, s.disc); gl.uniform1f(u.horizon, s.horizon); gl.uniform1f(u.aspect, s.aspect); gl.uniform1f(u.phase, s.phase); gl.uniform1f(u.dawn, s.dawn); gl.uniform1f(u.time, s.time); gl.uniform3fv(u.moon, s.moon);
    gl.bindVertexArray(this.vao[0]); gl.drawArrays(gl.TRIANGLES, 0, 3);
    ({ p, u } = this.prog.land); gl.useProgram(p); gl.enable(gl.DEPTH_TEST);
    gl.uniformMatrix4fv(u.vp, false, s.vp); gl.uniform1f(u.now, s.now); gl.uniform1f(u.mixf, s.mixf); gl.uniform1f(u.beat, s.beat); gl.uniform2fv(u.form, s.form); gl.uniform1i(u.A, 0); gl.uniform1i(u.B, 1);
    gl.uniform3fv(u.ground, s.ground); gl.uniform3fv(u.hill, s.hill); gl.uniform3fv(u.low, s.low); gl.uniform3fv(u.second, s.second); gl.uniform3fv(u.eye, s.eye); gl.uniform1f(u.hit, s.hit); gl.uniform1f(u.travel, s.travel); gl.uniform1f(u.road, s.road); gl.uniform1f(u.hills, s.hills); gl.uniform1f(u.dawn, s.dawn);
    gl.bindVertexArray(this.vao[1]); gl.drawElements(gl.TRIANGLES, this.count, gl.UNSIGNED_INT, 0);
    ({ p, u } = this.prog.rib); gl.useProgram(p); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.uniformMatrix4fv(u.vp, false, s.vp); gl.uniform3fv(u.low, s.low);
    gl.bindVertexArray(this.vao[2]); gl.bindBuffer(gl.ARRAY_BUFFER, this.bufs[3]);
    for (const r of s.ribbons) if (r.count && r.alpha > 0.01) { gl.bufferSubData(gl.ARRAY_BUFFER, 0, r.data, 0, r.count * 7); gl.uniform3fv(u.col, r.col); gl.uniform1f(u.alpha, r.alpha); gl.drawArrays(gl.TRIANGLE_STRIP, 0, r.count); }
    gl.bindVertexArray(null);
  }
  dispose() { const { gl } = this; for (const b of this.bufs) gl.deleteBuffer(b); for (const t of this.tex) gl.deleteTexture(t); for (const v of this.vao) gl.deleteVertexArray(v); for (const k of Object.values(this.prog)) gl.deleteProgram(k.p); }
}
