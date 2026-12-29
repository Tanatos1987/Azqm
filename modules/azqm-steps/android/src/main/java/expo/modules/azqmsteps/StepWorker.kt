package expo.modules.azqmsteps

import android.content.Context
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CancellationException

/** The quiet check in the background: takes the steps from Play services and redraws the widgets. */
class StepWorker(context: Context, params: WorkerParameters) : CoroutineWorker(context, params) {
  override suspend fun doWork(): Result {
    val store = StepStore(applicationContext)
    if (store.on) {
      try {
        StepRecorder(applicationContext).collect(store, DAYS)
      } catch (e: CancellationException) {
        throw e
      } catch (e: Exception) {
        // No permission any more, Play services being updated…: the next check tries again.
      }
    }
    Widgets.refresh(applicationContext)
    return Result.success()
  }

  companion object {
    private const val NAME = "azqm-steps"
    private const val DAYS = 3

    /** Every 15 minutes while a widget is on the home screen (the shortest Android allows), otherwise 4 times a day. */
    fun plan(context: Context) {
      val work = WorkManager.getInstance(context)
      val minutes = if (Widgets.placed(context)) 15L else if (StepStore(context).on) 6 * 60L else null
      if (minutes == null) {
        work.cancelUniqueWork(NAME)
        return
      }
      val request = PeriodicWorkRequestBuilder<StepWorker>(minutes, TimeUnit.MINUTES).build()
      work.enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.UPDATE, request)
    }

    fun now(context: Context) {
      WorkManager.getInstance(context).enqueueUniqueWork("$NAME-now", ExistingWorkPolicy.REPLACE, OneTimeWorkRequestBuilder<StepWorker>().build())
    }
  }
}
