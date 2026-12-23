import { CURVE_GLSL, STD_PRINT } from './curve';

export const VERT = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;

const HEAD = `#version 300 es
precision highp float;
precision highp sampler2D;
out vec4 o;
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float box(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
`;

/** The card in the beam, in paper units (x 0..1.5, y 0..1): a soft shadow of a paddle, or a card with a hole. */
const CARD = `
uniform vec2 uCard; uniform int uTool; uniform float uSize;
float lightAt(vec2 p){
  if(uTool==0)return 1.;
  vec2 q=p-uCard;
  float wob=0.035*(noise(q*9.+3.)-0.5);
  if(uTool==1){ // a thin paddle on a wire
    float d=length(q*vec2(1.,1.18))-uSize+wob;
    float wire=box(q-vec2(0.62,-0.62)*0.95,vec2(0.6,0.006),0.004);
    vec2 rq=mat2(0.707,0.707,-0.707,0.707)*(q-vec2(uSize*0.6,-uSize*0.6));
    wire=box(rq-vec2(0.7,0.),vec2(0.7,0.007),0.005);
    return 1.-0.94*(1.-smoothstep(-0.05,0.05,d))-0.45*(1.-smoothstep(-0.012,0.018,wire));
  }
  float d=length(q*vec2(1.,1.15))-uSize*0.85+wob;
  return 0.03+0.97*(1.-smoothstep(-0.055,0.055,d));
}`;

/** R: seconds of light the paper has had. G: seconds of development, faster where the liquid moves. */
export const SHEET_FRAG = `${HEAD}${CARD}
uniform sampler2D uPrev, uWave; uniform float uExpose, uDev, uDt; uniform vec2 uRes;
void main(){
  vec2 uv=gl_FragCoord.xy/uRes;
  vec4 s=texelFetch(uPrev,ivec2(gl_FragCoord.xy),0);
  if(uExpose>0.)s.r+=uExpose*lightAt(uv*vec2(1.5,1.));
  if(uDev>0.){vec4 w=texture(uWave,uv);s.g+=uDev*(0.82+0.3*noise(uv*vec2(5.,3.3))+min(2.2,abs(w.r-w.g)*55.));}
  o=s;
}`;

/** Height field (r now, g before) for the developer. */
export const WAVE_FRAG = `${HEAD}
uniform sampler2D uPrev; uniform vec4 uPush; uniform float uForce, uSlosh;
void main(){
  ivec2 c=ivec2(gl_FragCoord.xy),n=textureSize(uPrev,0)-1;
  vec4 s=texelFetch(uPrev,c,0);
  float sum=texelFetch(uPrev,clamp(c+ivec2(1,0),ivec2(0),n),0).r+texelFetch(uPrev,clamp(c-ivec2(1,0),ivec2(0),n),0).r
    +texelFetch(uPrev,clamp(c+ivec2(0,1),ivec2(0),n),0).r+texelFetch(uPrev,clamp(c-ivec2(0,1),ivec2(0),n),0).r;
  float h=(sum*0.5-s.g)*0.986;
  vec2 p=gl_FragCoord.xy,a=uPush.xy,b=uPush.zw,pa=p-a,ba=b-a;
  float k=clamp(dot(pa,ba)/max(dot(ba,ba),1e-4),0.,1.);
  h+=uForce*(1.-smoothstep(2.,9.,length(pa-ba*k)));
  h+=uSlosh*(1.-smoothstep(0.,14.,p.x));
  o=vec4(clamp(h,-1.,1.),s.r,0.,1.);
}`;

/** Everything on the bench, and (uFinal) the finished print on its own for saving. */
export const BENCH_FRAG = `${HEAD}${CARD}${CURVE_GLSL}
uniform sampler2D uNeg, uSheet, uWave;
uniform vec2 uRes; uniform vec4 uRect; uniform float uTime, uRoom, uLamp, uRed, uTray, uSlide, uFinder, uFlash, uBath;
uniform int uGrade, uFinal, uStage;
const vec3 SAFE=vec3(1.,0.0232,0.0060);
float grain(vec2 p){
  vec2 i=floor(p),f=fract(p);float best=9.,v=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);
    vec2 j=vec2(h21(i+g),h21(i+g+19.7));vec2 d=g+j-f;float dd=dot(d,d);
    if(dd<best){best=dd;v=h21(i+g+41.3);}}
  return (v-0.5)*(1.-0.6*smoothstep(0.15,0.8,best));
}
float negT(vec2 uv){return pow(10.,-(filmD(texture(uNeg,uv).r)-DREF));}
/* reflectance of the sheet at uv (0..1 over the whole paper, border included) */
float paperR(vec2 uv,out float inImage){
  const float B=0.045;
  vec2 iuv=(uv-vec2(B/1.5,B))/vec2(1.-2.*B/1.5,1.-2.*B);
  vec2 aa=fwidth(iuv);
  vec2 in2=smoothstep(vec2(0.),aa+1e-5,iuv)*smoothstep(vec2(0.),aa+1e-5,1.-iuv);
  inImage=in2.x*in2.y;
  vec4 s=texture(uSheet,uv);
  float fibre=(noise(uv*vec2(900.,600.))-0.5)*0.022+(noise(uv*vec2(230.,155.))-0.5)*0.016;
  float E=s.r*negT(clamp(iuv,0.,1.))*inImage/${STD_PRINT.toFixed(1)};
  float D=developed(log(max(E,1e-5))/log(10.),uGrade,s.g);
  float silver=clamp((D-0.05)*(2.12-D),0.,1.2);
  D+=grain(iuv*vec2(610.,407.))*0.2*silver*inImage;
  D+=grain(iuv*vec2(1500.,1000.))*0.07*silver*inImage;
  return pow(10.,-max(D,0.04))*(1.+fibre);
}
vec3 toSRGB(vec3 c){c=max(c,0.);return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-0.055,step(0.0031308,c));}
void main(){
  if(uFinal==1){
    vec2 uv=gl_FragCoord.xy/uRes;float im;float R=paperR(uv,im);
    o=vec4(toSRGB(R*vec3(1.,0.975,0.94)),1.);return;
  }
  vec2 px=gl_FragCoord.xy;
  vec2 c=uRect.xy+uRect.zw*0.5,half_=uRect.zw*0.5;
  float unit=uRect.w;
  vec2 p=(px-c)/unit;
  /* the bench under the safelight, which hangs up and to the right */
  vec2 lamp=vec2(uRes.x*0.93,uRes.y*1.02);
  float ld=length(px-lamp)/length(uRes);
  float safe=0.012+0.06/(1.+ld*ld*26.);
  float tex=noise(px*vec2(0.004,0.11))*0.5+noise(px*0.35)*0.5;
  vec3 room=vec3(0.82,0.77,0.69)*uRoom*(1.-0.55*smoothstep(0.1,0.95,length((px-c)/uRes)));
  vec3 col=(0.55+0.5*tex)*(SAFE*safe*(1.-uRoom)*0.55+room*0.02);
  col+=SAFE*0.02/(1.+ld*ld*300.)*(1.-uRoom);

  /* the beam from the enlarger */
  float top=uRes.y, bottom=c.y+half_.y;
  if(uStage==1){
    float k=clamp((px.y-bottom)/max(top-bottom,1.),0.,1.);
    float w=mix(half_.x,unit*0.09,k);
    float beam=(1.-smoothstep(-unit*0.02,unit*0.05,abs(px.x-c.x)-w))*step(bottom,px.y);
    float dust=0.75+0.5*noise(px*0.02+vec2(0.,uTime*0.6))*noise(px*0.006-vec2(uTime*0.11,0.));
    col+=(vec3(0.75,0.7,0.62)*uLamp*0.05+SAFE*uRed*0.012)*beam*dust*(0.4+k);
  }

  float sh=box(px-c-vec2(-0.02,-0.03)*unit,half_,2.);
  if(uTray<0.5) col*=1.-0.6*(1.-smoothstep(-2.,unit*0.09,sh));

  if(uStage==0){
    /* the ground glass: the camera's view, in greys, with frame lines and a focusing ring */
    vec2 uv=(px-uRect.xy)/uRect.zw;
    float d=box(px-c,half_,6.);
    col*=1.-0.7*(1.-smoothstep(0.,unit*0.12,d));
    if(d<0.){
      vec2 v=uv-0.5;
      float L=texture(uNeg,uv).r;
      float g=clamp((2.3*L)/(1.+1.7*L)*1.35,0.,1.)*(1.-0.45*dot(v,v));
      vec3 view=vec3(pow(g,1.02))+(h21(px+fract(uTime))-0.5)*0.008*(1.-uFinder);
      vec2 m=abs(v)-vec2(0.455,0.43);
      float lw=1.2/unit;
      float corner=max(step(abs(m.x),lw)*step(-0.07,m.y)*step(m.y,lw),step(abs(m.y),lw*1.5)*step(-0.05,m.x)*step(m.x,lw));
      view=mix(view,vec3(0.6),corner*0.8);
      float ring=abs(length(px-c)-unit*0.07)-0.6;
      view=mix(view,vec3(0.75),(1.-smoothstep(0.,1.,ring))*0.35);
      col=view+uFlash;
    }
    o=vec4(toSRGB(col),1.);return;
  }

  /* the tray and its liquid */
  vec2 uv=(px-uRect.xy)/uRect.zw;
  float inside=0.; vec2 grad=vec2(0.);
  if(uTray>0.5){
    vec2 th=half_+unit*0.075;
    float d=box(px-c,th,unit*0.07);
    col*=1.-0.65*(1.-smoothstep(0.,unit*0.14,box(px-c+vec2(0.03,0.05)*unit,th+unit*0.03,unit*0.09)));
    float wall=unit*0.032;
    if(d<wall){
      if(d<0.){ inside=1.; vec3 bottomC=(SAFE*(1.-uRoom)*safe*0.5+room*0.09)*(0.9+0.1*smoothstep(0.3,0.9,abs(sin(px.x/unit*38.))));
        col=bottomC; }
      else { float t=d/wall; col=(SAFE*(1.-uRoom)*safe+room*0.55)*(0.25+1.1*pow(1.-abs(t-0.45)*1.8,3.)*step(abs(t-0.45),0.55)); }
    }
    if(inside>0.){
      vec2 wuv=(px-(c-th))/(2.*th); vec2 e=1./vec2(textureSize(uWave,0));
      grad=vec2(texture(uWave,wuv+vec2(e.x,0)).r-texture(uWave,wuv-vec2(e.x,0)).r,texture(uWave,wuv+vec2(0,e.y)).r-texture(uWave,wuv-vec2(0,e.y)).r);
      // a slow swell even at rest, so the surface is there to see
      grad+=vec2(cos(wuv.x*9.+wuv.y*4.+uTime*1.3),cos(wuv.y*11.-wuv.x*3.-uTime*1.1))*0.006;
      uv+=grad*0.16;
      uv.y-=uSlide;
    }
  }
  vec2 pp=(uv-0.5)*uRect.zw;
  float pd=box(pp,half_,2.);
  float cover=(1.-smoothstep(-1.,0.5,pd))*(uTray>0.5?inside:1.);
  if(uTray>0.5&&inside>0.) col*=1.-0.4*(1.-smoothstep(0.,unit*0.04,box(pp+vec2(-0.015,0.02)*unit,half_,4.)));
  if(cover>0.){
    float im; float R=paperR(uv,im);
    vec3 illum=SAFE*(1.-uRoom)*(uTray>0.5?0.34+safe*2.2:0.1+safe*1.4)+room*1.02;
    vec3 pc=R*illum;
    if(uStage==1){
      /* the projected negative: white light while the timer runs, red filter while composing */
      const float B=0.045;
      vec2 iuv=(uv-vec2(B/1.5,B))/vec2(1.-2.*B/1.5,1.-2.*B);
      float T=negT(clamp(iuv,0.,1.));
      float show=pow(T/(T+1.1),1.25)*im;
      float card=lightAt(uv*vec2(1.5,1.));
      float fall=1.-0.35*dot(uv-0.5,uv-0.5);
      pc+=R*fall*show*card*(vec3(1.,0.93,0.82)*uLamp*1.25+SAFE*uRed*(1.-uLamp)*0.6);
      pc+=R*fall*card*SAFE*uRed*(1.-uLamp)*0.025*im;
      if(uTool==2&&uLamp<0.5) pc+=SAFE*(1.-smoothstep(0.,0.008,abs(length((uv*vec2(1.5,1.)-uCard)*vec2(1.,1.15))-uSize*0.85)))*0.5;
    }
    col=mix(col,pc,cover);
  }
  if(uTray>0.5&&inside>0.){
    vec3 n=normalize(vec3(-grad*7.,1.));
    vec3 l=normalize(vec3((lamp-px)/length(uRes),0.55));
    float spec=pow(max(dot(reflect(-l,n),vec3(0,0,1)),0.),30.);
    col+=(SAFE*(1.-uRoom)*0.45+room*0.3)*spec*smoothstep(0.008,0.08,length(grad));
    col*=clamp(1.+dot(grad,vec2(3.5,4.5)),0.45,1.9);
    col+=SAFE*(1.-uRoom)*0.05*max(dot(grad,vec2(3.,4.)),0.);
    /* the safelight's own reflection lying on the liquid */
    vec2 lr=(uv-vec2(0.86,0.9))*vec2(1.5,1.)+grad*2.2;
    col+=SAFE*(1.-uRoom)*0.16*(1.-smoothstep(0.02,0.16,length(lr*vec2(1.,2.2))));
    vec2 th=half_+unit*0.075;
    float men=1.-smoothstep(0.,unit*0.018,abs(box(px-c,th-unit*0.012,unit*0.06)));
    col+=(SAFE*(1.-uRoom)*0.05+room*0.08)*men*smoothstep(-0.2,0.8,dot((px-c)/th,vec2(0.6,0.8)));
    col*=mix(vec3(1.),vec3(1.,0.96,0.9),uBath);
  }
  col+=(h21(px)-0.5)*0.0015;
  o=vec4(toSRGB(col),1.);
}`;
