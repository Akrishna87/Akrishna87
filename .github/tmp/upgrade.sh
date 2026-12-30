set -u
P=io.github.akrishna87.rssreader; mkdir -p out; fail=0
dump(){
  for i in 1 2 3 4; do adb shell rm -f /sdcard/d.xml; r=$(adb shell uiautomator dump /sdcard/d.xml 2>&1); adb shell cat /sdcard/d.xml > out/$1.xml 2>/dev/null
    if grep -q "isn.t responding" out/$1.xml; then echo "  system dialog, dismissing"; tap Wait $1; sleep 5; continue; fi
    grep -q '<node' out/$1.xml && break; echo "  dump $1: $r"; sleep 3; done
  adb exec-out screencap -p > out/$1.png
  echo "SCREEN $1: $(grep -oE '(text|content-desc)="[^"]+"' out/$1.xml | cut -d'"' -f2 | head -25 | tr '\n' '|')"
}
tap(){ # tap TEXT FILE : last node with that text or description
  python3 - "$1" out/$2.xml <<'PY' | xargs -r adb shell input tap
import re,sys
t,f=sys.argv[1:]; s=open(f,encoding='utf-8',errors='replace').read()
m=[re.findall(r'\d+',b) for n in re.findall(r'<node[^>]*>',s) if f'text="{t}"' in n or f'content-desc="{t}"' in n for b in re.findall(r'bounds="([^"]+)"',n)]
if m: a,b,c,d=map(int,m[-1]); print((a+c)//2,(b+d)//2)
PY
}
check(){ if grep -q "$2" out/$1.xml; then echo "PASS $3"; else echo "FAIL $3"; fail=1; fi; }
sleep 30; adb shell settings put global hide_error_dialogs 1
adb logcat -c
adb install old.apk; adb shell pm grant $P android.permission.POST_NOTIFICATIONS
adb shell dumpsys package $P | grep -E 'versionCode|versionName'
adb shell am start -W -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT https://hnrss.org/frontpage -n $P/.MainActivity
sleep 6; dump 1-add; tap Add 1-add; sleep 12; dump 2-old-feed
check 2-old-feed 'Hacker News' "old version shows the feed"
adb shell am force-stop $P
adb install -r new.apk && echo "PASS installs over the previous release" || { echo "FAIL install over"; fail=1; }
adb shell dumpsys package $P | grep -E 'versionCode|versionName|android.permission'
adb shell am start -W -n $P/.MainActivity; sleep 8; dump 3-new-home; tap "Open menu" 3-new-home; sleep 2; dump 4-new-drawer
check 4-new-drawer 'Hacker News' "feed kept after the update"
tap "Hacker News: Front Page" 4-new-drawer; sleep 3; dump 5-new-list; 
adb shell input tap 540 700; sleep 4; dump 6-new-article
check 6-new-article 'Open in browser' "article opens"
adb shell am start -W -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT https://blog.jsoup.invalid/x -n $P/.MainActivity; sleep 3; dump 7-share
check 7-share 'Add Feed' "share opens Add Feed"
adb logcat -d > out/logcat.txt
if grep -A8 'FATAL EXCEPTION' out/logcat.txt | grep -q $P; then grep -A20 'FATAL EXCEPTION' out/logcat.txt; echo "FAIL crash"; fail=1; else echo "PASS no crash"; fi
exit $fail
