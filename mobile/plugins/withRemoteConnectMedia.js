const { withDangerousMod, withMainApplication } = require("@expo/config-plugins");
const fs = require("fs");
const path = require("path");

const MODULE_KT = `package com.vibra.mobile.dev

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.support.v4.media.MediaMetadataCompat
import android.support.v4.media.session.MediaSessionCompat
import android.support.v4.media.session.PlaybackStateCompat
import androidx.core.app.NotificationCompat
import androidx.media.app.NotificationCompat.MediaStyle
import androidx.media.session.MediaButtonReceiver
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.net.URL
import java.util.concurrent.Executors

class RemoteConnectMediaModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        private const val CHANNEL_ID = "vibra_remote_connect"
        private const val NOTIFICATION_ID = 4092
        private const val EVENT_NAME = "VibraRemoteMediaCommand"
    }

    private var mediaSession: MediaSessionCompat? = null
    private val mainHandler = Handler(Looper.getMainLooper())
    private val executor = Executors.newSingleThreadExecutor()
    private var lastImageUrl: String? = null
    private var cachedBitmap: Bitmap? = null

    override fun getName(): String = "RemoteConnectMedia"

    @ReactMethod
    fun addListener(eventName: String) {
        // Required for NativeEventEmitter
    }

    @ReactMethod
    fun removeListeners(count: Int) {
        // Required for NativeEventEmitter
    }

    @ReactMethod
    fun startOrUpdateSession(params: ReadableMap) {
        val title = if (params.hasKey("title") && !params.isNull("title")) params.getString("title") ?: "Vibra Connect" else "Vibra Connect"
        val artist = if (params.hasKey("artist") && !params.isNull("artist")) params.getString("artist") ?: "Remote Playback" else "Remote Playback"
        val imageUrl = if (params.hasKey("imageUrl") && !params.isNull("imageUrl")) params.getString("imageUrl") else null
        val deviceName = if (params.hasKey("deviceName") && !params.isNull("deviceName")) params.getString("deviceName") ?: "Remote Device" else "Remote Device"
        val isPlaying = params.hasKey("isPlaying") && params.getBoolean("isPlaying")
        val positionSec = if (params.hasKey("position")) params.getDouble("position") else 0.0
        val durationSec = if (params.hasKey("duration")) params.getDouble("duration") else 0.0

        mainHandler.post {
            val session = ensureMediaSession()
            val positionMs = (positionSec * 1000.0).toLong().coerceAtLeast(0L)
            val durationMs = (durationSec * 1000.0).toLong().coerceAtLeast(0L)

            val stateBuilder = PlaybackStateCompat.Builder()
                .setActions(
                    PlaybackStateCompat.ACTION_PLAY or
                        PlaybackStateCompat.ACTION_PAUSE or
                        PlaybackStateCompat.ACTION_PLAY_PAUSE or
                        PlaybackStateCompat.ACTION_SKIP_TO_NEXT or
                        PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS or
                        PlaybackStateCompat.ACTION_SEEK_TO
                )
                .setState(
                    if (isPlaying) PlaybackStateCompat.STATE_PLAYING else PlaybackStateCompat.STATE_PAUSED,
                    positionMs,
                    if (isPlaying) 1.0f else 0.0f
                )
            session.setPlaybackState(stateBuilder.build())

            val bitmap = if (imageUrl != null && imageUrl == lastImageUrl) cachedBitmap else null
            updateMetadata(session, title, artist, deviceName, durationMs, bitmap)
            session.isActive = true
            postNotification(session, title, artist, deviceName, isPlaying, bitmap)

            if (imageUrl != null && imageUrl != lastImageUrl) {
                lastImageUrl = imageUrl
                cachedBitmap = null
                executor.execute {
                    try {
                        val url = URL(imageUrl)
                        val loaded = BitmapFactory.decodeStream(url.openConnection().getInputStream())
                        if (loaded != null && lastImageUrl == imageUrl) {
                            mainHandler.post {
                                val currentSession = mediaSession ?: return@post
                                cachedBitmap = loaded
                                updateMetadata(currentSession, title, artist, deviceName, durationMs, loaded)
                                postNotification(currentSession, title, artist, deviceName, isPlaying, loaded)
                            }
                        }
                    } catch (_: Exception) {
                    }
                }
            }
        }
    }

    @ReactMethod
    fun stopSession() {
        mainHandler.post {
            mediaSession?.let {
                it.isActive = false
                it.release()
            }
            mediaSession = null
            lastImageUrl = null
            cachedBitmap = null
            val nm = reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager
            nm?.cancel(NOTIFICATION_ID)
        }
    }

    private fun ensureMediaSession(): MediaSessionCompat {
        mediaSession?.let { return it }
        val session = MediaSessionCompat(reactContext, "VibraRemoteConnect")
        session.setCallback(object : MediaSessionCompat.Callback() {
            override fun onPlay() {
                emitCommand("play", null)
            }

            override fun onPause() {
                emitCommand("pause", null)
            }

            override fun onSkipToNext() {
                emitCommand("next", null)
            }

            override fun onSkipToPrevious() {
                emitCommand("previous", null)
            }

            override fun onSeekTo(pos: Long) {
                emitCommand("seek", pos.toDouble() / 1000.0)
            }
        }, mainHandler)
        mediaSession = session
        return session
    }

    private fun updateMetadata(
        session: MediaSessionCompat,
        title: String,
        artist: String,
        deviceName: String,
        durationMs: Long,
        artwork: Bitmap?
    ) {
        val builder = MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, title)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, artist)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, deviceName)
            .putLong(MediaMetadataCompat.METADATA_KEY_DURATION, durationMs)
        if (artwork != null) {
            builder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, artwork)
        }
        session.setMetadata(builder.build())
    }

    private fun postNotification(
        session: MediaSessionCompat,
        title: String,
        artist: String,
        deviceName: String,
        isPlaying: Boolean,
        artwork: Bitmap?
    ) {
        val nm = reactContext.getSystemService(Context.NOTIFICATION_SERVICE) as? NotificationManager ?: return
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                "Vibra Connect",
                NotificationManager.IMPORTANCE_LOW
            )
            channel.setShowBadge(false)
            nm.createNotificationChannel(channel)
        }

        val launchIntent = reactContext.packageManager.getLaunchIntentForPackage(reactContext.packageName)
        val contentIntent = if (launchIntent != null) {
            PendingIntent.getActivity(
                reactContext,
                0,
                launchIntent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
        } else null

        val prevIntent = MediaButtonReceiver.buildMediaButtonPendingIntent(
            reactContext,
            PlaybackStateCompat.ACTION_SKIP_TO_PREVIOUS
        )
        val playPauseIntent = MediaButtonReceiver.buildMediaButtonPendingIntent(
            reactContext,
            if (isPlaying) PlaybackStateCompat.ACTION_PAUSE else PlaybackStateCompat.ACTION_PLAY
        )
        val nextIntent = MediaButtonReceiver.buildMediaButtonPendingIntent(
            reactContext,
            PlaybackStateCompat.ACTION_SKIP_TO_NEXT
        )

        val builder = NotificationCompat.Builder(reactContext, CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_media_play)
            .setContentTitle(title)
            .setContentText("$artist • $deviceName")
            .setOngoing(isPlaying)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOnlyAlertOnce(true)
            .setStyle(
                MediaStyle()
                    .setMediaSession(session.sessionToken)
                    .setShowActionsInCompactView(0, 1, 2)
            )
            .addAction(android.R.drawable.ic_media_previous, "Previous", prevIntent)
            .addAction(
                if (isPlaying) android.R.drawable.ic_media_pause else android.R.drawable.ic_media_play,
                if (isPlaying) "Pause" else "Play",
                playPauseIntent
            )
            .addAction(android.R.drawable.ic_media_next, "Next", nextIntent)

        if (contentIntent != null) {
            builder.setContentIntent(contentIntent)
        }
        if (artwork != null) {
            builder.setLargeIcon(artwork)
        }

        nm.notify(NOTIFICATION_ID, builder.build())
    }

    private fun emitCommand(action: String, positionSec: Double?) {
        if (!reactContext.hasActiveReactInstance()) return
        val map = Arguments.createMap().apply {
            putString("action", action)
            if (positionSec != null) {
                putDouble("position", positionSec)
            }
        }
        reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit(EVENT_NAME, map)
    }
}
`;

const PACKAGE_KT = `package com.vibra.mobile.dev

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class RemoteConnectMediaPackage : ReactPackage {
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
        return listOf(RemoteConnectMediaModule(reactContext))
    }

    override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> {
        return emptyList()
    }
}
`;

function withRemoteConnectMedia(config) {
  config = withDangerousMod(config, [
    "android",
    async (cfg) => {
      const pkg = cfg.android?.package || "com.vibra.mobile.dev";
      const pkgPath = pkg.replace(/\./g, "/");
      const targetDir = path.join(
        cfg.modRequest.platformProjectRoot,
        "app/src/main/java",
        pkgPath
      );
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(
        path.join(targetDir, "RemoteConnectMediaModule.kt"),
        MODULE_KT.replace("package com.vibra.mobile.dev", `package ${pkg}`)
      );
      fs.writeFileSync(
        path.join(targetDir, "RemoteConnectMediaPackage.kt"),
        PACKAGE_KT.replace("package com.vibra.mobile.dev", `package ${pkg}`)
      );
      return cfg;
    },
  ]);

  config = withMainApplication(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (!contents.includes("RemoteConnectMediaPackage()")) {
      contents = contents.replace(
        "PackageList(this).packages.apply {",
        "PackageList(this).packages.apply {\n              add(RemoteConnectMediaPackage())"
      );
    }
    cfg.modResults.contents = contents;
    return cfg;
  });

  return config;
}

module.exports = withRemoteConnectMedia;
