@echo off
setlocal enabledelayedexpansion

echo.
echo ========================================
echo   V2Ray Proxy Manager - Setup v2.4
echo ========================================
echo.

:: ── Find Python ──
set "PYTHON_CMD="

python --version >nul 2>&1
if not errorlevel 1 (
    set "PYTHON_CMD=python"
    goto :python_found
)
python3 --version >nul 2>&1
if not errorlevel 1 (
    set "PYTHON_CMD=python3"
    goto :python_found
)
py --version >nul 2>&1
if not errorlevel 1 (
    set "PYTHON_CMD=py"
    goto :python_found
)

for %%P in (
    "%LOCALAPPDATA%\Programs\Python\Python313\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python311\python.exe"
    "%LOCALAPPDATA%\Programs\Python\Python310\python.exe"
    "%PROGRAMFILES%\Python313\python.exe"
    "%PROGRAMFILES%\Python312\python.exe"
    "%PROGRAMFILES%\Python311\python.exe"
    "%PROGRAMFILES%\Python310\python.exe"
) do (
    if exist %%P (
        set "PYTHON_CMD=%%P"
        goto :python_found
    )
)

for /f "delims=" %%i in ('dir /s /b "%LOCALAPPDATA%\Programs\Python\python*.exe" 2^>nul') do (
    set "PYTHON_CMD=%%i"
    goto :python_found
)

echo [ERROR] Python not found!
echo Download: https://www.python.org/downloads/
echo Check "Add Python to PATH" during install.
start https://www.python.org/downloads/
pause
exit /b 1

:python_found
echo [OK] Python: !PYTHON_CMD!
!PYTHON_CMD! --version
echo.

:: ── Setup directories ──
set "INSTALL_DIR=%LOCALAPPDATA%\V2RayProxy"
set "HOST_DIR=%~dp0"
set "NATIVE_HOST=%HOST_DIR%v2ray_host.py"

if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"
echo [OK] Install dir: %INSTALL_DIR%

:: ── Check for xray.exe ──
set "XRAY_EXE="

if exist "%INSTALL_DIR%\xray.exe" (
    set "XRAY_EXE=%INSTALL_DIR%\xray.exe"
    goto :found_xray
)

for /d %%d in ("%USERPROFILE%\Downloads\v2rayN*" "%PROGRAMFILES%\v2rayN*" "%LOCALAPPDATA%\v2rayN*") do (
    if exist "%%d\xray.exe" (
        set "XRAY_EXE=%%d\xray.exe"
        goto :found_xray
    )
    if exist "%%d\bin\xray.exe" (
        set "XRAY_EXE=%%d\bin\xray.exe"
        goto :found_xray
    )
)

for /f "delims=" %%i in ('where xray.exe 2^>nul') do set "XRAY_EXE=%%i"
if defined XRAY_EXE goto :found_xray

:: ── Auto-download xray.exe ──
echo.
echo [..] xray.exe not found. Downloading...
echo.

set "ARCH=64"
if "%PROCESSOR_ARCHITECTURE%"=="ARM64" set "ARCH=arm64"
if "%PROCESSOR_ARCHITECTURE%"=="x86" set "ARCH=32"

set "XRAY_VER=25.12.8"
set "XRAY_URL=https://github.com/XTLS/Xray-core/releases/download/v%XRAY_VER%/Xray-windows-%ARCH%.zip"
set "XRAY_ZIP=%INSTALL_DIR%\xray.zip"

echo [..] Downloading Xray v%XRAY_VER% for windows-%ARCH%...

:: Try PowerShell with redirect follow
powershell -Command "& {$ProgressPreference='SilentlyContinue'; [Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri '%XRAY_URL%' -OutFile '%XRAY_ZIP%' -UseBasicParsing -MaximumRedirection 5}" 2>nul
if not exist "%XRAY_ZIP%" (
    echo [..] Trying bitsadmin...
    bitsadmin /transfer xraydownload /download /priority normal "%XRAY_URL%" "%XRAY_ZIP%" >nul 2>&1
)
if not exist "%XRAY_ZIP%" (
    echo [..] Trying certutil...
    certutil -urlcache -split -f "%XRAY_URL%" "%XRAY_ZIP%" >nul 2>&1
)

if not exist "%XRAY_ZIP%" (
    echo [ERROR] Download failed!
    echo         Download manually: %XRAY_URL%
    echo         Extract xray.exe to: %INSTALL_DIR%\
    pause
    exit /b 1
)

:: Check file size (should be > 1MB)
for %%A in ("%XRAY_ZIP%") do set "FILESIZE=%%~zA"
if %FILESIZE% LSS 100000 (
    echo [ERROR] Downloaded file too small (%FILESIZE% bytes^). Download may have failed.
    del "%XRAY_ZIP%" >nul 2>&1
    echo         Download manually: %XRAY_URL%
    pause
    exit /b 1
)

echo [OK] Downloaded (%FILESIZE% bytes^). Extracting...

:: Extract method 1: PowerShell
powershell -Command "& {$ProgressPreference='SilentlyContinue'; Expand-Archive -Path '%XRAY_ZIP%' -DestinationPath '%INSTALL_DIR%' -Force}" 2>nul

if exist "%INSTALL_DIR%\xray.exe" (
    del "%XRAY_ZIP%" >nul 2>&1
    set "XRAY_EXE=%INSTALL_DIR%\xray.exe"
    echo [OK] Xray v%XRAY_VER% installed!
    goto :found_xray
)

:: Extract method 2: tar (built into Windows 10+)
echo [..] PowerShell extract failed, trying tar...
tar -xf "%XRAY_ZIP%" -C "%INSTALL_DIR%" 2>nul

if exist "%INSTALL_DIR%\xray.exe" (
    del "%XRAY_ZIP%" >nul 2>&1
    set "XRAY_EXE=%INSTALL_DIR%\xray.exe"
    echo [OK] Xray v%XRAY_VER% installed via tar!
    goto :found_xray
)

:: Extract method 3: manual with certutil + move
echo [..] tar failed, trying manual extract...
cd /d "%INSTALL_DIR%"
powershell -Command "& {Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory('%XRAY_ZIP%', '%INSTALL_DIR%')}" 2>nul

if exist "%INSTALL_DIR%\xray.exe" (
    del "%XRAY_ZIP%" >nul 2>&1
    set "XRAY_EXE=%INSTALL_DIR%\xray.exe"
    echo [OK] Xray v%XRAY_VER% installed!
    goto :found_xray
)

echo [ERROR] All extraction methods failed.
echo         Please download manually:
echo         %XRAY_URL%
echo         Extract xray.exe to: %INSTALL_DIR%\
pause
exit /b 1

:found_xray
echo [OK] Xray: !XRAY_EXE!
echo.

:: ── Register Native Messaging Host ──
echo [..] Registering Chrome Native Messaging Host...
echo.

:: Create wrapper bat
set "HOST_BAT=%HOST_DIR%v2ray_host.bat"
(
echo @echo off
echo "!PYTHON_CMD!" "%NATIVE_HOST%"
) > "%HOST_BAT%"

set "BAT_PATH_ESC=!HOST_BAT:\=\\!"
set "HOST_MANIFEST=%INSTALL_DIR%\com.v2ray.proxy_manager.json"

echo.
echo ----------------------------------------
echo   Open Chrome: chrome://extensions/
echo   Find "V2Ray Proxy Manager"
echo   Copy the Extension ID
echo ----------------------------------------
echo.
set /p "EXT_ID=Paste Extension ID here: "
if "!EXT_ID!"=="" set "EXT_ID=YOUR_EXTENSION_ID_HERE"

(
echo {
echo   "name": "com.v2ray.proxy_manager",
echo   "description": "V2Ray Proxy Manager Native Host",
echo   "path": "!BAT_PATH_ESC!",
echo   "type": "stdio",
echo   "allowed_origins": [
echo     "chrome-extension://!EXT_ID!/"
echo   ]
echo }
) > "%HOST_MANIFEST%"

reg add "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.v2ray.proxy_manager" /ve /t REG_SZ /d "%HOST_MANIFEST%" /f >nul 2>&1

echo.
echo ========================================
echo   Setup Complete!
echo ========================================
echo.
echo   Xray:        !XRAY_EXE!
echo   Native host: %HOST_MANIFEST%
echo   Extension:   !EXT_ID!
echo.
echo   Cara pakai:
echo   1. Klik icon extension di Chrome toolbar
echo   2. Paste link vmess:// atau vless://
echo   3. Set port (default 10801)
echo   4. Click Connect
echo.
pause
