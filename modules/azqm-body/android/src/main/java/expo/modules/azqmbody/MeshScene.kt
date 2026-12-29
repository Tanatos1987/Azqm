package expo.modules.azqmbody

import android.content.Context
import android.opengl.GLES20
import android.opengl.Matrix
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.nio.FloatBuffer
import java.nio.ShortBuffer
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

/**
 * The 3D mannequin and the scanner: one MakeHuman body (CC0) in three weights, mixed by `shape`. The clothes are the same
 * surface pushed out a little and cut in the shader. File format: scripts/body/mesh.py.
 */
internal class MeshScene(context: Context, who: String, private val scan: Boolean) : Scene {
  private val count: Int
  private val groups = Array(3) { IntArray(2) }
  private val index: ShortBuffer
  private val tags: FloatBuffer
  private val weights: Array<FloatArray>
  private val place: FloatArray
  private val normal: FloatArray
  private val placeBuffer: FloatBuffer
  private val normalBuffer: FloatBuffer
  private val triangles: IntArray
  private val program = program(VERTEX, "#define SCAN ${if (scan) 1 else 0}\n$FRAGMENT")
  private var built = Float.NaN

  private var angle = 0f
  private var speed = 0f
  private var held = false
  private val camera = FloatArray(16)
  private val view = FloatArray(16)
  private val model = FloatArray(16)

  init {
    val b = ByteBuffer.wrap(context.assets.open("body/$who.mesh").use { it.readBytes() }).order(ByteOrder.LITTLE_ENDIAN)
    count = b.int
    val indices = b.int
    val lo = b.float
    val hi = b.float
    for (g in groups) {
      g[0] = b.int
      g[1] = b.int
    }
    fun u16() = b.short.toInt() and 0xffff
    triangles = IntArray(indices) { u16() }
    index = ByteBuffer.allocateDirect(indices * 2).order(ByteOrder.nativeOrder()).asShortBuffer().apply {
      for (i in triangles) put(i.toShort())
      position(0)
    }
    val tag = Array(3) { FloatArray(count) { u16() / 65535f } }
    tags = floats(count * 3).apply {
      for (i in 0 until count) for (k in 0..2) put(tag[k][i])
      position(0)
    }
    weights = Array(3) { FloatArray(count * 3) { u16() / 65535f * (hi - lo) + lo } }
    place = FloatArray(count * 3)
    normal = FloatArray(count * 3)
    placeBuffer = floats(count * 3)
    normalBuffer = floats(count * 3)
  }

  private fun floats(n: Int) = ByteBuffer.allocateDirect(n * 4).order(ByteOrder.nativeOrder()).asFloatBuffer()

  private fun at(name: String) = GLES20.glGetUniformLocation(program, name)

  override fun wantsFrame(live: Boolean) = live || abs(speed) > 0.001f

  override fun turn(radians: Float) {
    held = true
    speed = radians
    angle += radians
  }

  override fun letGo() {
    held = false
  }

  /** Mixes the middle body with the slim or the heavy one and works out the light directions again. */
  private fun build(shape: Float) {
    if (shape == built) return
    built = shape
    val mid = weights[1]
    val end = weights[if (shape < 0) 0 else 2]
    val k = abs(shape)
    for (i in place.indices) place[i] = mid[i] + (end[i] - mid[i]) * k
    normal.fill(0f)
    for (t in triangles.indices step 3) {
      val a = triangles[t] * 3
      val b = triangles[t + 1] * 3
      val c = triangles[t + 2] * 3
      val ux = place[b] - place[a]
      val uy = place[b + 1] - place[a + 1]
      val uz = place[b + 2] - place[a + 2]
      val vx = place[c] - place[a]
      val vy = place[c + 1] - place[a + 1]
      val vz = place[c + 2] - place[a + 2]
      val nx = uy * vz - uz * vy
      val ny = uz * vx - ux * vz
      val nz = ux * vy - uy * vx
      // Written out: this runs for 30 000 triangles in every picture while the body changes.
      normal[a] += nx
      normal[a + 1] += ny
      normal[a + 2] += nz
      normal[b] += nx
      normal[b + 1] += ny
      normal[b + 2] += nz
      normal[c] += nx
      normal[c + 1] += ny
      normal[c + 2] += nz
    }
    for (i in 0 until count * 3 step 3) {
      val l = max(sqrt(normal[i] * normal[i] + normal[i + 1] * normal[i + 1] + normal[i + 2] * normal[i + 2]), 1e-12f)
      normal[i] /= l
      normal[i + 1] /= l
      normal[i + 2] /= l
    }
    placeBuffer.put(place).position(0)
    normalBuffer.put(normal).position(0)
  }

  override fun draw(width: Int, height: Int, shape: Float, seconds: Float, live: Boolean) {
    build(shape)
    if (!held && speed != 0f) {
      speed *= if (live) 0.94f.pow(2) else 0f
      angle += speed
      if (abs(speed) <= 0.001f) speed = 0f
    }
    val aspect = width.toFloat() / max(height, 1)
    val distance = 6.3f * max(1f, 0.46f / aspect)
    Matrix.perspectiveM(camera, 0, 19f, aspect, 0.1f, 50f)
    Matrix.setLookAtM(view, 0, 0f, 0f, distance, 0f, -0.01f, 0f, 0f, 1f, 0f)
    Matrix.multiplyMM(camera, 0, camera.copyOf(), 0, view, 0)
    val breath = if (live) sin(seconds / 0.9f) else 0f
    Matrix.setIdentityM(model, 0)
    Matrix.rotateM(model, 0, Math.toDegrees(angle.toDouble()).toFloat(), 0f, 1f, 0f)
    Matrix.scaleM(model, 0, 1f + 0.004f * breath, 1f, 1f + 0.010f * breath)

    GLES20.glViewport(0, 0, width, height)
    GLES20.glClearColor(0f, 0f, 0f, 0f)
    GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT or GLES20.GL_DEPTH_BUFFER_BIT)
    GLES20.glEnable(GLES20.GL_DEPTH_TEST)
    GLES20.glEnable(GLES20.GL_CULL_FACE)
    if (scan) {
      GLES20.glEnable(GLES20.GL_BLEND)
      GLES20.glBlendFuncSeparate(GLES20.GL_SRC_ALPHA, GLES20.GL_ONE_MINUS_SRC_ALPHA, GLES20.GL_ONE, GLES20.GL_ONE_MINUS_SRC_ALPHA)
    }
    GLES20.glUseProgram(program)
    GLES20.glUniformMatrix4fv(at("camera"), 1, false, camera, 0)
    GLES20.glUniformMatrix4fv(at("model"), 1, false, model, 0)
    GLES20.glUniform3f(at("eye"), 0f, 0f, distance)
    GLES20.glUniform1f(at("time"), seconds)
    val inputs = listOf(Triple("place", placeBuffer, 3), Triple("normal", normalBuffer, 3), Triple("tag", tags, 3)).map { (name, buffer, size) ->
      GLES20.glGetAttribLocation(program, name).also {
        GLES20.glEnableVertexAttribArray(it)
        GLES20.glVertexAttribPointer(it, size, GLES20.GL_FLOAT, false, 0, buffer)
      }
    }
    for ((layer, g) in groups.withIndex()) {
      GLES20.glUniform1f(at("layer"), layer.toFloat())
      index.position(g[0])
      GLES20.glDrawElements(GLES20.GL_TRIANGLES, g[1], GLES20.GL_UNSIGNED_SHORT, index)
    }
    inputs.forEach { GLES20.glDisableVertexAttribArray(it) }
    GLES20.glDisable(GLES20.GL_BLEND)
    GLES20.glDisable(GLES20.GL_CULL_FACE)
    GLES20.glDisable(GLES20.GL_DEPTH_TEST)
  }

  override fun release() {
    GLES20.glDeleteProgram(program)
  }

  private companion object {
    // tag: height 0..1, along the arm (0 = not an arm), front 0..1. layer: 0 skin, 1 clothes, 2 feet and eyes.
    const val VERTEX = """
attribute vec3 place, normal, tag;
uniform mat4 camera, model;
uniform float layer;
varying vec3 at, world, facing, part;
void main() {
  part = tag;
  float out1 = .004 + .012 * (1. - smoothstep(.52, .62, tag.x)) * step(.5, tag.x) + .010 * (1. - smoothstep(.31, .40, tag.x));
  at = place + (layer == 1. ? normal * out1 : vec3(0.));
  world = (model * vec4(at, 1.)).xyz;
  facing = (model * vec4(normal, 0.)).xyz;
  gl_Position = camera * vec4(world, 1.);
}"""

    const val FRAGMENT = """
precision highp float;
varying vec3 at, world, facing, part;
uniform vec3 eye;
uniform float layer, time;

const float PI = 3.14159265;

// one lamp on skin or cloth: soft light and a dull shine (GGX)
vec3 lamp(vec3 n, vec3 v, vec3 dir, vec3 light, vec3 color, float rough) {
  vec3 l = normalize(dir), h = normalize(l + v);
  float nl = max(dot(n, l), 0.), nv = max(dot(n, v), .001), nh = max(dot(n, h), 0.), vh = max(dot(v, h), 0.);
  float a = rough * rough, a2 = a * a, q = nh * nh * (a2 - 1.) + 1.;
  float d = a2 / (PI * q * q);
  float g = .5 / max(nl * sqrt(a2 + (1. - a2) * nv * nv) + nv * sqrt(a2 + (1. - a2) * nl * nl), .0001);
  float f = .04 + .96 * pow(1. - vh, 5.);
  return nl * light * (color + PI * d * g * f);
}

vec3 filmic(vec3 c) {
  c *= .58 / .6;
  c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c;
  c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);
  return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.);
}

void main() {
  float y = part.x;
  bool arm = part.y > .05;
  float t = arm ? (part.y - .1) / .9 * 6. : 0.;
  float neck = .842 - .030 * (1. - smoothstep(0., .10, abs(at.x))) * step(.42, part.z);
  bool shirt = arm ? t < 1.62 : (y > .505 && y < neck);
  bool shorts = !arm && y > .292 && y <= .505;
  if (layer == 1.) {
    if (!shirt && !shorts) discard;
  } else if (layer == 0.) {
    if (arm ? t < 1.5 : (y > .31 && y < neck - .008)) discard;
  }
  vec3 n = normalize(facing);
#if SCAN
  float f = pow(1. - min(abs(n.z), 1.), 1.6);
  float line = smoothstep(.55, .95, abs(sin(at.y * 150.)));
  float beamY = mod(time * .22, 1.3) - .15;
  float h = (at.y + 1.) * .5;
  float beam = exp(-abs(h - beamY) * 70.);
  float trail = (1. - smoothstep(0., .22, beamY - h)) * step(h, beamY);
  vec3 c = mix(vec3(.93, .45, .30), vec3(1., .86, .74), f);
  gl_FragColor = vec4(c * (.10 + f * .95 + line * .20 + trail * .25) + vec3(1., .9, .8) * beam * .9, clamp(.20 + f * .75 + line * .25 + beam + trail * .2, 0., 1.));
#else
  vec3 color = layer == 1. ? (shorts ? vec3(.018, .019, .022) : vec3(.055, .060, .068)) : vec3(.690, .435, .314);
  float rough = layer == 1. ? .93 : .6;
  vec3 v = normalize(eye - world);
  vec3 c = lamp(n, v, vec3(-2.2, 2.2, 3.), vec3(1.25, 1.1814, 1.1078), color, rough)
    + lamp(n, v, vec3(3., 1.2, -2.4), vec3(.8239, .9145, 1.1), color, rough)
    + lamp(n, v, vec3(-3., .8, -2.), vec3(.8, .6808, .5992), color, rough)
    + color * mix(vec3(.0626, .0492, .0402), vec3(.2533, .2682, .2951), n.y * .5 + .5);
  c = filmic(c);
  gl_FragColor = vec4(mix(c * 12.92, 1.055 * pow(max(c, vec3(.0031308)), vec3(1. / 2.4)) - .055, step(.0031308, c)), 1.);
#endif
}"""
  }
}
