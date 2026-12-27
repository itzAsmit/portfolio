import { atlasSize, cellSize, centerView, collarTop, columns, cropX, frameSize, frontCrop, jacketStart, profileDetail } from './portrait-grid.js'
import { faceOffset, neckOffset, stride, type PortraitFrame } from './portrait-mesh'

// The full-resolution front and jacket use portrait coordinates, while
// head and eye textures occupy the cropped 7 by 7 atlas.
const frontOrigin = `vec2(${cellSize * (centerView % columns) - cropX}., ${cellSize * Math.floor(centerView / columns)}.)`

const vertexSource = `
  attribute vec2 position;
  attribute vec4 topViews;
  attribute vec4 bottomViews;
  attribute vec3 crown;
  attribute vec4 rearAndCollar;
  attribute vec4 faceSample;
  attribute vec4 neckSample;
  varying vec4 skin;
  varying vec4 neck;
  varying float collar;
  varying vec3 hair;
  varying vec3 rear;
  uniform vec4 pixel;
  varying vec4 topUV;
  varying vec4 bottomUV;
  varying vec2 drawing;

  void main() {
    drawing = position / ${frameSize}.;
    gl_Position = vec4(drawing * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
    topUV = topViews * pixel;
    bottomUV = bottomViews * pixel;
    skin = vec4(faceSample.xy / ${frameSize}., faceSample.zw);
    neck = vec4(neckSample.xy / ${frameSize}., neckSample.zw);
    hair = vec3((crown.xy - ${frontOrigin}) / ${frameSize}., crown.z);
    rear = vec3(rearAndCollar.xy * pixel.xy, rearAndCollar.z);
    collar = rearAndCollar.w;
  }
`

const fragmentSource = `
  precision highp float;
  uniform sampler2D atlas;
  uniform sampler2D detail;
  uniform vec3 eyes; // Motion of each lid and the projected eye line
  uniform float detailGain;
  uniform vec2 frontCorner;
  varying vec4 skin;
  varying vec4 neck;
  varying vec2 drawing;
  varying float collar;
  uniform vec2 viewMix;
  varying vec3 hair;
  varying vec3 rear;
  varying vec4 topUV;
  varying vec4 bottomUV;
  uniform vec4 turnData;
  uniform sampler2D contours;

  vec4 frontInk(vec2 uv) {
    vec2 point = uv * vec2(${frontCrop.width}., ${frontCrop.height}.) + vec2(${frontCrop.left}., 0.);
    // Average a small footprint of the fine hatching so it doesn't
    // shimmer as the head moves by a fraction of a display pixel.
    vec2 p = point / ${frontCrop.size}.;
    vec2 d = vec2(.55, .55) / ${frontCrop.size}.;
    return .25 * (texture2D(detail, p + d) + texture2D(detail, p - d)
                + texture2D(detail, p + vec2(d.x, -d.y)) + texture2D(detail, p - vec2(d.x, -d.y)));
  }

  vec4 nearbyInk(vec2 offset, float turn) {
    vec2 shift = offset / ${atlasSize}.;
    vec4 top = mix(texture2D(atlas, topUV.xy + shift), texture2D(atlas, topUV.zw + shift), turn);
    vec4 bottom = mix(texture2D(atlas, bottomUV.xy + shift), texture2D(atlas, bottomUV.zw + shift), turn);
    return mix(top, bottom, viewMix.y);
  }

  // Restore graphite contrast after filtering and pose interpolation.
  // Weight by coverage so transparent neighbours never leave a bright rim.
  vec4 resolveStrokes(vec4 ink, float turn, float gain) {
    if (gain < .01 || ink.a < .01) return ink;
    vec2 d = vec2(1.1, 1.1);
    vec4 ring = nearbyInk(d, turn) + nearbyInk(-d, turn)
              + nearbyInk(vec2(d.x, -d.y), turn) + nearbyInk(vec2(-d.x, d.y), turn);
    vec3 stroke = ink.rgb - ring.rgb * (ink.a / max(.01, ring.a));
    ink.rgb += .72 * gain * clamp(stroke, -.075 * ink.a, .055 * ink.a);
    ink.rgb = clamp(ink.rgb, 0., ink.a);
    return ink;
  }

  // Resolve one antialiased pencil edge *after* the four poses have been mixed.
  // Anchor it at half coverage and keep the ink premultiplied. Taper off
  // toward the loose hair strands and the stationary jacket.
  vec4 contour(vec4 ink, float row, float gain) {
    if (ink.a <= 0. || ink.a >= 1.) return ink;
    float band = smoothstep(4., 38., row) * mix(.75, 1., smoothstep(55., 105., row))
               * (1. - smoothstep(242., 258., row));
    float halfWidth = .29 - .05 * min(1., gain);
    float alpha = mix(ink.a, smoothstep(.5 - halfWidth, .5 + halfWidth, ink.a), band);
    float shade = 1. - .06 * band * (1. - ink.a);
    return vec4(ink.rgb * (shade * alpha / ink.a), alpha);
  }

  float edgeAt(vec2 uv) {
    return (texture2D(contours, uv).r * 255. - 128.) / 8.;
  }

  // Interpolate the boundary in two dimensions, independently of the
  // graphite. Preserve the curved underside even when it turns horizontal.
  vec4 projectEar(vec4 base) {
    float side = sign(skin.w);
    bool farEar = turnData.w >= 0. && side == turnData.x;
    vec4 uv0 = turnData.x > 0. ? topUV : topUV.zwxy;
    vec4 uv1 = turnData.x > 0. ? bottomUV : bottomUV.zwxy;
    float da = mix(edgeAt(uv0.xy), edgeAt(uv1.xy), viewMix.y);
    float db = mix(edgeAt(uv0.zw), edgeAt(uv1.zw), viewMix.y);
    float v = clamp((skin.y * ${frameSize}. - 181.) / 32., -1., 1.);
    float t = turnData.y;
    // As the head turns, the rounded ends disappear first. Keep the
    // middle of the helix exposed until it is nearly edge-on.
    float tuck = farEar ? t * (1. - t) * smoothstep(.32, .96, abs(v)) : 0.;
    float d = mix(da, db, t + tuck);
    float amount = abs(skin.w) * turnData.z;
    float alpha = smoothstep(-1.25, 1.25, d);
    vec4 ink = base;
    if (farEar) {
      float scale = turnData.w;
      float x = mix(uv0.x, uv1.x, viewMix.y) * ${atlasSize}.;
      float local = mod(x, ${cellSize}.) + ${cropX}.;
      float root = side < 0. ? 130. : 291.;
      float rim = clamp(side * (local - root) + da, 1., 16.);
      float width = max(0., rim * scale - 9. * v * v * (1. - scale));
      float shade = smoothstep(0., 1., max(0., d) + 1. - width);
      float u = max(.65, d / max(.42, scale));
      vec2 a = vec2(side * (da - u) / ${atlasSize}., 0.);
      vec2 b = vec2(side * (db - max(.65, d)) / ${atlasSize}., 0.);
      vec4 ear = mix(texture2D(atlas, uv0.xy + a), texture2D(atlas, uv1.xy + a), viewMix.y);
      vec4 cheek = mix(texture2D(atlas, uv0.zw + b), texture2D(atlas, uv1.zw + b), viewMix.y);
      vec4 projected = mix(ear, cheek, shade);
      // At the temple the deeper drawing's eyelid is very close to the
      // outline. Keep its displaced sample confined to the rim itself.
      float belowEye = drawing.y * ${frameSize}. - eyes.z;
      float temple = (1. - smoothstep(6., 21., belowEye)) * smoothstep(1.5, 4.5, d);
      float band = (1. - temple) * smoothstep(-12., -4., side * (local - root))
                 * smoothstep(0., .24, t) * (1. - smoothstep(.83, 1., t));
      ink = mix(base, projected, band * smoothstep(.04, .5, projected.a));
    }
    vec3 tone = ink.rgb / max(.01, ink.a);
    return mix(base, vec4(tone * alpha, alpha), amount);
  }

  vec4 throat(vec4 base) {
    if (neck.z <= 0.) return base;
    vec4 tone = frontInk(neck.xy);
    tone.rgb *= neck.w;
    return mix(base, tone, neck.z);
  }

  void main() {
    float row = drawing.y * ${frameSize}.;
    if (row >= ${jacketStart}. || (row >= ${collarTop + 8}. && collar >= 1.)) {
      gl_FragColor = throat(frontInk(drawing));
      return;
    }
    vec4 a = texture2D(atlas, topUV.xy), b = texture2D(atlas, topUV.zw);
    vec4 c = texture2D(atlas, bottomUV.xy), d = texture2D(atlas, bottomUV.zw);
    vec4 left = mix(a, c, viewMix.y), right = mix(b, d, viewMix.y);
    float turn = viewMix.x;
    vec4 face = mix(left, right, turn);
    float outer = smoothstep(49., 70., abs(skin.x - .5) * ${frameSize}.);
    float gain = detailGain * outer * smoothstep(69., 102., row) * (1. - smoothstep(229., 254., row));
    face = resolveStrokes(face, turn, gain);
    vec4 original = frontInk(skin.xy);
    if (frontCorner.x >= 0.) {
      vec2 front = skin.xy * ${frameSize}.;
      vec2 eye = abs(front - vec2(209., 149.));
      eye.x = abs(eye.x - 34.);
      // Sample the original eyes at rest. Only the moving lids and irises
      // need the animated patches from the lower-resolution drawings.
      float moving = 1. - smoothstep(0., 1., max((eye.x - 16.) / 5., (eye.y - 6.) / 4.));
      vec2 weight = mix(1. - viewMix, viewMix, frontCorner);
      vec4 neutral = mix(mix(a, b, frontCorner.x), mix(c, d, frontCorner.x), frontCorner.y);
      float motion = front.x < 209. ? eyes.x : eyes.y;
      face += (original - neutral) * weight.x * weight.y * (1. - motion * moving);
      // Retain the fine inner folds of the full-resolution ear during
      // small gestures. Leave the silhouette to the distance field.
      float folds = abs(skin.w) * smoothstep(.05, .95, weight.x * weight.y);
      face.rgb = mix(face.rgb, original.rgb * face.a, folds * smoothstep(.95, 1., original.a));
    }
    face = mix(face, original, skin.z);
    if (abs(skin.w) * turnData.z > .001) face = projectEar(face);
    if (row >= ${collarTop - 3}.) {
      // Composite the stationary collar strictly by collar coverage so the
      // front pose never leaks into empty air behind a turned neck.
      vec4 jacket = frontInk(drawing);
      face = face * (1. - collar * jacket.a) + jacket * collar;
      face = throat(face);
    }
    vec4 ink = face * (1. - hair.z - rear.z)
             + frontInk(hair.xy) * hair.z + texture2D(atlas, rear.xy) * rear.z;
    gl_FragColor = contour(ink, row, gain);
  }
`

export function createPortraitGL(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement | HTMLCanvasElement,
  still: HTMLImageElement,
  contours?: Uint8Array,
) {
  const gl = canvas.getContext('webgl', { antialias: false, depth: false, premultipliedAlpha: true })
  if (!gl || gl.getParameter(gl.MAX_TEXTURE_SIZE) < atlasSize) return null

  const program = gl.createProgram()
  const texture = gl.createTexture()
  const detail = gl.createTexture()
  const edge = gl.createTexture()
  let turnUniform: WebGLUniformLocation | null = null
  const vertexBuffer = gl.createBuffer()
  const indexBuffer = gl.createBuffer()
  let blendUniform: WebGLUniformLocation | null = null
  let frontUniform: WebGLUniformLocation | null = null
  let eyeUniform: WebGLUniformLocation | null = null
  let gainUniform: WebGLUniformLocation | null = null
  const dispose = () => {
    gl.useProgram(null)
    gl.deleteProgram(program)
    gl.deleteTexture(texture)
    gl.deleteTexture(detail)
    gl.deleteTexture(edge)
    gl.deleteBuffer(vertexBuffer)
    gl.deleteBuffer(indexBuffer)
  }

  try {
    if (!program || !texture || !edge || !detail || !vertexBuffer || !indexBuffer) throw new Error('Portrait allocation failed')
    const attach = (type: number, source: string) => {
      const shader = gl.createShader(type)
      if (!shader) throw new Error('Portrait shader unavailable')
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    attach(gl.VERTEX_SHADER, vertexSource)
    attach(gl.FRAGMENT_SHADER, fragmentSource)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Portrait shader link failed')
    gl.useProgram(program)
    const pixel = 1 / atlasSize
    gl.uniform4f(gl.getUniformLocation(program, 'pixel'), pixel, pixel, pixel, pixel)
    blendUniform = gl.getUniformLocation(program, 'viewMix')
    frontUniform = gl.getUniformLocation(program, 'frontCorner')
    eyeUniform = gl.getUniformLocation(program, 'eyes')
    gainUniform = gl.getUniformLocation(program, 'detailGain')

    // Premultiply before filtering and mixing so fine hairs do not develop dark edges.
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    const upload = (unit: number, texture: WebGLTexture, source: HTMLImageElement | HTMLCanvasElement) => {
      gl.activeTexture(gl.TEXTURE0 + unit)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    }
    turnUniform = gl.getUniformLocation(program, 'turnData')
    gl.uniform1i(gl.getUniformLocation(program, 'contours'), 2)
    gl.activeTexture(gl.TEXTURE2)
    gl.bindTexture(gl.TEXTURE_2D, edge)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const size = contours ? atlasSize : 1
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, size, size, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, contours ?? null)
    gl.uniform1i(gl.getUniformLocation(program, 'detail'), 1)
    upload(1, detail, still)
    upload(0, texture, image) // Leave the atlas bound for the eye updates.

    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer)
    const attribute = (name: string, components: number, offset: number) => {
      const location = gl.getAttribLocation(program, name)
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, components, gl.FLOAT, false, stride * 4, offset * 4)
    }
    attribute('position', 2, 0)
    attribute('topViews', 4, 2)
    attribute('bottomViews', 4, 6)
    attribute('crown', 3, 10)
    attribute('rearAndCollar', 4, 13)
    attribute('faceSample', 4, faceOffset)
    attribute('neckSample', 4, neckOffset)
    if (gl.getError() !== gl.NO_ERROR) throw new Error('Portrait setup failed')
  } catch {
    dispose()
    return null
  }

  let topology: Uint16Array | undefined
  return {
    updateEyes(x: number, y: number, pixels: ImageData) {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
    },
    draw({ vertices, indices, yawMix, pitchMix, views, turn }: PortraitFrame, screenLeft = 0, screenRight = 0) {
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform4f(turnUniform, turn.side, turn.t, contours ? turn.strength : 0, turn.scale)
      gl.uniform2f(blendUniform, yawMix, pitchMix)
      gl.uniform3f(eyeUniform, screenLeft, screenRight, turn.eyeLine)
      gl.uniform1f(gainUniform, profileDetail(views[0], yawMix, pitchMix))
      const front = views.indexOf(centerView)
      gl.uniform2f(frontUniform, front < 0 ? -1 : front & 1, front >> 1)
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STREAM_DRAW)
      if (indices !== topology) {
        gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW)
        topology = indices
      }
      gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0)
    },
    dispose,
  }
}
