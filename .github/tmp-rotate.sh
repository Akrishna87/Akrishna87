set -euo pipefail
api=$(adb shell getprop ro.build.version.sdk | tr -d '\r'); echo "ANDROID API $api"
ver() { adb shell dumpsys package "$1" | grep -m1 versionCode | tr -s ' '; }
try() { # app package activity
  local a=$1 p=$2 m=$3
  echo "--- $a"; adb install old/$a.apk; ver $p
  adb shell am start -W -n $p/$m; sleep 5
  adb install -r new1/$a.apk; ver $p; echo "OK $a: public key -> private key"
  adb install -r new2/$a.apk; echo "OK $a: private key -> next private-key build"
  if adb install -r plain/$a.apk > out.txt 2>&1; then r=accepted; else r=refused; fi
  cat out.txt; echo "$a: a build with only the public key is $r"
  if [ "$api" -ge 28 ]; then [ $r = refused ]; grep -q INSTALL_FAILED_UPDATE_INCOMPATIBLE out.txt; fi
  adb logcat -c || true; adb shell am start -W -n $p/$m; sleep 6; adb shell pidof $p
  if adb logcat -d | grep -A2 "FATAL EXCEPTION" | grep "$p"; then exit 1; fi
}
try Pakkam io.github.akrishna87.pakkam .MainActivity
try MyVideos io.github.akrishna87.myvideos .MainActivity
try SaveIt io.github.akrishna87.songgrab io.github.akrishna87.saveit.MainActivity
echo "ROTATION OK on API $api"
