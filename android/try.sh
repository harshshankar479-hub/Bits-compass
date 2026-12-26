#!/bin/bash
# Tries the app on a simulated phone, with the internet switched off.
P=io.github.harshshankar479hub.campuscompass; O=out; L='https://bits-compass.vercel.app/'
shot(){ sleep "$2"; adb exec-out screencap -p > $O/$1.png; }
open(){ adb shell "am start -n $P/.MainActivity -a android.intent.action.VIEW -d '$1'" >/dev/null; }
tapon(){ adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; sleep 1; adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb pull -q /sdcard/u.xml u.xml; python3 - "$1" <<'PY' | xargs -r adb shell input tap
import re,sys
for n in re.findall(r'<node [^>]*>',open('u.xml',encoding='utf8').read()):
    if re.search(r'(text|content-desc)="[^"]*'+re.escape(sys.argv[1]),n):
        a,b,c,d=map(int,re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',n).groups())
        if c>a and d>b: print((a+c)//2,(b+d)//2);break
PY
}
# The final, compressed build, with a throwaway signature so the simulated phone accepts it
keytool -genkeypair -keystore /tmp/try.jks -storepass android -keypass android -alias t -keyalg RSA -dname CN=try -validity 30
java -jar $O/apksigner.jar sign --ks /tmp/try.jks --ks-pass pass:android --out /tmp/try.apk $O/app.apk && adb install -r /tmp/try.apk || exit 1
adb shell cmd connectivity airplane-mode enable; adb shell svc wifi disable; adb shell svc data disable; sleep 4
{ echo "Internet while testing:"; adb shell ping -c 1 -W 3 8.8.8.8 2>&1 | tail -2; adb shell dumpsys webviewupdate | grep -m1 "Current WebView"; } > $O/test.txt
adb shell settings put global hide_error_dialogs 1; sleep 20; adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS >/dev/null
adb logcat -c
adb shell am start -n $P/.MainActivity >/dev/null; shot 1-first-open-offline 45
for k in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global $k 1; done; adb shell am force-stop $P; adb shell am start -n $P/.MainActivity >/dev/null; sleep 15
tapon "BITS Pilani, Goa"; for i in $(seq -w 16); do shot 1-welcome-$i 1; done
open "$L?campus=iit-delhi"; shot 2-iit-delhi-offline 30
open "$L?campus=bits-goa&from=ah-4&to=library&view=3d"; shot 3-route-3d-offline 40
tapon "Share route"; sleep 3; adb shell dumpsys activity activities | grep -qiE "Resumed.*(Chooser|Resolver)" || tapon "Share route"; shot 4-share 5; adb shell dumpsys activity activities | grep -m1 -i "ResumedActivity" >> $O/test.txt; adb shell input keyevent BACK; sleep 1
adb shell pm grant $P android.permission.ACCESS_FINE_LOCATION; adb shell pm grant $P android.permission.ACCESS_COARSE_LOCATION
adb shell settings put secure location_mode 3; adb emu geo fix 75.5871 28.3633
open "$L?to=bits-library"; sleep 20; tapon "Speak directions"; sleep 1; for i in 1 2 3 4; do adb emu geo fix 75.5871$i 28.3633; sleep 2; done; tapon "Start walking"; for i in 5 6 7 8; do adb emu geo fix 75.587$i 28.3633; sleep 2; done; shot 5-walking-offline 6
adb shell input keyevent BACK; shot 6-after-back 4
tapon "Street"; shot 7-street-offline 6
open "$L?campus=bits-goa&view=pixel"; shot 8-pixel-offline 40
tapon "Evening"; tapon "Day"; shot 9-pixel-other-light 10
# Leave the app, let the phone take its memory back, then return
open "$L?campus=bits-pilani"; sleep 25; adb shell input keyevent HOME; sleep 5; adb shell am send-trim-memory $P COMPLETE; adb shell am send-trim-memory $P RUNNING_CRITICAL 2>/dev/null; sleep 20
adb shell am start -n $P/.MainActivity >/dev/null; shot a-back-to-app 10
R=$(adb shell ps -A | grep "sandboxed.*webview\|webview.*sandboxed" | awk '{print $2}' | head -1); echo "map page process $R" >> $O/test.txt; adb root >/dev/null 2>&1; sleep 4; adb shell kill -9 $R; shot b-map-page-closed 30
adb logcat -d | grep -E "FATAL|campuscompass.*(Exception|crash)|CONSOLE.*(Uncaught|Error)|Connected successfully to TTS" | tail -30 >> $O/test.txt
