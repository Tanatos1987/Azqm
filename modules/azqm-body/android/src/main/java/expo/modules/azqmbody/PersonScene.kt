package expo.modules.azqmbody

import android.content.Context
import android.graphics.BitmapFactory
import android.graphics.SurfaceTexture
import android.media.MediaPlayer
import android.opengl.GLES11Ext
import android.opengl.GLES20
import android.os.Handler
import android.util.Log
import android.view.Surface
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.min
import kotlin.math.sin

/**
 * The living person: a film (or, without one, a still that breathes) whose every point is moved sideways as far as the
 * field picture says for a BMI of 20 (red) or 40 (green); blue is the light on a round belly. Made by scripts/body.
 */
internal class PersonScene(private val context: Context, private val id: String, private val handler: Handler, private val onFrame: () -> Unit) : Scene {
  private val info = JSONObject(context.assets.open("body/people.json").bufferedReader().use { it.readText() }).getJSONObject(id)
  private val aspect = info.getDouble("w").toFloat() / info.getDouble("h").toFloat()
  private val hasFilm = info.getBoolean("film")
  private val program = program(VERTEX, FRAGMENT)
  private val textures = IntArray(4)
  private val corners = ByteBuffer.allocateDirect(24).order(ByteOrder.nativeOrder()).asFloatBuffer().apply { put(floatArrayOf(-1f, -1f, 3f, -1f, -1f, 3f)).position(0) }
  private val matrix = FloatArray(16)

  private var player: MediaPlayer? = null
  private var film: SurfaceTexture? = null
  private var filmSurface: Surface? = null
  private var prepared = false
  private var live = false
  private var newFrame = false
  private var filming = false
  private var breath = 0f

  init {
    textures[0] = picture(0, bitmap("$id.webp"))
    textures[1] = picture(1, bitmap("$id-field.png"))
    textures[2] = picture(2, bitmap("$id-mask.png"))
    GLES20.glUseProgram(program)
    for ((unit, name) in listOf("still", "field", "mask", "film").withIndex()) GLES20.glUniform1i(at(name), unit)
    GLES20.glUniform4f(at("size"), info.getDouble("w").toFloat(), info.getDouble("srcX").toFloat(), info.getDouble("srcW").toFloat(), info.getDouble("range").toFloat())
    android.opengl.Matrix.setIdentityM(matrix, 0)
  }

  private fun at(name: String) = GLES20.glGetUniformLocation(program, name)

  private fun bitmap(name: String) = context.assets.open("body/$name").use { checkNotNull(BitmapFactory.decodeStream(it)) { name } }

  override fun setLive(live: Boolean) {
    this.live = live
    if (live && hasFilm && player == null) openFilm()
    if (prepared) withFilm { if (live) it.start() else it.pause() }
  }

  /** The video system may give up at any moment; then the still takes over. */
  private fun withFilm(use: (MediaPlayer) -> Unit) {
    try {
      player?.let(use)
    } catch (e: Exception) {
      Log.w("AzqmBody", "Film $id", e)
      closeFilm()
    }
  }

  /** A film that cannot be played is not an error: the still keeps breathing. */
  private fun openFilm() {
    // Set before anything can go wrong, so that [closeFilm] frees it and it is not tried again and again.
    player = MediaPlayer()
    withFilm {
      val name = IntArray(1)
      GLES20.glGenTextures(1, name, 0)
      textures[3] = name[0]
      GLES20.glActiveTexture(GLES20.GL_TEXTURE3)
      GLES20.glBindTexture(GLES11Ext.GL_TEXTURE_EXTERNAL_OES, name[0])
      smooth(GLES11Ext.GL_TEXTURE_EXTERNAL_OES)
      val target = SurfaceTexture(name[0]).also { made -> film = made }
      target.setOnFrameAvailableListener({
        newFrame = true
        onFrame()
      }, handler)
      it.apply {
        context.assets.openFd("body/$id.mp4").use { file -> setDataSource(file.fileDescriptor, file.startOffset, file.length) }
        setSurface(Surface(target).also { made -> filmSurface = made })
        isLooping = true
        setVolume(0f, 0f)
        setOnPreparedListener {
          prepared = true
          if (live) withFilm { ready -> ready.start() }
        }
        setOnErrorListener { _, what, extra ->
          Log.w("AzqmBody", "Film $id: $what/$extra")
          closeFilm()
          true
        }
        prepareAsync()
      }
    }
  }

  private fun closeFilm() {
    prepared = false
    filming = false
    newFrame = false
    player?.release()
    filmSurface?.release()
    film?.release()
    // [player] stays set, so a broken film is not opened again and again.
    filmSurface = null
    film = null
  }

  override fun wantsFrame(live: Boolean) = live && (newFrame || !filming)

  override fun draw(width: Int, height: Int, shape: Float, seconds: Float, live: Boolean) {
    if (newFrame) {
      newFrame = false
      GLES20.glActiveTexture(GLES20.GL_TEXTURE3)
      film?.run {
        updateTexImage()
        getTransformMatrix(matrix)
        filming = true
      }
    }
    // The still breathes until the film takes over, then settles so that nothing jumps.
    val wish = if (live && !filming) 0.5f + 0.5f * sin(seconds / 1.1f) else 0f
    breath += (wish - breath) * 0.12f

    val w = min(width.toFloat(), height * aspect)
    val h = w / aspect
    GLES20.glViewport(((width - w) / 2).toInt(), ((height - h) / 2).toInt(), w.toInt(), h.toInt())
    GLES20.glClearColor(0f, 0f, 0f, 0f)
    GLES20.glClear(GLES20.GL_COLOR_BUFFER_BIT or GLES20.GL_DEPTH_BUFFER_BIT)
    GLES20.glUseProgram(program)
    GLES20.glUniform2f(at("move"), shape, breath)
    GLES20.glUniform1f(at("filming"), if (filming) 1f else 0f)
    GLES20.glUniformMatrix4fv(at("film2tex"), 1, false, matrix, 0)
    val corner = GLES20.glGetAttribLocation(program, "corner")
    GLES20.glEnableVertexAttribArray(corner)
    GLES20.glVertexAttribPointer(corner, 2, GLES20.GL_FLOAT, false, 0, corners)
    GLES20.glDrawArrays(GLES20.GL_TRIANGLES, 0, 3)
    GLES20.glDisableVertexAttribArray(corner)
  }

  override fun release() {
    closeFilm()
    player = null
    GLES20.glDeleteTextures(4, textures, 0)
    GLES20.glDeleteProgram(program)
  }

  private companion object {
    const val VERTEX = """
attribute vec2 corner;
varying vec2 v;
void main() {
  v = vec2(corner.x * .5 + .5, .5 - corner.y * .5);
  gl_Position = vec4(corner, 0., 1.);
}"""

    // size: output width, where the picture starts in it, width of the picture, range of the field (all in its pixels).
    const val FRAGMENT = """
#extension GL_OES_EGL_image_external : require
precision highp float;
varying vec2 v;
uniform sampler2D still, field, mask;
uniform samplerExternalOES film;
uniform mat4 film2tex;
uniform vec4 size;
uniform vec2 move;
uniform float filming;
void main() {
  vec3 f = texture2D(field, v).rgb;
  float d = ((move.x > 0. ? f.g : f.r) - 128. / 255.) * 2. * size.w * abs(move.x);
  float chest = exp(-pow(abs(v.y - .33) / .13, 2.)) * move.y;
  float x = v.x * size.x + d - (v.x - .5) * chest * 3.2 - size.y;
  vec2 s = vec2(clamp(x / size.z, .004, .996), v.y);
  vec3 c = filming > .5 ? texture2D(film, (film2tex * vec4(s.x, 1. - s.y, 0., 1.)).xy).rgb : texture2D(still, s).rgb;
  c *= 1. + (f.b - 128. / 255.) * max(move.x, 0.);
  float a = texture2D(mask, s).r * smoothstep(1., 6., x) * (1. - smoothstep(size.z - 6., size.z - 1., x));
  gl_FragColor = vec4(min(c, 1.) * a, a);
}"""
  }
}
