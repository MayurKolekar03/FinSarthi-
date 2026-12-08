package expo.modules.smsreader

import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class ExpoSmsReaderModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("ExpoSmsReader")

    AsyncFunction("getSmsList") { minDate: Double, maxCount: Int ->
      val context = appContext.reactContext ?: return@AsyncFunction emptyList<Map<String, Any>>()
      val messages = mutableListOf<Map<String, Any>>()

      try {
        val uri = Uri.parse("content://sms/inbox")
        val projection = arrayOf("_id", "address", "body", "date")
        val minDateLong = minDate.toLong()
        val selection = if (minDateLong > 0) "date > ?" else null
        val selectionArgs = if (minDateLong > 0) arrayOf(minDateLong.toString()) else null
        val sortOrder = "date DESC"

        context.contentResolver.query(uri, projection, selection, selectionArgs, sortOrder)?.use { cursor ->
          val idIdx = cursor.getColumnIndex("_id")
          val addressIdx = cursor.getColumnIndex("address")
          val bodyIdx = cursor.getColumnIndex("body")
          val dateIdx = cursor.getColumnIndex("date")

          var count = 0
          val limit = if (maxCount > 0) maxCount else 100

          while (cursor.moveToNext() && count < limit) {
            val id = if (idIdx != -1) cursor.getString(idIdx) ?: "" else ""
            val address = if (addressIdx != -1) cursor.getString(addressIdx) ?: "" else ""
            val body = if (bodyIdx != -1) cursor.getString(bodyIdx) ?: "" else ""
            val date = if (dateIdx != -1) cursor.getLong(dateIdx) else 0L

            messages.add(
              mapOf(
                "_id" to id,
                "address" to address,
                "body" to body,
                "date" to date.toDouble()
              )
            )
            count++
          }
        }
      } catch (e: Exception) {
        android.util.Log.w("ExpoSmsReader", "Failed to query SMS inbox: ${e.message}")
      }

      messages
    }
  }
}
