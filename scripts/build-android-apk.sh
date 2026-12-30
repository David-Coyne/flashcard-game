#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

OUT_DIR="${OUT_DIR:-$ROOT/artifacts}"
APK_NAME="${APK_NAME:-Sight-Words.apk}"
mkdir -p "$OUT_DIR"

if [[ -z "${ANDROID_HOME:-}" && -z "${ANDROID_SDK_ROOT:-}" ]]; then
  echo "ANDROID_HOME or ANDROID_SDK_ROOT must point to an Android SDK." >&2
  exit 1
fi

export ANDROID_HOME="${ANDROID_HOME:-$ANDROID_SDK_ROOT}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"

latest_build_tools() {
  local dir
  for dir in $(ls -d "$ANDROID_HOME"/build-tools/* | sort -V | tac); do
    if [[ -x "$dir/apksigner" ]]; then
      echo "$dir"
      return 0
    fi
  done
  echo "Could not find apksigner in $ANDROID_HOME/build-tools." >&2
  return 1
}

BUILD_TOOLS="$(latest_build_tools)"

npm run build
npx cap sync android

cd "$ROOT/android"

if [[ -n "${ANDROID_KEYSTORE_BASE64:-}" ]]; then
  KEYSTORE_PATH="$ROOT/android/release.keystore"
  echo "$ANDROID_KEYSTORE_BASE64" | base64 --decode > "$KEYSTORE_PATH"
  export ANDROID_KEYSTORE_PATH="$KEYSTORE_PATH"
fi

if [[ -n "${ANDROID_KEYSTORE_PATH:-}" && -f "${ANDROID_KEYSTORE_PATH}" ]]; then
  echo "Building a release APK signed with the provided keystore."
  ./gradlew assembleRelease --no-daemon
  UNSIGNED="$ROOT/android/app/build/outputs/apk/release/app-release-unsigned.apk"
  SIGNED_GRADLE="$ROOT/android/app/build/outputs/apk/release/app-release.apk"
  if [[ -f "$SIGNED_GRADLE" ]]; then
    cp "$SIGNED_GRADLE" "$OUT_DIR/$APK_NAME"
  else
    ALIGNED="$ROOT/android/app/build/outputs/apk/release/app-release-aligned.apk"
    "$BUILD_TOOLS/zipalign" -f 4 "$UNSIGNED" "$ALIGNED"
    "$BUILD_TOOLS/apksigner" sign \
      --ks "$ANDROID_KEYSTORE_PATH" \
      --ks-pass "pass:${ANDROID_KEYSTORE_PASSWORD}" \
      --ks-key-alias "${ANDROID_KEY_ALIAS}" \
      --key-pass "pass:${ANDROID_KEY_PASSWORD:-$ANDROID_KEYSTORE_PASSWORD}" \
      --out "$OUT_DIR/$APK_NAME" \
      "$ALIGNED"
  fi
else
  echo "No release keystore was provided. Building a debug-signed APK that can still be installed."
  ./gradlew assembleDebug --no-daemon
  cp "$ROOT/android/app/build/outputs/apk/debug/app-debug.apk" "$OUT_DIR/$APK_NAME"
fi

"$BUILD_TOOLS/apksigner" verify --verbose "$OUT_DIR/$APK_NAME"
echo "Wrote $OUT_DIR/$APK_NAME"
