package expo.modules.azqmbody

import android.graphics.Bitmap
import android.graphics.SurfaceTexture
import android.opengl.EGL14
import android.opengl.EGLConfig
import android.opengl.EGLContext
import android.opengl.EGLDisplay
import android.opengl.EGLSurface
import android.opengl.GLES20
import android.opengl.GLUtils

/** One OpenGL ES 2 context on one surface. */
internal class Egl(surfaceTexture: SurfaceTexture) {
  private val display: EGLDisplay = EGL14.eglGetDisplay(EGL14.EGL_DEFAULT_DISPLAY)
  private val context: EGLContext
  private val surface: EGLSurface

  init {
    val version = IntArray(2)
    check(EGL14.eglInitialize(display, version, 0, version, 1)) { "eglInitialize" }
    // Smooth edges where the phone offers them, otherwise without.
    val config = chooseConfig(4) ?: chooseConfig(0) ?: error("eglChooseConfig")
    context = EGL14.eglCreateContext(display, config, EGL14.EGL_NO_CONTEXT, intArrayOf(EGL14.EGL_CONTEXT_CLIENT_VERSION, 2, EGL14.EGL_NONE), 0)
    check(context != EGL14.EGL_NO_CONTEXT) { "eglCreateContext" }
    surface = EGL14.eglCreateWindowSurface(display, config, surfaceTexture, intArrayOf(EGL14.EGL_NONE), 0)
    check(surface != EGL14.EGL_NO_SURFACE) { "eglCreateWindowSurface" }
    check(EGL14.eglMakeCurrent(display, surface, surface, context)) { "eglMakeCurrent" }
  }

  private fun chooseConfig(samples: Int): EGLConfig? {
    val want = intArrayOf(
      EGL14.EGL_RENDERABLE_TYPE, EGL14.EGL_OPENGL_ES2_BIT, EGL14.EGL_SURFACE_TYPE, EGL14.EGL_WINDOW_BIT,
      EGL14.EGL_RED_SIZE, 8, EGL14.EGL_GREEN_SIZE, 8, EGL14.EGL_BLUE_SIZE, 8, EGL14.EGL_ALPHA_SIZE, 8, EGL14.EGL_DEPTH_SIZE, 16,
      EGL14.EGL_SAMPLE_BUFFERS, if (samples > 0) 1 else 0, EGL14.EGL_SAMPLES, samples, EGL14.EGL_NONE,
    )
    val found = arrayOfNulls<EGLConfig>(1)
    val count = IntArray(1)
    return if (EGL14.eglChooseConfig(display, want, 0, found, 0, 1, count, 0) && count[0] > 0) found[0] else null
  }

  fun show() {
    check(EGL14.eglSwapBuffers(display, surface)) { "eglSwapBuffers ${EGL14.eglGetError()}" }
  }

  fun release() {
    EGL14.eglMakeCurrent(display, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_SURFACE, EGL14.EGL_NO_CONTEXT)
    EGL14.eglDestroySurface(display, surface)
    EGL14.eglDestroyContext(display, context)
    EGL14.eglReleaseThread()
  }
}

internal fun program(vertex: String, fragment: String): Int {
  fun shader(type: Int, source: String): Int {
    val id = GLES20.glCreateShader(type)
    GLES20.glShaderSource(id, source)
    GLES20.glCompileShader(id)
    val ok = IntArray(1)
    GLES20.glGetShaderiv(id, GLES20.GL_COMPILE_STATUS, ok, 0)
    check(ok[0] != 0) { "shader: ${GLES20.glGetShaderInfoLog(id)}" }
    return id
  }
  val id = GLES20.glCreateProgram()
  GLES20.glAttachShader(id, shader(GLES20.GL_VERTEX_SHADER, vertex))
  GLES20.glAttachShader(id, shader(GLES20.GL_FRAGMENT_SHADER, fragment))
  GLES20.glLinkProgram(id)
  val ok = IntArray(1)
  GLES20.glGetProgramiv(id, GLES20.GL_LINK_STATUS, ok, 0)
  check(ok[0] != 0) { "program: ${GLES20.glGetProgramInfoLog(id)}" }
  return id
}

/** Puts a picture on texture unit [unit] and frees the bitmap. */
internal fun picture(unit: Int, bitmap: Bitmap): Int {
  val id = IntArray(1)
  GLES20.glGenTextures(1, id, 0)
  GLES20.glActiveTexture(GLES20.GL_TEXTURE0 + unit)
  GLES20.glBindTexture(GLES20.GL_TEXTURE_2D, id[0])
  smooth(GLES20.GL_TEXTURE_2D)
  GLUtils.texImage2D(GLES20.GL_TEXTURE_2D, 0, bitmap, 0)
  bitmap.recycle()
  return id[0]
}

internal fun smooth(target: Int) {
  GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_MIN_FILTER, GLES20.GL_LINEAR)
  GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_MAG_FILTER, GLES20.GL_LINEAR)
  GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_WRAP_S, GLES20.GL_CLAMP_TO_EDGE)
  GLES20.glTexParameteri(target, GLES20.GL_TEXTURE_WRAP_T, GLES20.GL_CLAMP_TO_EDGE)
}
