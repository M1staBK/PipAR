package com.pip.ar

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import java.util.Calendar

object Icons {
    val moods = listOf("happy", "love", "sleepy", "sad")

    fun set(context: Context, mood: String) {
        val pm = context.packageManager
        // enable the new icon first, so there is always one in the launcher
        for (name in moods.sortedBy { it != mood }) {
            val state = if (name == mood) PackageManager.COMPONENT_ENABLED_STATE_ENABLED
            else PackageManager.COMPONENT_ENABLED_STATE_DISABLED
            val alias = ComponentName(context.packageName, "com.pip.ar.Icon_$name")
            pm.setComponentEnabledSetting(alias, state, PackageManager.DONT_KILL_APP)
        }
    }

    private fun alarm(context: Context, id: Int, mood: String): PendingIntent {
        val intent = Intent(context, MoodReceiver::class.java).putExtra("mood", mood)
        return PendingIntent.getBroadcast(context, id, intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun nextHour(hour: Int): Long {
        val c = Calendar.getInstance()
        c.set(Calendar.HOUR_OF_DAY, hour)
        c.set(Calendar.MINUTE, 0)
        if (c.timeInMillis <= System.currentTimeMillis()) c.add(Calendar.DATE, 1)
        return c.timeInMillis
    }

    fun schedule(context: Context) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        am.set(AlarmManager.RTC, nextHour(22), alarm(context, 1, "sleepy"))
        am.set(AlarmManager.RTC, nextHour(7), alarm(context, 2, "happy"))
        am.set(AlarmManager.RTC, System.currentTimeMillis() + AlarmManager.INTERVAL_DAY, alarm(context, 3, "sad"))
    }

    fun cancel(context: Context) {
        val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        listOf("sleepy", "happy", "sad").forEachIndexed { i, mood -> am.cancel(alarm(context, i + 1, mood)) }
    }
}

class MoodReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Icons.set(context, intent.getStringExtra("mood") ?: "happy")
    }
}
