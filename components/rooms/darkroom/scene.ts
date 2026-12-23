/** The subject: a small night set, ray marched. One sample per pass; the lens, the shutter and the
 *  anti-aliasing are jittered, so averaging many passes gives real depth of field and motion blur. */
export const SCENE_FRAG = `#version 300 es
precision highp float;
uniform vec3 uRo; uniform mat3 uCam; uniform vec2 uRes; uniform float uSeed, uLens, uFocus, uShutter, uGain;
out vec4 o;
const vec3 MOON=vec3(-0.3330,0.1500,-0.9309);
const vec3 KEY=vec3(-0.8650,0.3650,0.3450);
float seed;
float rnd(){seed=fract(seed*1.6180339+0.317);return fract(sin(seed*91.3458)*47453.5453);}
float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=0.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=0.5;}return s;}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float shore(float x){return -1.15+0.42*sin(x*0.55+0.6)+0.16*sin(x*1.9)+0.12*fbm(vec2(x*2.,3.))-0.06;}
float boat(vec3 p){
  vec3 q=vec3(abs(p.x),p.y,abs(p.z));
  float len=0.5+q.y*1.25;
  float hull=max(max(q.z*0.93+q.x*0.34-0.10-q.y*0.55,q.x-len),max(-q.y,q.y-0.3-0.07*smoothstep(0.3,0.9,q.x)));
  float sail=max(max((q.y-0.82)*0.53+q.x*0.85,q.z*0.97+(q.y-0.9)*0.2),0.2-q.y);
  return min(hull,sail);
}
float stone(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/max(k1,1e-4);}
float tShutter;
float map(vec3 p){
  vec3 b=p-vec3(-0.25,0.0,0.25);b.xz=rot(0.42)*b.xz;
  float d=boat(b);
  vec3 s=p-vec3(-1.55+0.09*tShutter,0.015*sin(tShutter*2.),-3.3);s.xz=rot(-0.5-0.03*tShutter)*s.xz;
  d=min(d,boat(s/0.55)*0.55);
  for(int i=0;i<9;i++){float f=float(i);
    vec3 c=vec3(1.45-f*0.07-f*f*0.012+0.06*sin(f*7.),0.,0.55-f*0.82-f*f*0.04);
    vec3 q=p-c;q.x-=q.y*0.06*sin(f*3.1);
    float hh=0.62+0.34*fract(f*0.618);
    d=min(d,max(length(q.xz)-0.062-0.012*sin(q.y*23.+f)*0.3,q.y-hh+q.x*0.35));}
  d=min(d,stone(p-vec3(-1.35,0.07,1.05),vec3(0.27,0.14,0.2)));
  d=min(d,stone(p-vec3(-0.92,0.035,1.35),vec3(0.12,0.075,0.1)));
  d=min(d,stone(p-vec3(0.78,0.05,1.3),vec3(0.15,0.1,0.13)));
  return d;
}
vec3 normalAt(vec3 p){const vec2 e=vec2(1,-1)*0.0015;
  vec3 n=e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx);return n/max(length(n),1e-4);}
float march(vec3 ro,vec3 rd,float tmax){float t=0.02;for(int i=0;i<90;i++){float d=map(ro+rd*t);if(d<0.0008*t)return t;t+=d*0.8;if(t>tmax)break;}return -1.;}
float shadow(vec3 ro,vec3 rd){float r=1.,t=0.02;for(int i=0;i<48;i++){float d=map(ro+rd*t);r=min(r,28.*d/t);if(r<0.001)return 0.;t+=clamp(d,0.015,0.35);if(t>7.)break;}return clamp(r,0.,1.);}
float ridge(float az,float s,float base,float amp){return base+amp*(fbm(vec2(az*s,s))-0.35);}
vec3 sky(vec3 rd){
  float y=max(rd.y,0.);
  float L=mix(0.05,0.006,pow(y,0.45));
  float m=max(dot(rd,MOON),0.);
  L+=0.11*pow(m,30.)+0.35*pow(m,600.);
  vec2 cp=rd.xz/(rd.y+0.12);cp.x+=0.02*tShutter;
  float cl=smoothstep(0.48,0.85,fbm(cp*vec2(0.55,1.9)));
  L*=1.+cl*(0.25+2.2*pow(m,12.));
  float disc=smoothstep(0.99936,0.99952,dot(rd,MOON));
  if(disc>0.){vec3 r=normalize(cross(MOON,vec3(0,1,0)));vec3 u=cross(r,MOON);vec2 mp=vec2(dot(rd,r),dot(rd,u))*40.;
    L=mix(L,2.6*(0.55+0.6*fbm(mp*2.3+5.))*(1.-0.5*cl),disc);}
  float az=atan(rd.x,-rd.z),el=rd.y;
  float far=ridge(az,4.,0.055,0.11),near=ridge(az+2.,6.5,0.022,0.07);
  L=mix(L,0.028,1.-smoothstep(-0.0015,0.0015,el-far));
  L=mix(L,0.008+0.02*exp(-max(el,0.)*90.),1.-smoothstep(-0.0015,0.0015,el-near));
  return vec3(L);
}
float objShade(vec3 p,vec3 rd){
  vec3 n=normalAt(p);
  bool paper=p.y>0.0 && (map(p)<0.01) && (length(p.xz-vec2(-0.25,0.25))<1.05 || (p.z<-2.5 && p.x<-0.5));
  bool post=p.x>0.0 && length(p.xz-vec2(0.78,1.3))>0.2 && !paper;
  float alb=paper?0.82*(0.93+0.1*fbm(p.xy*38.)):post?0.11*(0.6+0.8*noise(vec2(atan(p.x,p.z)*60.,p.y*5.))):0.09+0.1*fbm(p.xz*22.);
  float dif=max(dot(n,KEY),0.)*shadow(p+n*0.004,KEY);
  if(paper){alb*=1.-0.22*(1.-smoothstep(0.002,0.012,abs(p.y-0.3)));dif*=1.25;}
  float amb=(0.55+0.45*n.y)*0.045+0.05*max(dot(n,MOON),0.);
  float bounce=0.035*max(-n.y,0.)+0.015*max(n.z,0.);
  return alb*(dif*1.05+amb+bounce)*(0.55+0.45*smoothstep(0.,0.16,p.y));
}
void main(){
  seed=h21(gl_FragCoord.xy+uSeed*17.31)+uSeed;
  tShutter=rnd()*uShutter+0.7;
  vec2 uv=(gl_FragCoord.xy+vec2(rnd(),rnd())-0.5-0.5*uRes)/uRes.y;
  vec3 rd=uCam*normalize(vec3(uv,1.45));
  vec3 ro=uRo;
  float a=rnd()*6.2832,r=sqrt(rnd())*uLens;
  vec3 fp=ro+rd*(uFocus/max(dot(rd,uCam[2]),0.2));
  ro+=uCam*vec3(cos(a)*r,sin(a)*r,0.);
  rd=normalize(fp-ro);
  float tg=rd.y<-1e-4?-ro.y/rd.y:1e5;
  float t=march(ro,rd,min(tg,22.));
  float L,dist;
  if(t>0.){vec3 p=ro+rd*t;L=objShade(p,rd);dist=t;}
  else if(tg<1e4){
    vec3 p=ro+rd*tg;dist=tg;
    float edge=p.z-shore(p.x);
    if(edge>0.){ // wet and dry sand, raked by the moon
      vec2 q=p.xz;float w=fbm(q*1.3)*2.4;
      float rip=sin((q.y*1.0+q.x*0.35)*26.+w*4.);
      float fade=exp(-tg*0.16);
      vec3 n=vec3(rip*0.16+(noise(q*55.)-0.5)*0.5,1.,rip*0.34+(noise(q*55.+9.)-0.5)*0.5);
      n=normalize(mix(vec3(0,1,0),n,fade));
      float wet=1.-smoothstep(0.03,0.38,edge);
      float alb=(0.12+0.08*fbm(q*5.)+0.12*step(0.93,noise(q*70.)))*mix(1.,0.4,wet);
      float sh=shadow(p+vec3(0,0.003,0),KEY);
      float ao=clamp(map(p+vec3(0,0.09,0))/0.09,0.,1.);
      L=alb*(max(dot(n,KEY),0.)*sh*1.25+0.04*(0.35+0.65*ao));
      if(wet>0.){vec3 rr=reflect(rd,n);L+=wet*0.45*sky(vec3(rr.x,abs(rr.y),rr.z)).x*pow(1.-max(-rd.y,0.),3.);}
      L+=0.1*smoothstep(0.55,1.,noise(q*9.+2.))*(1.-smoothstep(0.0,0.05,edge));
    } else {
      vec2 q=p.xz;float T=tShutter;
      float fade=1./(1.+tg*0.12);
      vec2 g=vec2(0);
      for(int i=0;i<4;i++){float f=float(i);vec2 dir=vec2(sin(f*2.4+0.3),cos(f*2.4+0.3));
        float fq=3.2*pow(1.9,f),ph=dot(q,dir)*fq+T*sqrt(fq)*2.3+noise(q*0.9+f)*5.;
        g+=dir*cos(ph)*0.022*pow(0.72,f);}
      g*=fade*(0.35+0.9*smoothstep(0.35,0.75,fbm(q*0.35+4.)));
      vec3 n=normalize(vec3(-g.x,1.,-g.y));
      vec3 rr=reflect(rd,n);rr.y=abs(rr.y);
      float th=march(p+vec3(0,0.002,0),rr,14.);
      float refl=th>0.?objShade(p+rr*th,rr):sky(rr).x;
      float fr=0.12+0.88*pow(1.-max(dot(n,-rd),0.),4.);
      L=refl*fr+0.003;
      L+=1.4*pow(max(dot(rr,MOON),0.),1400.)+0.12*pow(max(dot(rr,MOON),0.),90.);
    }
  } else { L=sky(rd).x;dist=60.; }
  if(dist<50.){
    float fog=1.-exp(-max(dist-2.5,0.)*0.028);
    float mist=smoothstep(4.,15.,dist)*exp(-max(ro.y+rd.y*dist,0.)*4.5)*(0.35+0.65*fbm((ro+rd*dist).xz*0.3+vec2(tShutter*0.05,0.)));
    float m=max(dot(rd,MOON),0.);
    L=mix(L,0.038+0.09*pow(m,8.),clamp(fog+mist*0.75,0.,0.92));
  }
  o=vec4(vec3(L*uGain),dist);
}`;
