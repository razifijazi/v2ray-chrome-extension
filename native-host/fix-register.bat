@echo off
setlocal enabledelayedexpansion

echo.
echo ========================================
echo   Fix Native Host Registration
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

echo [ERROR] Python not found!
pause
exit /b 1

:python_found
echo [OK] Python: !PYTHON_CMD!
echo.

:: ── Get Extension ID ──
echo ----------------------------------------
echo   Open Chrome: chrome://extensions/
echo   Find "V2Ray Proxy Manager"
echo   Copy the Extension ID (32 chars)
echo ----------------------------------------
echo.
set /p "EXT_ID=Paste Extension ID here: "
if "!EXT_ID!"=="" (
    echo [ERROR] No ID entered!
    pause
    exit /b 1
)

echo.
echo [OK] Extension ID: %EXT_ID%
echo.

:: ── Setup ──
set "HOST_DIR=%~dp0"
set "NATIVE_HOST=%HOST_DIR%v2ray_host.py"
set "INSTALL_DIR=%LOCALAPPDATA%\V2RayProxy"

if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"

:: ── Create wrapper bat ──
set "HOST_BAT=%HOST_DIR%v2ray_host.bat"
(
echo @echo off
echo "!PYTHON_CMD!" "%NATIVE_HOST%"
) > "%HOST_BAT%"
echo [OK] Created v2ray_host.bat

:: ── Create manifest JSON ──
set "HOST_MANIFEST=%INSTALL_DIR%\com.v2ray.proxy_manager.json"
set "BAT_PATH_ESC=!HOST_BAT:\=\\!"

(
echo {
echo   "name": "com.v2ray.proxy_manager",
echo   "description": "V2Ray Proxy Manager Native Host",
echo   "path": "!BAT_PATH_ESC!",
echo   "type": "stdio",
echo   "allowed_origins": [
echo     "chrome-extension://%EXT_ID%/"
echo   ]
echo }
) > "%HOST_MANIFEST%"
echo [OK] Created manifest: %HOST_MANIFEST%

:: ── Register in registry ──
reg add "HKCU\Software\Google\Chrome\NativeMessagingHosts\com.v2ray.proxy_manager" /ve /t REG_SZ /d "%HOST_MANIFEST%" /f >nul 2>&1
echo [OK] Registry updated
echo.

echo ========================================
echo   Done! Restart Chrome, try extension.
echo ========================================
echo.
pause
