// Hardware-accelerated WebGL2 orthographic renderer for the Qingzhou rig.
// Matches portrait.mjs bone transforms, cloth/silk sway, lighting and outfit
// palettes while rasterizing in 3-4 batched draw calls with tight scissor clear.
import {TY, VY} from './scenery.mjs'
import {lighting} from './stage-light.mjs'
import {bodyPose} from './choreography.mjs'

const MAX_BONES = 32
const MAX_MATS = 32

const VERT = `#version 300 es
precision highp float;

layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in float aBone;
layout(location=3) in float aMat;
layout(location=4) in float aPart;

uniform vec3 uBoneO[${MAX_BONES}];
uniform vec3 uRow0[${MAX_BONES}];
uniform vec3 uRow1[${MAX_BONES}];
uniform vec3 uRow2[${MAX_BONES}];
uniform float uSinYaw;
uniform float uCosYaw;
uniform float uOx;
uniform float uOy;
uniform float uN;
uniform float uSize;
uniform float uWave;
uniform float uOpen;

out vec3 vNorm;
out vec2 vWorldXZ;
flat out int vMat;
flat out int vPart;

void main() {
  int b = int(aBone + 0.5);
  int part = int(aPart + 0.5);

  vec3 local = aPos;
  if (part == 1 || part == 2) {
    float w = max(0.0, -local.z) * 1.78;
    float sideOpen = part == 1 ? -uOpen : uOpen;
    local.x += w * w * (uWave + sideOpen);
    local.y += w * w * (uWave + 0.042);
    local.z *= 1.14;
  } else if (part == 3) {
    local.x += uWave * local.y * local.y * 3.0;
    local.y *= 1.22;
    local.z += local.y * local.y * uWave * 1.7;
  } else if (part == 4) {
    local.x *= 1.08;
    local.y *= 1.08;
    local.z *= 1.06;
  } else if (part == 5) {
    local.z *= 1.15;
  }

  vec3 r0 = uRow0[b];
  vec3 r1 = uRow1[b];
  vec3 r2 = uRow2[b];
  vec3 o = uBoneO[b];

  vec3 worldBone = vec3(dot(r0, local), dot(r1, local), dot(r2, local)) + o;
  float wx = worldBone.x * uSinYaw - worldBone.y * uCosYaw;
  float wy = -worldBone.x * uCosYaw - worldBone.y * uSinYaw;
  float wz = worldBone.z;

  float px = uOx + wx * uSize;
  float py = uOy + (wy * ${TY.toFixed(4)} - wz * ${VY.toFixed(6)}) * uSize;
  float depth = wy * ${VY.toFixed(6)} + wz * ${TY.toFixed(4)};

  gl_Position = vec4(px / uN * 2.0 - 1.0, 1.0 - py / uN * 2.0, -depth * 0.12, 1.0);

  vec3 nBone = vec3(dot(r0, aNorm), dot(r1, aNorm), dot(r2, aNorm));
  vNorm = vec3(
    nBone.x * uSinYaw - nBone.y * uCosYaw,
    -nBone.x * uCosYaw - nBone.y * uSinYaw,
    nBone.z
  );
  vWorldXZ = vec2(wx, wz);
  vMat = int(aMat + 0.5);
  vPart = part;
}
`

const FRAG = `#version 300 es
precision highp float;

in vec3 vNorm;
in vec2 vWorldXZ;
flat in int vMat;
flat in int vPart;

uniform vec3 uMatCol[${MAX_MATS}];
uniform float uMatShine[${MAX_MATS}];
uniform float uLight;

out vec4 fragColor;

void main() {
  vec3 N = normalize(vNorm);
  if (!gl_FrontFacing) N = -N;

  float sun = max(0.0, dot(N, vec3(-0.57, 0.38, 0.729)));
  float rim = max(0.0, dot(N, vec3(0.48, -0.79, 0.38)));
  float partBoost = vPart == 5 ? 39.0 : vPart == 4 ? 12.0 : 0.0;
  float L = clamp(
    116.0 + N.z * 13.0 + sun * 98.0 + rim * rim * 109.0
      + uLight * (1.0 - vWorldXZ.x * 0.28)
      + partBoost - max(0.0, 0.69 - vWorldXZ.y) * 26.0,
    0.0,
    255.0
  );

  float k = L / 192.0;
  float shine = uMatShine[vMat];
  float hi = max(0.0, k - 1.0) * (shine > 0.5 ? 187.0 : 43.0);
  vec3 base = uMatCol[vMat];

  vec3 rgb = vec3(
    base.r * k + hi + 3.0,
    base.g * (k * 0.935 + 0.05) + hi + 3.0,
    base.b * (k * 0.78 + 0.21) + hi + 6.0
  );

  // Subtle ink-like grazing contour on non-blade silhouettes so the figure
  // blends cleanly with the painterly backdrop without harsh stair-stepping.
  float facing = abs(N.y * ${VY.toFixed(6)} + N.z * ${TY.toFixed(4)});
  float edge = vPart == 5 ? 1.0 : mix(0.84, 1.0, smoothstep(0.06, 0.28, facing));
  rgb = clamp(rgb * edge, 0.0, 255.0) / 255.0;
  fragColor = vec4(rgb, 1.0);
}
`

function compile(gl, type, src) {
  const s = gl.createShader(type)
  gl.shaderSource(s, src)
  gl.compileShader(s)
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s)
    return null
  }
  return s
}

function makeProgram(gl) {
  const vs = compile(gl, gl.VERTEX_SHADER, VERT)
  const fs = compile(gl, gl.FRAGMENT_SHADER, FRAG)
  if (!vs || !fs) return null
  const p = gl.createProgram()
  gl.attachShader(p, vs)
  gl.attachShader(p, fs)
  gl.linkProgram(p)
  gl.deleteShader(vs)
  gl.deleteShader(fs)
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    gl.deleteProgram(p)
    return null
  }
  return p
}

function partFlagOf(name) {
  if (name === 'SkirtR') return 1
  if (name === 'SkirtL') return 2
  if (name === 'Silk') return 3
  if (name === 'Head') return 4
  if (name === 'Blade') return 5
  return 0
}

function groupBounds(group, part) {
  const v = group.v
  let x0 = Infinity, y0 = Infinity, z0 = Infinity
  let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
  for (let i = 0; i < v.length; i += 6) {
    const x = v[i], y = v[i + 1], z = v[i + 2]
    if (x < x0) x0 = x
    if (x > x1) x1 = x
    if (y < y0) y0 = y
    if (y > y1) y1 = y
    if (z < z0) z0 = z
    if (z > z1) z1 = z
  }
  if (!Number.isFinite(x0)) return null
  // Expand slightly to cover dynamic cloth/silk flutter and part scaling.
  if (part === 1 || part === 2) { x0 -= 0.14; x1 += 0.14; y0 -= 0.08; y1 += 0.14; z0 *= 1.18; z1 = Math.max(z1, z1 * 1.15) }
  else if (part === 3) { x0 -= 0.16; x1 += 0.16; y0 *= 1.24; y1 *= 1.24; z0 -= 0.16; z1 += 0.16 }
  else if (part === 4) { x0 *= 1.09; x1 *= 1.09; y0 *= 1.09; y1 *= 1.09; z0 *= 1.07; z1 *= 1.07 }
  else if (part === 5) { z0 *= 1.16; z1 *= 1.16 }
  return {
    bone: group.name,
    corners: [
      [x0, y0, z0], [x1, y0, z0], [x0, y1, z0], [x1, y1, z0],
      [x0, y0, z1], [x1, y0, z1], [x0, y1, z1], [x1, y1, z1],
    ],
  }
}

export function createGLPortraits(model, colors, outfits, opts = {}) {
  if (typeof document === 'undefined' || !model?.groups?.length) return null
  if (model.materials.length > MAX_MATS) return null

  const boneNames = []
  const boneIndex = new Map()
  for (const g of model.groups) {
    if (!boneIndex.has(g.name)) {
      boneIndex.set(g.name, boneNames.length)
      boneNames.push(g.name)
    }
  }
  if (boneNames.length > MAX_BONES) return null

  const baseOpts = {alpha: true, premultipliedAlpha: true, depth: true, stencil: false, preserveDrawingBuffer: false}
  const probe = document.createElement('canvas')
  probe.width = probe.height = 1
  const probeGl = probe.getContext('webgl2', {...baseOpts, antialias: true})
  if (!probeGl) return null

  let rendererName = ''
  try {
    const ext = probeGl.getExtension('WEBGL_debug_renderer_info')
    const unmasked = ext ? String(probeGl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : ''
    const basic = String(probeGl.getParameter(probeGl.RENDERER) || '')
    rendererName = `${unmasked} ${basic}`
  } catch {/* Ignore restricted renderer strings. */}
  const isSoftware = /swiftshader|llvmpipe|software|basic render/i.test(rendererName)

  // Software WebGL2 readback into Canvas 2D is ~6x slower than portrait.mjs's CPU
  // rasterizer (24.8ms vs 4.2ms), so reserve WebGL2 for real hardware GPUs unless forced.
  if (isSoftware && !opts.forceGL) {
    probeGl.getExtension('WEBGL_lose_context')?.loseContext()
    return null
  }
  probeGl.getExtension('WEBGL_lose_context')?.loseContext()

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 728
  const gl = canvas.getContext('webgl2', {...baseOpts, antialias: !isSoftware})
  if (!gl) return null
  const glCanvas = gl.canvas

  const program = makeProgram(gl)
  if (!program) return null

  // Pack vertices & split draw ranges by visibility rules and culling mode.
  const buckets = new Map()
  const boundsList = []
  const vertData = []
  const vertCache = new Map()
  const indexData = []

  const pushBucket = (role, isBlade, isSilk, twoSides) => {
    const key = `${role}|${isBlade ? 1 : 0}|${isSilk ? 1 : 0}|${twoSides ? 1 : 0}`
    let b = buckets.get(key)
    if (!b) {
      b = {role, isBlade, isSilk, twoSides, indices: []}
      buckets.set(key, b)
    }
    return b
  }

  for (let gi = 0; gi < model.groups.length; gi++) {
    const g = model.groups[gi]
    const bone = boneIndex.get(g.name)
    const part = partFlagOf(g.name)
    const role = g.role || ''
    const isBlade = !role && g.name === 'Blade'
    const isSilk = !role && g.name === 'Silk'
    const twoSides = Boolean(g.twoSides || g.name.startsWith('Skirt'))
    const bucket = pushBucket(role, isBlade, isSilk, twoSides)
    const bb = groupBounds(g, part)
    if (bb) boundsList.push({...bb, role, isBlade, isSilk})

    const v = g.v, ind = g.indices, mats = g.materials
    for (let i = 0, t = 0; i < ind.length; i += 3, t++) {
      const m = mats[t]
      for (let c = 0; c < 3; c++) {
        const li = ind[i + c] >> 2
        const vKey = gi * 131072 + li * 64 + m
        let vi = vertCache.get(vKey)
        if (vi === undefined) {
          vi = vertData.length / 9
          vertCache.set(vKey, vi)
          const off = li * 6
          vertData.push(v[off], v[off + 1], v[off + 2], v[off + 3], v[off + 4], v[off + 5], bone, m, part)
        }
        bucket.indices.push(vi)
      }
    }
  }

  const batches = []
  for (const b of buckets.values()) {
    if (!b.indices.length) continue
    batches.push({
      role: b.role,
      isBlade: b.isBlade,
      isSilk: b.isSilk,
      twoSides: b.twoSides,
      offset: indexData.length * 4,
      count: b.indices.length,
    })
    for (let i = 0; i < b.indices.length; i++) indexData.push(b.indices[i])
  }

  const vao = gl.createVertexArray()
  gl.bindVertexArray(vao)
  const vbo = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertData), gl.STATIC_DRAW)

  const stride = 9 * 4
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0)
  gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, stride, 12)
  gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, stride, 24)
  gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, stride, 28)
  gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, stride, 32)

  const ibo = gl.createBuffer()
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(indexData), gl.STATIC_DRAW)
  gl.bindVertexArray(null)

  gl.useProgram(program)
  const loc = {
    boneO: gl.getUniformLocation(program, 'uBoneO'),
    row0: gl.getUniformLocation(program, 'uRow0'),
    row1: gl.getUniformLocation(program, 'uRow1'),
    row2: gl.getUniformLocation(program, 'uRow2'),
    sinYaw: gl.getUniformLocation(program, 'uSinYaw'),
    cosYaw: gl.getUniformLocation(program, 'uCosYaw'),
    ox: gl.getUniformLocation(program, 'uOx'),
    oy: gl.getUniformLocation(program, 'uOy'),
    n: gl.getUniformLocation(program, 'uN'),
    size: gl.getUniformLocation(program, 'uSize'),
    wave: gl.getUniformLocation(program, 'uWave'),
    open: gl.getUniformLocation(program, 'uOpen'),
    matCol: gl.getUniformLocation(program, 'uMatCol'),
    matShine: gl.getUniformLocation(program, 'uMatShine'),
    light: gl.getUniformLocation(program, 'uLight'),
  }

  const matShineArr = new Float32Array(MAX_MATS)
  model.materials.forEach((name, idx) => {
    matShineArr[idx] = (name === 'Silver' || name === 'Steel' || name === 'Brass') ? 1 : 0
  })
  gl.uniform1fv(loc.matShine, matShineArr)

  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LESS)
  gl.enable(gl.SCISSOR_TEST)
  gl.clearColor(0, 0, 0, 0)
  gl.clearDepth(1)
  // portrait.mjs keeps det < 0 in pixel-Y-down, which flips to CCW in GL clip-Y-up.
  gl.frontFace(gl.CCW)
  gl.cullFace(gl.BACK)

  let lost = false
  glCanvas.addEventListener('webglcontextlost', e => {
    e.preventDefault()
    lost = true
  })

  const boneO = new Float32Array(MAX_BONES * 3)
  const row0 = new Float32Array(MAX_BONES * 3)
  const row1 = new Float32Array(MAX_BONES * 3)
  const row2 = new Float32Array(MAX_BONES * 3)
  const matCache = new Map()
  const tiles = new WeakMap()

  function getMatColors(key, warm, cool) {
    const id = key + '/' + warm + '/' + cool
    let arr = matCache.get(id)
    if (arr) return arr
    arr = new Float32Array(MAX_MATS * 3)
    const outfit = outfits[key]
    model.materials.forEach((name, i) => {
      const c = outfit[name] ?? colors[name]
      const r = (c >> 16) * (1 + 0.16 * warm - 0.09 * cool) + 8 * warm
      const g = ((c >> 8) & 255) * (1 + 0.03 * warm + 0.04 * cool)
      const b = (c & 255) * (1 - 0.1 * warm + 0.21 * cool) + 11 * cool
      arr[i * 3] = r
      arr[i * 3 + 1] = g
      arr[i * 3 + 2] = b
    })
    if (matCache.size >= 48) matCache.delete(matCache.keys().next().value)
    matCache.set(id, arr)
    return arr
  }

  return (a, g, u, scenery = []) => {
    if (lost) return null
    const kind = a.kind, hero = kind === 'hero'
    if (!outfits[kind]) return undefined
    const key = hero && g.p.school === 'thunder' ? 'thunder' : kind
    const owner = a.sourceActor ?? a
    let entry = tiles.get(owner)

    const fps = a.moving ? 26 : kind === 'smith' ? 18 : 11
    const moment = hero ? g.time : Math.floor(g.time * fps + (a.origin?.x ?? a.x ?? 0) % 1) / fps
    if (entry && entry.moment === moment && entry.u === u && entry.key === key &&
        Math.abs(entry.dir - a.dir) < 0.09 && !hero && entry.action === a.action) return entry

    const pose = bodyPose(a, moment)
    const illumination = lighting(g.region, a, scenery, moment)
    const warm = Math.round(illumination.warm * 10) / 10
    const cool = Math.round(illumination.cool * 10) / 10

    const resolution = hero ? Math.min(135, Math.max(74, u * 1.76)) : Math.min(91, Math.max(47, u * 1.23))
    const n = Math.ceil(resolution * 5.36 / 4) * 4
    const pixels = n / 5.36, ox = n * 0.5, oy = n * 0.62
    const size = pixels * pose.scale
    const si = Math.sin(pose.yaw), co = Math.cos(pose.yaw)

    // Upload bone transforms and project the 8 local AABB corners per active group.
    for (let i = 0; i < boneNames.length; i++) {
      const b = pose.bones[boneNames[i]]
      if (!b) continue
      const p3 = i * 3, o = b.o, r = b.r
      boneO[p3] = o[0]; boneO[p3 + 1] = o[1]; boneO[p3 + 2] = o[2]
      row0[p3] = r[0]; row0[p3 + 1] = r[1]; row0[p3 + 2] = r[2]
      row1[p3] = r[3]; row1[p3 + 1] = r[4]; row1[p3 + 2] = r[5]
      row2[p3] = r[6]; row2[p3 + 1] = r[7]; row2[p3 + 2] = r[8]
    }

    let x0 = n, y0 = n, x1 = 0, y1 = 0
    for (let i = 0; i < boundsList.length; i++) {
      const bb = boundsList[i]
      if (bb.role && bb.role !== kind) continue
      if (bb.isBlade && !hero && kind !== 'guard') continue
      if (bb.isSilk && !hero) continue
      const b = pose.bones[bb.bone]
      if (!b) continue
      const o = b.o, r = b.r
      const xx = r[0] * si - r[3] * co, xy = r[1] * si - r[4] * co, xz = r[2] * si - r[5] * co
      const yx = -r[0] * co - r[3] * si, yy = -r[1] * co - r[4] * si, yz = -r[2] * co - r[5] * si
      const tx = o[0] * si - o[1] * co, ty = -o[0] * co - o[1] * si
      for (let k = 0; k < 8; k++) {
        const pt = bb.corners[k]
        const ax = pt[0], ay = pt[1], az = pt[2]
        const wx = xx * ax + xy * ay + xz * az + tx
        const wy = yx * ax + yy * ay + yz * az + ty
        const wz = r[6] * ax + r[7] * ay + r[8] * az + o[2]
        const px = ox + wx * size
        const py = oy + (wy * TY - wz * VY) * size
        if (px < x0) x0 = px
        if (px > x1) x1 = px
        if (py < y0) y0 = py
        if (py > y1) y1 = py
      }
    }

    const sx = Math.max(0, Math.floor(x0) - 2)
    const sy = Math.max(0, Math.floor(y0) - 2)
    const sw = Math.max(1, Math.min(n, Math.ceil(x1) + 3) - sx)
    const sh = Math.max(1, Math.min(n, Math.ceil(y1) + 3) - sy)

    if (glCanvas.width < n || glCanvas.height < n) {
      glCanvas.width = glCanvas.height = n
    }
    const ch = glCanvas.height
    gl.viewport(0, ch - n, n, n)
    gl.scissor(sx, ch - sy - sh, sw, sh)
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

    gl.useProgram(program)
    gl.bindVertexArray(vao)
    gl.uniform3fv(loc.boneO, boneO)
    gl.uniform3fv(loc.row0, row0)
    gl.uniform3fv(loc.row1, row1)
    gl.uniform3fv(loc.row2, row2)
    gl.uniform1f(loc.sinYaw, si)
    gl.uniform1f(loc.cosYaw, co)
    gl.uniform1f(loc.ox, ox)
    gl.uniform1f(loc.oy, oy)
    gl.uniform1f(loc.n, n)
    gl.uniform1f(loc.size, size)
    gl.uniform1f(loc.wave, pose.flutter * 0.035)
    gl.uniform1f(loc.open, pose.run * 0.08 + pose.reach * 0.21)
    gl.uniform3fv(loc.matCol, getMatColors(key, warm, cool))
    gl.uniform1f(loc.light, pose.load * 22 + pose.reach * 43 - illumination.shade * 53 + warm * 17 + cool * 6)

    for (let i = 0; i < batches.length; i++) {
      const b = batches[i]
      if (b.role && b.role !== kind) continue
      if (b.isBlade && !hero && kind !== 'guard') continue
      if (b.isSilk && !hero) continue
      if (b.twoSides) gl.disable(gl.CULL_FACE)
      else gl.enable(gl.CULL_FACE)
      gl.drawElements(gl.TRIANGLES, b.count, gl.UNSIGNED_INT, b.offset)
    }

    const tile = entry?.tile ?? document.createElement('canvas')
    if (!entry || entry.u !== u || tile.width < sw) tile.width = Math.ceil(sw / 16) * 16
    if (!entry || entry.u !== u || tile.height < sh) tile.height = Math.ceil(sh / 16) * 16
    const ctx = tile.getContext('2d')
    ctx.clearRect(0, 0, sw, sh)
    ctx.drawImage(glCanvas, sx, sy, sw, sh, 0, 0, sw, sh)

    entry = {tile, pose, light: illumination, sx: 0, sy: 0, sw, sh, ox: ox - sx, oy: oy - sy, pixels, moment, key, u, dir: a.dir, motion: a.motion, action: a.action}
    tiles.set(owner, entry)
    return entry
  }
}
