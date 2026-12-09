@echo off
chcp 65001 >nul
rem PAN: .blend 파일을 이 파일 위에 끌어다 놓으면 같은 폴더에 .glb가 만들어져요 (블렌더 설치 필요)
set "B=%ProgramFiles%\Blender Foundation\Blender 5.2\blender.exe"
if not exist "%B%" for /d %%D in ("%ProgramFiles%\Blender Foundation\Blender *") do set "B=%%D\blender.exe"
if "%~1"=="" (echo .blend 파일을 이 파일 위에 끌어다 놓으세요. & pause & exit /b)
"%B%" -b "%~1" --python-expr "import bpy,os;bpy.ops.export_scene.gltf(filepath=os.path.splitext(bpy.data.filepath)[0]+'.glb',export_format='GLB',export_apply=True)"
echo 완료: %~dpn1.glb
pause
