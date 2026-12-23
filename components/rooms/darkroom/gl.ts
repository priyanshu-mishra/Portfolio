export interface Tex { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number }
export interface Prog { p: WebGLProgram; u: (name: string) => WebGLUniformLocation | null }

export function program(gl: WebGL2RenderingContext, vert: string, frag: string): Prog {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]] as const) {
    const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
    gl.attachShader(p, s); gl.deleteShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) console.error(gl.getProgramInfoLog(p));
  const cache = new Map<string, WebGLUniformLocation | null>();
  return { p, u: (n) => { let l = cache.get(n); if (l === undefined) cache.set(n, (l = gl.getUniformLocation(p, n))); return l; } };
}

export function texture(gl: WebGL2RenderingContext, w: number, h: number, format: number = gl.RGBA16F, data: Float32Array | null = null): Tex {
  const tex = gl.createTexture(), fb = gl.createFramebuffer();
  // 32-bit floats only filter with an extension; without it the sheet is sampled nearest
  const filter = format === gl.RGBA32F && !gl.getExtension('OES_texture_float_linear') ? gl.NEAREST : gl.LINEAR;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, format, w, h, 0, gl.RGBA, format === gl.RGBA8 ? gl.UNSIGNED_BYTE : gl.FLOAT, data);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, filter], [gl.TEXTURE_MAG_FILTER, filter], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { tex, fb, w, h };
}

export function drop(gl: WebGL2RenderingContext, t: Tex) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); }
