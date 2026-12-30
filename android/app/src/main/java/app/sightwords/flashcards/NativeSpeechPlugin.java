package app.sightwords.flashcards;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

@CapacitorPlugin(
    name = "NativeSpeech",
    permissions = {
        @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = NativeSpeechPlugin.MICROPHONE)
    }
)
public class NativeSpeechPlugin extends Plugin {
    static final String MICROPHONE = "microphone";
    private static final String DEFAULT_LANGUAGE = "en-AU";
    private static final int RESTART_DELAY_MS = 80;
    private static final int BUSY_RETRY_DELAY_MS = 220;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private boolean keepListening = false;
    private boolean sessionActive = false;
    private String language = DEFAULT_LANGUAGE;
    private int maxResults = 10;
    private int resultIndex = 0;
    private final ArrayList<JSObject> accumulatedResults = new ArrayList<>();
    private PluginCall pendingStartCall;

    @PluginMethod
    public void available(PluginCall call) {
        JSObject result = new JSObject();
        result.put("available", SpeechRecognizer.isRecognitionAvailable(getContext()));
        call.resolve(result);
    }

    @PluginMethod
    public void start(PluginCall call) {
        if (getPermissionState(MICROPHONE) != PermissionState.GRANTED) {
            pendingStartCall = call;
            requestPermissionForAlias(MICROPHONE, call, "microphonePermissionCallback");
            return;
        }
        beginListening(call);
    }

    @PermissionCallback
    private void microphonePermissionCallback(PluginCall call) {
        PluginCall startCall = pendingStartCall != null ? pendingStartCall : call;
        pendingStartCall = null;
        if (getPermissionState(MICROPHONE) != PermissionState.GRANTED) {
            emitError("not-allowed");
            startCall.reject("Microphone permission was not granted.", "not-allowed");
            return;
        }
        beginListening(startCall);
    }

    @PluginMethod
    public void stop(PluginCall call) {
        mainHandler.post(() -> {
            stopInternal(false);
            call.resolve();
        });
    }

    @Override
    protected void handleOnPause() {
        mainHandler.post(() -> {
            if (keepListening) {
                destroyRecognizer();
                sessionActive = false;
            }
        });
    }

    @Override
    protected void handleOnResume() {
        mainHandler.post(() -> {
            if (keepListening && !sessionActive) {
                startRecognizer();
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        mainHandler.post(() -> stopInternal(false));
    }

    private void beginListening(PluginCall call) {
        language = call.getString("language", DEFAULT_LANGUAGE);
        if (language == null || language.trim().isEmpty()) {
            language = DEFAULT_LANGUAGE;
        }
        Integer requestedMax = call.getInt("maxResults");
        maxResults = requestedMax == null ? 10 : Math.max(1, Math.min(10, requestedMax));

        mainHandler.post(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
                emitError("service-not-allowed");
                call.reject("Speech recognition is not available on this device.", "service-not-allowed");
                return;
            }
            keepListening = true;
            accumulatedResults.clear();
            resultIndex = 0;
            startRecognizer();
            call.resolve();
        });
    }

    private void startRecognizer() {
        if (!keepListening) return;
        destroyRecognizer();
        try {
            recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
            recognizer.setRecognitionListener(new ContinuousRecognitionListener());
            recognizer.startListening(buildIntent());
            sessionActive = true;
        } catch (Exception error) {
            sessionActive = false;
            scheduleRestart(BUSY_RETRY_DELAY_MS);
        }
    }

    private Intent buildIntent() {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, language);
        intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, language);
        intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, maxResults);
        intent.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 700);
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 500);
        intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_MINIMUM_LENGTH_MILLIS, 350);
        return intent;
    }

    private void scheduleRestart(int delayMs) {
        if (!keepListening) return;
        mainHandler.postDelayed(() -> {
            if (keepListening) startRecognizer();
        }, delayMs);
    }

    private void stopInternal(boolean emitEnd) {
        keepListening = false;
        sessionActive = false;
        mainHandler.removeCallbacksAndMessages(null);
        destroyRecognizer();
        accumulatedResults.clear();
        resultIndex = 0;
        if (emitEnd) {
            notifyListeners("end", new JSObject());
        }
    }

    private void destroyRecognizer() {
        if (recognizer == null) return;
        try {
            recognizer.stopListening();
        } catch (Exception ignored) {
            // already stopped
        }
        try {
            recognizer.cancel();
        } catch (Exception ignored) {
            // already cancelled
        }
        try {
            recognizer.destroy();
        } catch (Exception ignored) {
            // already destroyed
        }
        recognizer = null;
        sessionActive = false;
    }

    private void emitResults(Bundle results, boolean isFinal) {
        ArrayList<String> matches = results == null ? null : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (matches == null || matches.isEmpty()) return;

        JSObject result = new JSObject();
        result.put("isFinal", isFinal);
        JSArray transcripts = new JSArray();
        int count = Math.min(matches.size(), maxResults);
        for (int i = 0; i < count; i += 1) {
            String text = matches.get(i);
            if (text == null) continue;
            String trimmed = text.trim();
            if (trimmed.isEmpty()) continue;
            transcripts.put(trimmed);
            JSObject alternative = new JSObject();
            alternative.put("transcript", trimmed);
            result.put(String.valueOf(i), alternative);
        }
        if (transcripts.length() == 0) return;
        result.put("length", transcripts.length());
        result.put("transcripts", transcripts);

        if (accumulatedResults.size() <= resultIndex) {
            accumulatedResults.add(result);
        } else {
            accumulatedResults.set(resultIndex, result);
        }

        JSArray resultsArray = new JSArray();
        for (JSObject item : accumulatedResults) {
            resultsArray.put(item);
        }

        JSObject event = new JSObject();
        event.put("resultIndex", resultIndex);
        event.put("results", resultsArray);
        event.put("isFinal", isFinal);
        event.put("matches", transcripts);
        notifyListeners(isFinal ? "result" : "partial", event);

        if (isFinal) {
            resultIndex += 1;
        }
    }

    private void emitError(String error) {
        JSObject payload = new JSObject();
        payload.put("error", error);
        notifyListeners("error", payload);
    }

    private class ContinuousRecognitionListener implements RecognitionListener {
        @Override
        public void onReadyForSpeech(Bundle params) {}

        @Override
        public void onBeginningOfSpeech() {}

        @Override
        public void onRmsChanged(float rmsdB) {}

        @Override
        public void onBufferReceived(byte[] buffer) {}

        @Override
        public void onEndOfSpeech() {}

        @Override
        public void onError(int error) {
            sessionActive = false;
            if (!keepListening) return;

            if (error == SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) {
                keepListening = false;
                emitError("not-allowed");
                notifyListeners("end", new JSObject());
                return;
            }

            if (error == SpeechRecognizer.ERROR_RECOGNIZER_BUSY || error == SpeechRecognizer.ERROR_CLIENT) {
                scheduleRestart(BUSY_RETRY_DELAY_MS);
                return;
            }

            if (
                error == SpeechRecognizer.ERROR_NO_MATCH ||
                error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT ||
                error == SpeechRecognizer.ERROR_NETWORK ||
                error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT ||
                error == SpeechRecognizer.ERROR_SERVER ||
                error == SpeechRecognizer.ERROR_AUDIO
            ) {
                scheduleRestart(RESTART_DELAY_MS);
                return;
            }

            scheduleRestart(BUSY_RETRY_DELAY_MS);
        }

        @Override
        public void onResults(Bundle results) {
            sessionActive = false;
            emitResults(results, true);
            if (keepListening) scheduleRestart(RESTART_DELAY_MS);
        }

        @Override
        public void onPartialResults(Bundle partialResults) {
            emitResults(partialResults, false);
        }

        @Override
        public void onEvent(int eventType, Bundle params) {}
    }
}
