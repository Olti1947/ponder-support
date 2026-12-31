// Pip in 3D, live. The shapes come from docs/pip/pip.bin.gz (see export_pip.py); the poses and the
// way a pose turns the bones are the same as in the launch film's pip_char.py.
import {
  Bone, BufferAttribute, BufferGeometry, Color, DirectionalLight, Euler, Group, HemisphereLight, Matrix4, Mesh,
  MeshPhysicalMaterial, NoToneMapping, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Quaternion, Scene, Skeleton, SkinnedMesh,
  SRGBColorSpace, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const EYE_R = 0.17, EYE_SPHERE = 0.26, RAD = Math.PI / 180;
export const FRAME = 3.5;          // the canvas shows this many units; Pip is TALL units high
export const TALL = 1.75;
const MIDDLE = 0.98;               // the height the camera looks at

// Wings, in degrees: up, twist, sweep, bend; then length.
const FOLD = [-80, 0, 0, -31, 1], RAISE = [48, 42, 0, 20, 1.12];
const REST = { rot: [0, 0, 0], head: [0, 0, 0], wingL: FOLD, wingR: FOLD, look: [0.03, -0.02], squash: 1, lid: 0, eyes: 'open', prop: null, follow: 1 };
export const STATES = {
  idle: {},
  read: { look: [-0.05, -0.075], head: [7, -6, 0], follow: 0 },
  think: { look: [0.055, 0.085], head: [-5, 0, 2], prop: 'dots', follow: 0 },
  ask: { rot: [0, 0, -4], head: [0, 0, -9], wingR: RAISE, prop: 'q' },
  hint: { prop: 'bulb' },
  yay: { eyes: 'happy', wingL: RAISE, wingR: RAISE, prop: 'spark', follow: 0 },
  snooze: { eyes: 'closed', squash: 0.97, head: [5, 0, 0], prop: 'zzz', follow: 0 },
  away: { rot: [-3, 52, 0], head: [-9, 16, 0], eyes: 'closed', follow: 0 },
};

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
const q = (axis, deg) => new Quaternion().setFromAxisAngle(axis, deg * RAD);
const turn = ([pitch, yaw, roll]) => q(Z, yaw).multiply(q(Y, roll)).multiply(q(X, pitch));

async function read(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const data = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const size = new Uint32Array(data, 0, 1)[0];
  return { info: JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))), data, start: 4 + size };
}

function geometry(p, data, start) {
  const raw = new Int16Array(data, start + p.pos, p.nv * 3), pos = new Float32Array(p.nv * 3);
  for (let i = 0; i < pos.length; i++) pos[i] = raw[i] / 32767 * p.scale;
  let g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(new BufferAttribute(new Uint16Array(data, start + p.idx, p.ni), 1));
  if (p.flat) g = g.toNonIndexed();
  g.computeVertexNormals();
  return g;
}

const vinyl = (o) => new MeshPhysicalMaterial({ roughness: 0.46, specularIntensity: 0.75, clearcoat: 0.12, clearcoatRoughness: 0.45, ...o });

/** An eye's material: `color` under the eyelid's edge, the lid above it. */
function lidded(color, lid, inEye, more) {
  const m = vinyl({ color, ...more });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { lid, inEye, lidA: { value: new Color('#f6e3cb') }, lidB: { value: new Color('#d5a16b') } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 inEye; varying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = (inEye * vec4(position, 1.)).z;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float lid; uniform vec3 lidA, lidB; varying float vUp;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float above = vUp - ${(EYE_R * 1.02).toFixed(4)} + ${(EYE_R * 2.12).toFixed(4)} * lid, isLid = smoothstep(0., .004, above);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(lidB, lidA, smoothstep(0., .022, above)), isLid);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1. - isLid;');
  };
  return m;
}

export class Pip {
  static async load(canvas, url) {
    const pip = new Pip(canvas);
    pip.build(await read(url));
    return pip;
  }

  constructor(canvas) {
    const r = this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = NoToneMapping;           // keeps the brand colours as they are in the SVG
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    const s = this.scene = new Scene(), pm = new PMREMGenerator(r);
    s.environment = pm.fromScene(new RoomEnvironment(), 0.06).texture;
    s.environmentIntensity = 0.34;
    pm.dispose();
    this.camera = new PerspectiveCamera(26, 1, 1, 30);
    const d = FRAME / 2 / Math.tan(13 * RAD), el = 4 * RAD;
    this.camera.position.set(0, MIDDLE + d * Math.sin(el), d * Math.cos(el));
    this.camera.lookAt(0, MIDDLE, 0);
    this.camera.updateMatrixWorld();
    // where the soles are in the canvas, from its top, 0-1
    this.floor = (1 - new Vector3(0, 0, 0.12).project(this.camera).y) / 2;

    const lamp = (color, power, x, y, z) => { const l = new DirectionalLight(color, power); l.position.set(x, y, z); s.add(l); return l; };
    this.key = lamp('#fff0dd', 1.7, -2.6, 4.2, 4.6);
    this.fill = lamp('#a5dcd3', 0.45, 4.2, 1.4, 1.8);
    this.rim = lamp('#ffc78f', 1.2, 1.8, 3.4, -3.6);
    s.add(this.sky = new HemisphereLight('#ffffff', '#b08a66', 0.5));
    const k = this.key, c = k.shadow.camera;
    k.castShadow = true;
    k.shadow.mapSize.set(1024, 1024);
    k.shadow.radius = 7;
    k.shadow.normalBias = 0.025;
    k.shadow.bias = -0.0006;
    Object.assign(c, { left: -1.9, right: 1.9, top: 2.3, bottom: -1.9, near: 1, far: 12 });

    this.now = { rot: [0, 0, 0], head: [0, 0, 0], wingL: [...FOLD], wingR: [...FOLD], look: [0.03, -0.02], squash: 1 };
    this.speed = {};
    this.lid = { value: 0 };
    this.props = {};
    this.popped = {};
    this.state = 'idle';
    this.air = 0;                            // 0 standing, 1 flying
    this.bank = [0, 0, 0];                   // turns added in flight
    this.point = [0, 0];                     // where to look, -1..1
    this.lift = 0;
    this.kick = 0;
    this.squashSpeed = 0;
    this.extraSquash = 0;
    this.blinkAt = 2.5;
    this.waveUntil = 0;
    this.hopAt = -9;
  }

  build({ info, data, start }) {
    const up = new Group();                  // Z up, as in Blender -> Y up
    up.rotation.x = -Math.PI / 2;
    this.scene.add(up);
    const rig = this.rig = new Group();
    up.add(rig);

    const bones = this.bones = {};
    for (const n of info.order) {
      const [at, parent] = info.bones[n], b = bones[n] = new Bone();
      b.position.fromArray(at);
      if (parent) { b.position.sub(new Vector3().fromArray(info.bones[parent][0])); bones[parent].add(b); } else rig.add(b);
    }
    rig.updateMatrixWorld(true);

    const nodes = {};
    for (const [name, e] of Object.entries(info.empties)) {
      const n = nodes[name] = new Group(), m = new Matrix4().set(...e.m);
      if (e.on === 'head') {
        m.premultiply(new Matrix4().makeTranslation(...info.bones.head[0].map((v) => -v)));
        bones.head.add(n);
        m.decompose(n.position, n.quaternion, n.scale);
      } else if (e.on) {
        nodes[e.on].add(n);
        n.rotation.order = 'ZYX';
      } else {
        m.decompose(n.position, n.quaternion, n.scale);
        rig.add(n);
        const key = name.slice(4).split('.')[0];
        (this.props[key] ??= []).push(n);
        n.scale.setScalar(0.0001);
        n.visible = false;
        this.popped[name] = 0;
        n.userData.key = name;
      }
    }

    this.eyes = ['L', 'R'].map((s) => ({ aim: nodes['Pip aim.' + s], inEye: { value: nodes['Pip aim.' + s].matrix }, lines: { happy: [], closed: [] } }));
    const still = { value: new Matrix4() }, skeleton = new Skeleton(info.order.map((n) => bones[n]));
    const mats = {};
    for (const p of info.parts) {
      const g = geometry(p, data, start), color = info.mats[p.color], eye = this.eyes[p.name.includes('.L') ? 0 : 1];
      let ob;
      if (!p.on) {
        const joint = new Uint8Array(data, start + p.joint, p.nv * 2), weight = new Uint8Array(data, start + p.weight, p.nv * 2);
        const j = new Uint16Array(p.nv * 4), w = new Float32Array(p.nv * 4);
        for (let i = 0; i < p.nv; i++) for (let k = 0; k < 2; k++) { j[i * 4 + k] = joint[i * 2 + k]; w[i * 4 + k] = weight[i * 2 + k] / 255; }
        g.setAttribute('skinIndex', new BufferAttribute(j, 4));
        g.setAttribute('skinWeight', new BufferAttribute(w, 4));
        ob = new SkinnedMesh(g, mats[p.color] ??= vinyl({ color }));
        rig.add(ob);
        ob.bind(skeleton, new Matrix4());
        ob.frustumCulled = false;
      } else {
        const white = /white|glint/.test(p.name), lids = /Pip (white|pupil|glint)/.test(p.name);
        ob = new Mesh(g, lids
          ? lidded(color, this.lid, p.on.includes('aim') ? eye.inEye : still, { roughness: white ? 0.3 : 0.2, emissive: white ? '#ffffff' : '#000000', emissiveIntensity: p.name.includes('glint') ? 0.6 : 0.14 })
          : mats[p.color] ??= vinyl({ color, ...(/bulb|gold|dot|white|Prop z/.test(p.color) && { emissive: color, emissiveIntensity: /bulb/.test(p.color) ? 0.4 : 0.2 }) }));
        nodes[p.on].add(ob);
        const line = /Pip (happy|closed)/.exec(p.name);
        if (line) { eye.lines[line[1]].push(ob); ob.visible = false; }
      }
      ob.castShadow = !/glint|pupil|mark|blush/.test(p.name) && !/^Q|Dot|Spark|Z\d|Ray|Bulb/.test(p.name);
      ob.receiveShadow = true;
    }
  }

  /** Gets every material ready, also of what isn't showing yet, so nothing stutters later. */
  async warm() {
    const hidden = [];
    this.scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    await this.renderer.compileAsync(this.scene, this.camera);
    this.draw();
    for (const o of hidden) o.visible = false;
  }

  size(px) {
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(px, px, false);
  }

  /** Night: cooler, dimmer key and a warm lamp from behind. */
  mood(night) {
    this.key.intensity = 1.7 - 0.2 * night;
    this.rim.intensity = 1.2 + 1.7 * night;
    this.sky.intensity = 0.5 - 0.2 * night;
  }

  wave(t) { this.waveUntil = t + 1.5; }
  hop(t) { if (t - this.hopAt > 0.7) this.hopAt = t; }
  land() { this.squashSpeed = -4.2; }

  wing(raise, t, side) {
    const a = this.air, ph = t * 21, s = Math.sin(ph);
    const fly = [7 + 46 * s, 6 - 12 * Math.cos(ph), 12, -8 + 30 * Math.sin(ph - 1.2), 1.4];
    const w = raise.map((v, i) => v * (1 - a) + fly[i] * a);
    if (t < this.waveUntil && side > 0) w[0] += 13 * Math.sin(t * 17);
    if (this.state === 'yay') w[0] += 7 * Math.sin(t * 19);
    return w;
  }

  setWing(side, name, [upD, twist, sweep, bend, len]) {
    const T = q(X, twist), R = q(Z, sweep).multiply(q(Y, -upD)).multiply(T), H = T.clone().invert().multiply(q(Y, -bend)).multiply(T);
    if (side < 0) for (const r of [R, H]) r.set(r.x, -r.y, -r.z, r.w);
    this.bones['arm.' + name].quaternion.copy(R);
    this.bones['arm.' + name].scale.set(len, 1, 1);
    this.bones['hand.' + name].quaternion.copy(H);
  }

  /** Moves everything `dt` seconds towards the current state. `calm` skips all motion. */
  update(t, dt, calm) {
    const to = { ...REST, ...STATES[this.state] }, now = this.now;
    const spring = (v, key, i, goal, w = 13, z = 0.62) => {
      if (calm) { v[i] = goal; return; }
      const sp = this.speed[key] ??= [];
      let s = sp[i] ?? 0, x = v[i];
      for (let n = 0, h = dt / 4; n < 4; n++) { s += (w * w * (goal - x) - 2 * z * w * s) * h; x += s * h; }
      sp[i] = s; v[i] = x;
    };
    const waving = t < this.waveUntil && this.state === 'idle' && !calm;
    for (const [key, w] of [['rot', 9], ['head', 11], ['wingL', 14], ['wingR', 14]]) {
      const goal = waving && key === 'wingR' ? RAISE : waving && key === 'head' ? [0, 0, -7] : to[key];
      goal.forEach((g, i) => spring(now[key], key, i, g, w, key === 'rot' ? 0.75 : 0.62));
    }
    const f = to.follow * (1 - this.air), [px, py] = this.point;
    const lx = to.look[0] * (1 - f) + 0.082 * px * f, ly = to.look[1] * (1 - f) + 0.082 * py * f;
    spring(now.look, 'look', 0, lx, 20, 0.9);
    spring(now.look, 'look', 1, ly, 20, 0.9);

    // hops, landings, breathing
    let jump = 0, squash = to.squash;
    const u = (t - this.hopAt) / 0.6;
    if (u > 0 && u < 1 && !calm) {
      jump = 0.3 * Math.max(0, Math.sin(Math.PI * Math.min(1, u / 0.72)));
      const bump = (at, width) => Math.exp(-(((t - this.hopAt - at) / width) ** 2));
      squash += 0.08 * bump(0.1, 0.07) - 0.12 * bump(0.47, 0.06);
    }
    if (!calm) {
      for (let n = 0, h = dt / 4; n < 4; n++) { this.squashSpeed += (-190 * this.extraSquash - 11 * this.squashSpeed) * h; this.extraSquash += this.squashSpeed * h; }
      squash += this.extraSquash + (this.state === 'snooze' ? 0.016 * Math.sin(t * 1.8) : 0.007 * Math.sin(t * 2.5)) * (1 - this.air);
    }
    const sway = calm ? 0 : 1.1 * Math.sin(t * 2.07) * (1 - this.air), b = this.bank, a = this.air;
    const rot = [now.rot[0] * (1 - a) + b[0] * a, now.rot[1] * (1 - a) + b[1] * a, now.rot[2] * (1 - a) + b[2] * a + sway];
    this.rig.quaternion.copy(turn(rot));
    this.rig.position.set(0, 0, 0.05 + jump + (calm ? 0 : 0.06 * a * Math.cos(t * 21 + 0.6)));
    this.bones.root.scale.set(squash ** -0.5, squash ** -0.5, squash);
    const turned = f && !calm ? 1 : 0;
    this.bones.head.quaternion.copy(turn([now.head[0] - 6 * py * f * turned - 16 * a, now.head[1] + 13 * px * f * turned, now.head[2]]));
    for (const n of ['foot.L', 'foot.R']) this.bones[n].quaternion.copy(q(X, 75 * a));
    this.setWing(-1, 'L', this.wing(now.wingL, t, -1));
    this.setWing(1, 'R', this.wing(now.wingR, t, 1));

    // eyes
    const mode = a > 0.5 && to.eyes === 'closed' ? 'open' : to.eyes;
    let lid = mode === 'open' ? 0 : 1;
    if (mode === 'open' && !calm) {
      if (t > this.blinkAt + 0.2) this.blinkAt = t + 1.8 + Math.random() * 3.6;
      const k = (t - this.blinkAt) / 0.2;
      if (k > 0 && k < 1) lid = Math.min(1, 1.6 * Math.sin(Math.PI * k));
    }
    this.lid.value = calm || lid > this.lid.value ? lid : Math.max(lid, this.lid.value - dt * 9);
    const [ex, ez] = now.look, far = Math.min(1, 0.084 / Math.max(Math.hypot(ex, ez), 1e-6));
    for (const e of this.eyes) {
      e.aim.setRotationFromEuler(new Euler(-Math.asin(ez * far / EYE_SPHERE), 0, Math.asin(ex * far / EYE_SPHERE), 'ZYX'));
      e.aim.updateMatrix();
      for (const n of ['happy', 'closed']) for (const o of e.lines[n]) o.visible = mode === n || (n === 'closed' && mode === 'open' && this.lid.value > 0.9);
    }

    // what appears beside Pip
    for (const [key, list] of Object.entries(this.props)) list.forEach((n, i) => {
      const id = n.userData.key, on = to.prop === key && a < 0.35;
      let v = this.popped[id];
      v = this.popped[id] = calm ? +on : Math.min(1, Math.max(0, v + (on ? dt / 0.42 : -dt / 0.16)));
      const wait = i * 0.22, x = Math.min(1, Math.max(0, (v * (1 + wait * list.length) - wait))) - 1;
      let s = v <= 0 ? 0 : on ? 1 + 2.9 * x ** 3 + 1.9 * x ** 2 : v;
      if (!calm) {
        if (key === 'dots') s *= 1 + 0.16 * Math.sin(t * 6.3 - i * 1.07);
        if (key === 'spark') { s *= 1 + 0.22 * Math.sin(t * 10 + 2 * i); n.rotation.y = 25 * RAD * Math.sin(t * 3.1 + i); }
        if (key === 'zzz') n.rotation.y = 0.14 * Math.sin(t * 1.6 + i);
      }
      n.visible = s > 0.002;
      n.scale.setScalar(Math.max(0.0001, s));
    });
  }

  draw() { this.renderer.render(this.scene, this.camera); }
}
