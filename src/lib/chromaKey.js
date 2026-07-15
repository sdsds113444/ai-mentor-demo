// Вырезание зелёного фона (хромакей) через WebGL.
// HeyGen отдаёт аватара на зелёном — убираем его на видеокарте,
// чтобы аватар "парил" на фоне сайта. На CPU это было бы 27 млн пикселей/сек — не вариант.

const VERT = `
attribute vec2 a_pos;
varying vec2 v_uv;
void main() {
  v_uv = vec2((a_pos.x + 1.0) * 0.5, 1.0 - (a_pos.y + 1.0) * 0.5);
  gl_Position = vec4(a_pos, 0.0, 1.0);
}`

const FRAG = `
precision highp float;
uniform sampler2D u_tex;
uniform vec2 u_keyCbCr;
uniform float u_similarity;
uniform float u_smoothness;
varying vec2 v_uv;

vec2 toCbCr(vec3 rgb) {
  float y = 0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b;
  return vec2((rgb.b - y) * 0.565, (rgb.r - y) * 0.713);
}

void main() {
  vec4 col = texture2D(u_tex, v_uv);
  float dist = distance(toCbCr(col.rgb), u_keyCbCr);
  float alpha = smoothstep(u_similarity, u_similarity + u_smoothness, dist);

  // Подавление зелёной каймы по краям: где почти прозрачно — гасим зелень к серому
  float y = 0.299 * col.r + 0.587 * col.g + 0.114 * col.b;
  if (col.g > (col.r + col.b) * 0.5) {
    col.rgb = mix(vec3(y), col.rgb, clamp(alpha * 1.4, 0.0, 1.0));
  }

  gl_FragColor = vec4(col.rgb, alpha);
}`

function compile(gl, type, src) {
  const sh = gl.createShader(type)
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
    throw new Error('shader: ' + gl.getShaderInfoLog(sh))
  }
  return sh
}

/**
 * Запускает хромакей: берёт кадры из videoEl, рисует в canvasEl без зелёного.
 * Возвращает функцию остановки.
 */
export function startChromaKey(videoEl, canvasEl, opts = {}) {
  const { similarity = 0.34, smoothness = 0.1, keyColor = [0.0, 1.0, 0.0] } = opts

  const gl = canvasEl.getContext('webgl', { premultipliedAlpha: false, alpha: true })
  if (!gl) return () => {}

  const prog = gl.createProgram()
  gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT))
  gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG))
  gl.linkProgram(prog)
  gl.useProgram(prog)

  const buf = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, buf)
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
  const loc = gl.getAttribLocation(prog, 'a_pos')
  gl.enableVertexAttribArray(loc)
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0)

  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)

  // ключевой цвет -> CbCr
  const [r, g, b] = keyColor
  const y = 0.299 * r + 0.587 * g + 0.114 * b
  gl.uniform2f(gl.getUniformLocation(prog, 'u_keyCbCr'), (b - y) * 0.565, (r - y) * 0.713)
  gl.uniform1f(gl.getUniformLocation(prog, 'u_similarity'), similarity)
  gl.uniform1f(gl.getUniformLocation(prog, 'u_smoothness'), smoothness)

  gl.enable(gl.BLEND)
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

  let raf = 0
  let stopped = false

  function frame() {
    if (stopped) return
    raf = requestAnimationFrame(frame)

    const w = videoEl.videoWidth
    const h = videoEl.videoHeight
    if (!w || !h || videoEl.readyState < 2) return

    if (canvasEl.width !== w || canvasEl.height !== h) {
      canvasEl.width = w
      canvasEl.height = h
      gl.viewport(0, 0, w, h)
    }

    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, videoEl)
    gl.clearColor(0, 0, 0, 0)
    gl.clear(gl.COLOR_BUFFER_BIT)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  frame()

  return () => {
    stopped = true
    cancelAnimationFrame(raf)
  }
}
