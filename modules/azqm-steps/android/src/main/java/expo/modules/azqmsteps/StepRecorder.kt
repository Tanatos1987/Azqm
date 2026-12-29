package expo.modules.azqmsteps

import android.annotation.SuppressLint
import android.content.Context
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.fitness.FitnessLocal
import com.google.android.gms.fitness.LocalRecordingClient
import com.google.android.gms.fitness.data.LocalDataType
import com.google.android.gms.fitness.data.LocalField
import com.google.android.gms.fitness.request.LocalDataReadRequest
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.Tasks
import java.util.TimeZone
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/**
 * Steps from Google's Recording API: Play services count them in the background and keep them on the phone for 10 days.
 * The bare step sensor would not do: it stops counting when no app listens. The only place that knows about Google, so
 * Health Connect can replace it later.
 */
@SuppressLint("MissingPermission") // asked for by the app before start(); without it the calls fail and are caught
class StepRecorder(private val context: Context) {
  private val client by lazy { FitnessLocal.getLocalRecordingClient(context) }

  fun isSupported(): Boolean =
    GoogleApiAvailability.getInstance()
      .isGooglePlayServicesAvailable(context, LocalRecordingClient.LOCAL_RECORDING_CLIENT_MIN_VERSION_CODE) == ConnectionResult.SUCCESS

  suspend fun subscribe() {
    wait(client.subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA))
  }

  suspend fun unsubscribe() {
    wait(client.unsubscribe(LocalDataType.TYPE_STEP_COUNT_DELTA))
  }

  suspend fun read(from: Long, to: Long): Int {
    val start = from / 1000
    val end = to / 1000
    if (end <= start) return 0
    val request = LocalDataReadRequest.Builder()
      .aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA)
      .bucketByTime((end - start).toInt(), TimeUnit.SECONDS)
      .setTimeRange(start, end, TimeUnit.SECONDS)
      .build()
    return wait(client.readData(request)).buckets
      .flatMap { it.dataSets }
      .flatMap { it.dataPoints }
      .sumOf { it.getValue(LocalField.FIELD_STEPS).asInt() }
  }

  /** Copies the last `count` days into our own store and returns everything stored. */
  suspend fun collect(store: StepStore, count: Int): Map<String, Int> {
    val now = System.currentTimeMillis()
    val found = (0 until count)
      .mapNotNull { Days.span(now, it, TimeZone.getDefault(), store.since) }
      .associate { it.key to read(it.from, it.to) }
    return store.add(found)
  }

  private suspend fun <T> wait(task: Task<T>): T = withContext(Dispatchers.IO) { Tasks.await(task, 10, TimeUnit.SECONDS) }
}
