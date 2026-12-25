import * as THREE from 'three';
const NOISE = `
 float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
 float n2(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
 float fbm(vec2 p){ float a=0.,w=.5; for(int i=0;i<4;i++){ a+=w*n2(p); p=p*2.03+17.1; w*=.5; } return a; }`;
export const shared = { uTime: { value: 0 } };
function patch(m: THREE.MeshStandardMaterial, key: string, color: string, extra: Record<string, THREE.IUniform> = {}, decl = '') {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, extra);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN; varying vec3 vL;').replace('#include <fog_vertex>', `#include <fog_vertex>
      vec4 wp0 = vec4(position,1.); vec3 wn0 = normal; vL = position;
      #ifdef USE_INSTANCING
        wp0 = instanceMatrix*wp0; wn0 = mat3(instanceMatrix)*wn0;
      #endif
      vW = (modelMatrix*wp0).xyz; vWN = normalize(mat3(modelMatrix)*wn0);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vWN; varying vec3 vL; uniform float uTime; ${decl}${NOISE}`).replace('#include <color_fragment>', color);
  };
  m.customProgramCacheKey = () => key; return m;
}
const C = (h: string) => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };

/** 윗면은 풀 또는 모래, 옆면은 층진 바위 */
export const groundMat = (kind: 'sand' | 'grass' | 'rock') => patch(new THREE.MeshStandardMaterial({ roughness: 0.96, envMapIntensity: 0.5 }), 'g-' + kind, `
  float up = smoothstep(.55,.8,vWN.y); float f1 = fbm(vW.xz*.55), f2 = fbm(vW.xz*3.1), gr = n2(vW.xz*34.);
  vec3 top; ${kind === 'sand' ? `
    top = mix(${C('#d9c296')}, ${C('#efdfbd')}, f1*.9+f2*.25);
    float rip = sin((vW.z+sin(vW.x*.6)*.8+f1*2.5)*7.)*.5+.5; top *= .965+.05*rip+.03*(gr-.5);
    float wet = smoothstep(4.5,.0, min(16.-abs(vW.x), 42.-vW.z)-1.6*f1); top = mix(top, ${C('#cdb48c')}, wet*.55);` : `
    vec3 gA = ${kind === 'grass' ? C('#8fae74') : C('#9fae80')}, gB = ${kind === 'grass' ? C('#b7c98c') : C('#c3c99a')};
    top = mix(gA, gB, smoothstep(.25,.75,f1*.75+f2*.35)); top *= .93+.14*gr;
    float px = abs(vW.x + sin(vW.z*.35)*.35) ; float path = 1.-smoothstep(1.7,2.5,px+(f2-.5)*1.1);
    float ring = length(vW.xz-vec2(0.,-18.)); path = max(path, 1.-smoothstep(3.3,4.2,ring+(f2-.5)*.9));
    top = mix(top, mix(${C('#e2d0aa')}, ${C('#f0e2c4')}, f2), path*.92);`}
  float st = sin(vW.y*7.+fbm(vW.xz*.7+vW.y)*4.); vec3 side = mix(${C('#b39c86')}, ${C('#d6c3a8')}, .5+.5*st*(.5+f1)); side *= .8+.3*n2(vec2(vW.x+vW.z,vW.y*2.)*3.);
  ${kind === 'sand' ? '' : `float lip = smoothstep(-.42,-.05, vL.y + .22*n2(vec2(vW.x+vW.z,1.)*3.4)); side = mix(side, ${C('#7f9d68')}, lip);`}
  side = mix(${C('#5f8a86')}, side, smoothstep(-.9,.5,vW.y));
  diffuseColor.rgb = mix(side, top, up);`);

export const woodMat = (tone: 'dock' | 'crate' | 'dark' = 'dock') => patch(new THREE.MeshStandardMaterial({ roughness: 0.85, envMapIntensity: 0.5 }), 'w-' + tone, `
  vec3 an = abs(vWN); vec2 q = an.y>.6 ? vW.zx : (an.x>.6 ? vW.yz : vW.yx); ${tone === 'crate' ? 'q = an.y>.6 ? vL.zx : (an.x>.6 ? vL.yz : vL.yx); q*=1.;' : ''}
  float bw = ${tone === 'crate' ? '.24' : '.52'}; float id = floor(q.x/bw), e = abs(fract(q.x/bw)-.5)*2.; float g = n2(vec2(q.x*26.+id*7., q.y*1.6+id*13.));
  vec3 a = ${tone === 'dark' ? C('#7a5a43') : C('#b98d66')}, b = ${tone === 'dark' ? C('#9b7557') : C('#dfbd93')};
  vec3 c = mix(a,b,.25+.55*h21(vec2(id,3.))+.35*(g-.5)); c *= mix(1.,.45,smoothstep(.93,1.,e)); diffuseColor.rgb = c;`);

export const leafMat = (a: string, b: string, key: string) => patch(new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.5 }), 'l-' + key, `
  float v = n2(vW.xz*2.3+vW.y*2.); float tipv = clamp(vL.y*3.,0.,1.); diffuseColor.rgb = mix(${C(a)}, ${C(b)}, v*.6+tipv*.45) * (.72+.28*clamp((vW.y-1.6)/2.,0.,1.));`);

export const stripeMat = () => patch(new THREE.MeshStandardMaterial({ roughness: 0.62, envMapIntensity: 0.6, side: THREE.DoubleSide }), 'balloon', `
  float an = atan(vL.x, vL.z)/6.28318*12.; float st = step(.5, fract(an*.5)); float seam = 1.-smoothstep(.0,.05,abs(fract(an)-.5)-.45+.05)*.0;
  vec3 co = ${C('#ea7a63')}, cr = ${C('#f7e7cf')}; vec3 c = mix(co, cr, st); float band = smoothstep(.02,.0,abs(vL.y-3.6)-.55); c = mix(c, ${C('#4f9c98')}, band*.92);
  float ed = abs(fract(an*1.)-.5)*2.; c *= mix(1.,.82,smoothstep(.93,1.,ed)); diffuseColor.rgb = c*seam;`);

export function hatchMat(dir: [number, number]) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { ...shared, uK: { value: 0 }, uD: { value: new THREE.Vector2(...dir) } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `varying vec3 vW; uniform float uTime,uK; uniform vec2 uD; void main(){ vec2 s=vec2(-uD.y,uD.x); float a=dot(vW.xz,uD), b=dot(vW.xz,s); float v=fract((a+abs(fract(b/3.)-.5)*2.2)/1.7-uTime*.9);
      float st=smoothstep(.46,.5,v)*(1.-smoothstep(.96,1.,v)); vec3 c=mix(vec3(.95,.93,.88),vec3(.86,.22,.16),st); gl_FragColor=vec4(c,(.22+.6*st)*(.35+.65*uK));\n#include <colorspace_fragment>\n }` });
}

/** 하늘과 바다가 함께 쓰는 시간대 색 */
export const tod = { uZen: { value: new THREE.Color('#4b95b5') }, uHor: { value: new THREE.Color('#f7dfbd') }, uSunC: { value: new THREE.Color('#ffdfae') }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uNight: { value: 0 } };
export function skyMesh() {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...shared, ...tod },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun,uZen,uHor,uSunC; uniform float uTime,uNight; ${NOISE}
     void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); float s=max(dot(d,normalize(uSun)),0.); float side=pow(max(dot(normalize(d.xz+1e-4),normalize(uSun.xz+1e-4)),0.),2.);
      vec3 hor=mix(mix(uHor,uZen,.42),uHor*1.12,side); vec3 c=mix(hor,uZen,pow(y,.48)); c=mix(c,uHor*1.25,pow(1.-y,9.)*(.25+.55*side));
      vec2 uv=d.xz/(d.y+.13)*vec2(.75,1.25)+uTime*.005; float f=fbm(uv*1.05+fbm(uv*.7)*1.4), f2=fbm((uv+normalize(uSun.xz+1e-4)*.16)*1.05+fbm(uv*.7)*1.4); float cl=smoothstep(.46,.74,f)*smoothstep(.01,.16,d.y);
      float lit=clamp(.55+(f-f2)*4.5,0.,1.); vec3 cc=mix(mix(uZen,uHor,.45)*.82,uSunC*1.12,lit*(.35+.65*side)+.12); cc+=uSunC*pow(s,8.)*.55*(1.-cl*.5); c=mix(c,cc,cl*.88);
      c+=uSunC*(pow(s,900.)*26.+pow(s,60.)*.5+pow(s,7.)*.2); float st=step(.9975,h21(floor(d.xz/(d.y+.4)*190.)))*uNight*smoothstep(.25,.6,d.y)*(1.-cl); c+=st*.9; gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
  const k = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); k.frustumCulled = false; k.renderOrder = -10; return k;
}

export function seaMesh(foam: THREE.Texture, seg = 120) {
  const m = new THREE.ShaderMaterial({ fog: false, uniforms: { ...shared, ...tod, uFoam: { value: foam } },
    vertexShader: `varying vec3 vW; uniform float uTime; void main(){ vec4 w=modelMatrix*vec4(position,1.); w.y+=sin(w.x*.35+uTime)*.06+cos(w.z*.28+uTime*.8)*.06; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `varying vec3 vW; uniform float uTime,uNight; uniform sampler2D uFoam; uniform vec3 uSun,uZen,uHor,uSunC; ${NOISE}
     float hgt(vec2 p){ return fbm(p*.42+vec2(uTime*.11,uTime*.07))+.5*fbm(p*1.3-vec2(uTime*.13,-uTime*.09)); }
     void main(){ vec2 p=vW.xz; float d0=length(cameraPosition-vW), e=.08+d0*.006; float h=hgt(p); vec3 n=normalize(vec3(h-hgt(p+vec2(e,0.)),e*(2.0+d0*.035),h-hgt(p+vec2(0.,e))));
      vec3 v=normalize(cameraPosition-vW), sd=normalize(uSun); float fr=.03+.80*pow(1.-max(dot(n,v),0.),4.);
      vec2 uv=(p-vec2(0.,-4.))/vec2(96.,144.)+.5; float ds=9.; if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.) ds=texture2D(uFoam,uv).r*12.;
      float day=clamp(uSun.y*1.6+.35,.35,1.); vec3 deep=mix(${C('#14606e')},uZen*.5,.35)*day, shal=${C('#5fc4b6')}*mix(vec3(1.),uSunC,.35)*day; vec3 c=mix(shal,deep,smoothstep(0.,8.5,ds+(h-.6)*2.)); c+=(h-.72)*.16*day;
      vec3 r=reflect(-v,n); float sideR=pow(max(dot(normalize(r.xz+1e-4),normalize(uSun.xz+1e-4)),0.),2.); vec3 sky=mix(mix(uHor,uZen,.45),uHor*1.1,sideR); sky=mix(sky,uZen,pow(max(r.y,0.),.55)*.8); c=mix(c,sky,fr);
      float gl=max(dot(r,sd),0.); c+=uSunC*(pow(gl,420.)*9.+pow(gl,60.)*.55);
      float w1=sin(ds*5.5-uTime*1.5+fbm(p*1.2)*5.); float foam=smoothstep(.55,.95,w1)*smoothstep(2.6,.2,ds)*smoothstep(.3,.6,n2(p*3.+uTime*.2)); foam=max(foam,smoothstep(.42,.12,ds+(n2(p*4.)-.5)*.3)); c=mix(c,mix(vec3(.95,.97,.94),uSunC,.35)*day,foam*.8);
      float far=smoothstep(70.,300.,d0); vec3 hz=mix(mix(uHor,uZen,.42),uHor*1.15,pow(max(dot(normalize(-v.xz),normalize(uSun.xz+1e-4)),0.),2.)); c=mix(c,hz,far); gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }` });
  const k = new THREE.Mesh(new THREE.PlaneGeometry(700, 700, seg, seg).rotateX(-Math.PI / 2), m); k.position.y = -0.6; return k;
}
