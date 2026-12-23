@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

rem 优先找真正装在磁盘上的 Python，避开微软商店占位和沙箱自带的解释器
set "PYEXE="
for %%P in (
  "%LOCALAPPDATA%\Programs\Python\Python313\python.exe"
  "%LOCALAPPDATA%\Programs\Python\Python312\python.exe"
  "C:\Program Files\Python313\python.exe"
  "C:\Program Files\Python312\python.exe"
  "C:\Python313\python.exe"
  "C:\Python312\python.exe"
) do (
  if not defined PYEXE if exist %%P set "PYEXE=%%P"
)
if not defined PYEXE (
  where python >nul 2>&1 && set "PYEXE=python"
)
if not defined PYEXE (
  py -3 -V >nul 2>&1 && set "PYEXE=py -3"
)
if not defined PYEXE (
  echo 没找到 Python。去 python.org 装一个 3.8 以上的，安装时勾选 "Add python.exe to PATH"。
  pause
  exit /b 1
)

%PYEXE% -c "import sys;sys.exit(0 if sys.version_info>=(3,8) else 1)" >nul 2>&1
if errorlevel 1 (
  echo Python 版本太老，需要 3.8 以上。当前用的是 %PYEXE% ：
  %PYEXE% -V
  pause
  exit /b 1
)

rem 配置就放在本目录（服务端第一个就找这里），改完存盘重开即可生效
set "CFG=%~dp0config.json"
if not exist "%CFG%" (
  copy /y "%~dp0config.example.json" "%CFG%" >nul
  echo.
  echo 已生成配置：%CFG%
  echo 把里面的 upstream_base 改成你要用的模型地址，存盘，再双击一次本文件。
  echo.
)

echo 解释器：%PYEXE%
echo 配置：  %CFG%
echo 启动dsh-xiaoyu-plugin（关掉这个黑框就停）...
echo.
%PYEXE% -m xiaoyu_dsh %*
pause