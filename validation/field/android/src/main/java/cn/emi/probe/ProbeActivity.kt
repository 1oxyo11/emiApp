package cn.emi.probe

import android.Manifest
import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.os.*
import android.speech.*
import android.speech.tts.*
import android.widget.*
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.*

class ProbeActivity : Activity() {
    private lateinit var status: TextView
    private lateinit var start: Button
    private lateinit var hotspot: CheckBox
    private lateinit var live: CheckBox
    private lateinit var tts: TextToSpeech
    private var recognizer: SpeechRecognizer? = null
    private val clock = Handler(Looper.getMainLooper())
    private val log by lazy { File(filesDir, "voice.jsonl") }
    private var active: String? = null
    private var row = JSONObject()
    private var origin = 0L
    private fun now() = SystemClock.elapsedRealtime()

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        val content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(48, 120, 48, 48)
        }
        content.addView(TextView(this).apply {
            textSize = 23f
            text = "轻舟 · 语音测量\n\n请说「今天学习有点累」"
        })
        hotspot = CheckBox(this).apply { text = "电脑已切换到手机热点（默认校园网）" }
        hotspot.isEnabled = false
        live = CheckBox(this).apply {
            text = "使用电脑模型（不勾选即手机离线演示）"
            setOnCheckedChangeListener { _, enabled -> hotspot.isEnabled = enabled }
        }
        start = Button(this).apply {
            text = "开始一次测量"
            isEnabled = false
            setOnClickListener { begin() }
        }
        status = TextView(this).apply { text = "正在检查离线中文语音能力…" }
        listOf(hotspot, live, start, status).forEach { content.addView(it) }
        setContentView(content)
        if (!SpeechRecognizer.isOnDeviceRecognitionAvailable(this)) {
            status.text = "本机不支持端侧语音识别，已停止。"
            return
        }
        tts = TextToSpeech(this) { code -> clock.post {
            if (!isDestroyed) configureVoice(code)
        } }
    }

    private fun configureVoice(code: Int) {
        if (code != TextToSpeech.SUCCESS) { status.text = "语音合成初始化失败"; return }
        val local = tts.voices?.firstOrNull { it.locale.language == "zh" && !it.isNetworkConnectionRequired }
        if (local == null || tts.setVoice(local) != TextToSpeech.SUCCESS) {
            status.text = "请先安装离线中文语音包"
            return
        }
        tts.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String) {}
            override fun onAudioAvailable(id: String, bytes: ByteArray) {
                val at = now()
                clock.post {
                    if (active == id && bytes.isNotEmpty() && !row.has("audio")) row.put("audio", at-origin)
                }
            }
            override fun onDone(id: String) {
                val at = now()
                clock.post {
                    if (active == id) {
                        row.put("end",at-origin)
                        finishRun(id, if (row.has("audio")) null else "no_pcm")
                    }
                }
            }
            override fun onError(id: String) { clock.post { finishRun(id,"tts") } }
        })
        status.text = "离线演示已就绪，回复为固定话术。音频和识别文本不写入日志。"
        start.isEnabled = true
    }

    private fun begin() {
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO),1)
            status.text = "允许麦克风权限后再次点击开始"
            return
        }
        val id = UUID.randomUUID().toString()
        active = id
        start.isEnabled = false
        live.isEnabled = false
        hotspot.isEnabled = false
        val mode = if (live.isChecked) "live" else "demo"
        row = JSONObject().put("id",id).put("network",if (hotspot.isChecked) "hotspot" else "campus").put("mode",mode)
        origin = 0
        status.text = "准备录音…"
        clock.postDelayed({ finishRun(id,"timeout") },30000)
        try {
            val listener = object : RecognitionListener {
                override fun onReadyForSpeech(params: Bundle?) { if (active==id) status.text = "请说测试句" }
                override fun onBeginningOfSpeech() {}
                override fun onEndOfSpeech() { if (active==id) origin = now() }
                override fun onResults(results: Bundle?) {
                    if (active!=id) return
                    val text = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
                    if (origin==0L || text?.filter { it.isLetter() } != "今天学习有点累") {
                        finishRun(id,"asr")
                        return
                    }
                    row.put("asr",now()-origin)
                    if (mode=="demo") {
                        status.text = "离线演示 · 正在播放固定回复"
                        if (tts.speak("辛苦了，先歇一会儿吧。",TextToSpeech.QUEUE_FLUSH,null,id)!=TextToSpeech.SUCCESS)
                            finishRun(id,"speak")
                        return
                    }
                    status.text = "识别成功，等待回复…"
                    Thread { request(id,mode) }.start()
                }
                override fun onError(error: Int) { finishRun(id,"asr_"+error) }
                override fun onRmsChanged(rmsdB: Float) {}
                override fun onBufferReceived(buffer: ByteArray?) {}
                override fun onPartialResults(partialResults: Bundle?) {}
                override fun onEvent(eventType: Int, params: Bundle?) {}
            }
            recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(this).apply {
                setRecognitionListener(listener)
                startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL,RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE,"zh-CN")
                    .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE,true))
            }
        } catch (e: Exception) { finishRun(id,"recognizer") }
    }

    private fun request(id: String, mode: String) {
        val conn = URL("http://127.0.0.1:8765/fixture").openConnection() as HttpURLConnection
        try {
            conn.requestMethod = "POST"
            conn.instanceFollowRedirects = false
            conn.connectTimeout = 3000
            conn.readTimeout = 14000
            conn.setRequestProperty("X-Emi-Test","1")
            conn.setRequestProperty("X-Emi-Mode",mode)
            val answer = StringBuilder()
            var first = 0L
            var done = false
            conn.inputStream.bufferedReader().useLines { lines ->
                for (line in lines) {
                    val packet = JSONObject(line)
                    check(packet.getString("mode")==mode)
                    if (packet.optBoolean("done")) { done=true; break }
                    val token = packet.getString("token")
                    if (first==0L && token.isNotBlank()) first=now()
                    answer.append(token)
                    check(answer.length<=256)
                }
            }
            check(done && first>0)
            clock.post {
                if (active==id) {
                    row.put("token",first-origin)
                    if (tts.speak(answer.toString(),TextToSpeech.QUEUE_FLUSH,null,id)!=TextToSpeech.SUCCESS)
                        finishRun(id,"speak")
                }
            }
        } catch (e: Exception) { clock.post { finishRun(id,"relay") } }
        finally { conn.disconnect() }
    }

    private fun finishRun(id: String, failure: String?) {
        if (active!=id) return
        active=null
        recognizer?.destroy()
        recognizer=null
        if (failure!=null) tts.stop()
        row.put("status",if(failure==null) "ok" else "failed")
        if(failure!=null) row.put("reason",failure)
        status.text = try {
            log.appendText(row.toString()+"\n")
            when {
                failure!=null -> "失败已记录："+failure
                row.getString("mode")=="demo" -> "离线演示 · 识别定稿 "+row.getLong("asr")+" ms，首段音频 "+row.getLong("audio")+" ms。未调用模型。"
                else -> "已记录。首字 "+row.getLong("token")+" ms，首音 "+row.getLong("audio")+" ms"
            }
        } catch (e: Exception) { "写入失败，请检查存储空间" }
        start.isEnabled=true
        live.isEnabled=true
        hotspot.isEnabled=live.isChecked
    }

    override fun onStop() {
        active?.let { finishRun(it,"background") }
        super.onStop()
    }

    override fun onDestroy() {
        clock.removeCallbacksAndMessages(null)
        if (::tts.isInitialized) tts.shutdown()
        super.onDestroy()
    }
}
