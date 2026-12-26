#!/bin/bash
# Opens the app on an older simulated phone. Runs after try.sh, which made the signed copy.
P=io.github.harshshankar479hub.campuscompass; O=out; V=$1
adb install -r /tmp/try.apk || exit 1
echo "Android $V: $(adb shell dumpsys webviewupdate | grep -m1 'Current WebView')" >> $O/test.txt
adb shell settings put global hide_error_dialogs 1; sleep 15; adb logcat -c
adb shell am start -n $P/.MainActivity >/dev/null; sleep 40; adb exec-out screencap -p > $O/old-$V-1.png
adb shell "am start -n $P/.MainActivity -a android.intent.action.VIEW -d 'https://bits-compass.vercel.app/?campus=bits-pilani'" >/dev/null; sleep 45; adb exec-out screencap -p > $O/old-$V-2.png
adb logcat -d | grep -E "FATAL|CONSOLE.*(Uncaught|Error)" | tail -8 >> $O/test.txt
