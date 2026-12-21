@echo off
REM अस्थायी उपाय: डबल-क्लिक करने पर सेफ़ लाइन लोकल सर्वर चालू होता है।
REM असली समाधान: ऐप को इंटरनेट पर होस्ट करना (DEPLOY.md देखें)।
cd /d "%~dp0"
if not exist node_modules call npm install
start "" http://localhost:3000
call npm run dev
pause
