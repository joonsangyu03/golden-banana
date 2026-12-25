import * as THREE from 'three';
/** 시네마틱 후처리: HDR → 번짐 → 빛줄기 → 필름 톤, 색 분리, 비네트, 입자 */
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  private hdr: THREE.WebGLRenderTarget; private chain: THREE.WebGLRenderTarget[] = []; private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); private sc = new THREE.Scene(); private cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private down: THREE.ShaderMaterial; private up: THREE.ShaderMaterial; private fin: THREE.ShaderMaterial; bloom = 0.42; shafts = 0; sunScreen = new THREE.Vector2(0.5, 0.8); warmth = 0; focus = 0;
  constructor(private r: THREE.WebGLRenderer, samples: number) {
    this.hdr = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples }); for (let i = 0; i < 5; i++) this.chain.push(new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }));
    const mk = (u: Record<string, THREE.IUniform>, f: string, add = false) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false, ...(add ? { blending: THREE.AdditiveBlending, transparent: true } : {}) });
    this.down = mk({ t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=min(texture2D(t,vUv+o*px).rgb,vec3(24.)); if(!(c.r+c.g+c.b>=0.&&c.r+c.g+c.b<99.)) c=vec3(0.); if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.95,2.2,l); } return c; } void main(){ gl_FragColor=vec4(s(vec2(0.))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.1875,1.); }`);
    this.up = mk({ t: { value: null }, px: { value: new THREE.Vector2() } }, `varying vec2 vUv; uniform sampler2D t; uniform vec2 px; vec3 s(float x,float y){ return texture2D(t,vUv+vec2(x,y)*px).rgb; } void main(){ gl_FragColor=vec4((s(0.,0.)*4.+(s(1.,0.)+s(-1.,0.)+s(0.,1.)+s(0.,-1.))*2.+s(1.,1.)+s(-1.,1.)+s(1.,-1.)+s(-1.,-1.))/16.*.85,1.); }`, true);
    this.fin = mk({ t: { value: null }, b: { value: null }, m: { value: null }, uB: { value: 0 }, uS: { value: 0 }, uSun: { value: new THREE.Vector2() }, uT: { value: 0 }, uW: { value: 0 }, uA: { value: 1.7 }, uE: { value: 0.92 }, uSc: { value: new THREE.Color() }, uF: { value: 0 } }, `varying vec2 vUv; uniform sampler2D t,b,m; uniform float uB,uS,uT,uW,uA,uE,uF; uniform vec2 uSun; uniform vec3 uSc;
      vec3 aces(vec3 c){ c*=uE/.6; c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c; vec3 a=c*(c+.0245786)-.000090537, d=c*(.983729*c+.432951)+.238081; c=a/d; return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 q=vUv-.5; float r2=dot(q*vec2(uA,1.),q*vec2(uA,1.)); vec2 ca=q*r2*.0045; vec3 c=vec3(texture2D(t,vUv-ca).r,texture2D(t,vUv).g,texture2D(t,vUv+ca).b);
        if(!(c.r+c.g+c.b>=0.&&c.r+c.g+c.b<9999.)) c=texture2D(b,vUv).rgb; if(uF>.01){ float k=uF*smoothstep(.10,.42,abs(vUv.y-.52)); c=mix(c,texture2D(m,vUv).rgb,k); }
        c+=texture2D(b,vUv).rgb*uB;
        if(uS>.01){ vec2 d=(uSun-vUv)/26.; vec2 p=vUv+d*h(vUv*91.+uT); vec3 g=vec3(0.); float w=1.; for(int i=0;i<24;i++){ g+=min(texture2D(b,clamp(p,.002,.998)).rgb,vec3(.9))*w; w*=.945; p+=d; } c+=g/24.*uS*uSc; }
        c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722));
        c=mix(c,c*vec3(.90,1.0,1.10),(1.-smoothstep(.0,.42,l))*.55); c=mix(c,c*vec3(1.07,1.0,.90),smoothstep(.45,1.,l)*(.45+.4*uW)); // 그늘은 청록, 빛은 호박색
        c=mix(c,c*c*(3.-2.*c),.24); c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.10);
        c*=1.-smoothstep(.16,.95,r2)*.52; c=pow(max(c,0.),vec3(1./2.2)); c+=(h(gl_FragCoord.xy*.37+fract(uT)*61.)-.5)*.018; gl_FragColor=vec4(c,1.); }`);
    this.sc.add(this.quad); this.quad.frustumCulled = false;
  }
  size(w: number, h: number) { this.hdr.setSize(w, h); this.chain.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1)))); this.fin.uniforms.uA.value = w / h; }
  private pass(m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null, clear = true) { this.quad.material = m; this.r.setRenderTarget(to); this.r.autoClear = clear; this.r.render(this.sc, this.cam); this.r.autoClear = true; }
  render(scene: THREE.Scene, cam: THREE.Camera, t: number, exposure: number, sunColor: THREE.Color) {
    const r = this.r; r.setRenderTarget(this.hdr); r.render(scene, cam); const px = (x: THREE.WebGLRenderTarget) => new THREE.Vector2(1 / x.width, 1 / x.height);
    let src = this.hdr; this.chain.forEach((d, i) => { const u = this.down.uniforms; u.t.value = src.texture; u.px.value = px(src); u.first.value = i ? 0 : 1; this.pass(this.down, d); src = d; });
    for (let i = this.chain.length - 1; i > 0; i--) { const u = this.up.uniforms; u.t.value = this.chain[i].texture; u.px.value = px(this.chain[i]); this.pass(this.up, this.chain[i - 1], false); }
    const f = this.fin.uniforms; f.t.value = this.hdr.texture; f.b.value = this.chain[0].texture; f.m.value = this.chain[0].texture; f.uB.value = this.bloom; f.uS.value = this.shafts; f.uSun.value.copy(this.sunScreen); f.uT.value = t % 10; f.uW.value = this.warmth; f.uE.value = exposure; f.uSc.value.copy(sunColor); f.uF.value = 0; void this.focus; this.pass(this.fin, null); r.setRenderTarget(null);
  }
}
