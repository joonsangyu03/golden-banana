import * as THREE from 'three';
export interface FurLook {
  root: string; tip: string; belly: string; skin: string;
  belly0: [number, number, number]; bellyR: [number, number, number];         // 배 중심(x,y,z)과 반지름
  eye: [number, number, number]; eyeR: [number, number];                       // 눈가 마스크 중심(|x|,y,z)과 반지름
  freq: number; tipPow: number;
}
export const furShared = { uTime: { value: 0 }, uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, uWind: { value: 1 } };

/** 털. shell=false면 피부 바탕, true면 겹겹이 떠 있는 털 층 */
export function furMaterial(l: FurLook, shell: boolean): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: 0.5 }); m.alphaToCoverage = shell;
  const c = (h: string) => ({ value: new THREE.Color(h) });
  const u = { ...furShared, uRoot: c(l.root), uTip: c(l.tip), uBelly: c(l.belly), uSkin: c(l.skin), uB0: { value: new THREE.Vector3(...l.belly0) }, uBR: { value: new THREE.Vector3(...l.bellyR) }, uEye: { value: new THREE.Vector3(...l.eye) }, uEyeR: { value: new THREE.Vector2(...l.eyeR) }, uFreq: { value: l.freq }, uTipPow: { value: l.tipPow } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 fur; ${shell ? 'attribute float layer;' : 'const float layer = 0.;'}
      uniform float uTime, uWind; uniform vec3 uEye; uniform vec2 uEyeR;
      varying vec3 vRest; varying float vH; varying float vLen;`)
      .replace('#include <begin_vertex>', `
      vec3 transformed = position; vRest = position; vH = layer;
      float fm = length(vec2((abs(position.x)-uEye.x)/uEyeR.x, (position.y-uEye.y)/uEyeR.y));
      float bare = position.z > uEye.z ? smoothstep(.85, 1.5, fm) : 1.;
      vLen = fur.w * bare;
      vec3 dir = normalize(normal + fur.xyz);
      vec3 sway = vec3(sin(uTime*1.7+position.y*9.), 0., cos(uTime*1.3+position.x*8.)) * .10 * uWind;
      transformed += (dir + sway*layer + vec3(0.,-.28,0.)*layer*layer) * vLen * layer;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uRoot,uTip,uBelly,uSkin,uB0,uBR,uEye,uSun; uniform vec2 uEyeR; uniform float uFreq,uTipPow;
      varying vec3 vRest; varying float vH; varying float vLen;
      vec3 h33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
      float vn(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        float a=mix(mix(mix(h33(i).x,h33(i+vec3(1,0,0)).x,f.x),mix(h33(i+vec3(0,1,0)).x,h33(i+vec3(1,1,0)).x,f.x),f.y),
          mix(mix(h33(i+vec3(0,0,1)).x,h33(i+vec3(1,0,1)).x,f.x),mix(h33(i+vec3(0,1,1)).x,h33(i+vec3(1,1,1)).x,f.x),f.y),f.z); return a; }`)
      .replace('#include <color_fragment>', `
      float fm = length(vec2((abs(vRest.x)-uEye.x)/uEyeR.x, (vRest.y-uEye.y)/uEyeR.y));
      float face = vRest.z > uEye.z ? 1.-smoothstep(.93,1.07,fm) : 0.;
      float clump = vn(vRest*22.); float px = length(fwidth(vRest)); float hs = mix(vH, .55, .4*smoothstep(.002,.008,px)); /* 멀리서는 명암 대비를 줄여 점무늬를 없앤다 */
      ${shell ? `
      if (face > .5) discard;
      float fq = uFreq/exp2(ceil(max(0.,log2(px*uFreq*.85)))); /* 멀수록 가닥을 굵게: 항상 2~3픽셀 */ vec3 q = vRest*fq, ci = floor(q); float keep = -1.;
      vec3 r = h33(ci); float dl = length((fract(q)-(.5+(r-.5)*.35)));
      float hgt = (.5+.5*r.x)*(.7+.5*clump); keep = hgt - vH;
      float w = .62*(1.-vH*.72/max(hgt,.05)); w += .25*smoothstep(.0025,.008,px)*(1.-vH);
      float fw = clamp(px*fq*.6, .02, .4); float cov = 1.-smoothstep(w-fw*.5, w+fw*.5+.04, dl); cov *= smoothstep(0.,.12,keep);
      if (vLen < .004 || cov < .2) discard; diffuseColor.a = cov;` : ''}
      vec3 bq = (vRest-uB0)/uBR; float belly = vRest.z > uB0.z ? 1.-smoothstep(.72,1.12,length(bq.xy)+(clump-.5)*.3) : 0.;
      vec3 base = mix(uRoot, uTip, pow(hs, uTipPow)*.95 + (clump-.5)*.14);
      vec3 bel = mix(uBelly*.86, min(uBelly*1.08,vec3(1.)), hs);
      vec3 fc = mix(base, bel, belly);
      fc *= mix(.8, 1.05, smoothstep(0.,.75,hs + (1.-smoothstep(0.,.03,vLen))));
      fc = mix(fc, uSkin, face);
      diffuseColor.rgb = mix(fc*.92, fc, face);`)
      .replace('#include <emissivemap_fragment>', `
      float rimv = pow(1.-abs(dot(normalize(vViewPosition), normal)), 2.5);
      vec3 sv = normalize((viewMatrix*vec4(uSun,0.)).xyz);
      float back = pow(max(dot(normalize(vViewPosition), -sv)*.5+.5,0.), 2.);
      totalEmissiveRadiance += diffuseColor.rgb * rimv * back * vH * (1.-face) * .18;`);
  };
  m.customProgramCacheKey = () => 'fur' + shell;
  return m;
}
export function shellGeometry(base: THREE.BufferGeometry, layers: number) {
  const g = new THREE.InstancedBufferGeometry(); g.index = base.index; for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.attributes[k]);
  // 앞쪽 층부터 고르게 섞어 두면 instanceCount만 줄여도 전체 길이가 유지된다
  const a = Array.from({ length: layers }, (_, i) => (i + 1) / layers).sort((x, y) => (((x * layers) % 2) - ((y * layers) % 2)) || x - y);
  g.setAttribute('layer', new THREE.InstancedBufferAttribute(new Float32Array(a), 1)); g.instanceCount = layers; return g;
}
