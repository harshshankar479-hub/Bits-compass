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
open "$L?campus=bits-goa&view=pixel"; shot 1-px 70
adb logcat -d | grep DBG | sed 's/.*DBG/DBG/' >> $O/test.txt
