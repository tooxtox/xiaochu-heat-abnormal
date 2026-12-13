$ErrorActionPreference = 'Stop'
$root = (Resolve-Path "$PSScriptRoot/../..").Path
Set-Location $root
Get-CimInstance Win32_OperatingSystem | Format-List Caption,Version,TotalVisibleMemorySize,FreePhysicalMemory
Get-CimInstance Win32_VideoController | Format-Table Name,DriverVersion
Get-PSDrive -PSProvider FileSystem
$dir = "$root/work/v45"
$release = 'blender-4.5.17-windows-x64'
$exe = "$dir/$release/blender.exe"
New-Item -Force -ItemType Directory $dir | Out-Null
if (!(Test-Path $exe)) {
  $url = "https://download.blender.org/release/Blender4.5/$release.zip"
  curl.exe -fSL --retry 4 -C - $url -o "$dir/portable.zip"
  if ((Get-FileHash "$dir/portable.zip").Hash -ne '282b9bfc14065d6341c0d70d83992f80bde09d99e0099bff260c94bbec93803d') { throw 'Unexpected Blender SHA256' }
  tar.exe -xf "$dir/portable.zip" -C $dir
  if ($LASTEXITCODE) { throw 'Extraction failed' }
}
$env:PATH = "$(Split-Path $exe);$env:PATH"
& $exe -b --factory-startup --python-exit-code 1 --python-expr 'import bpy,numpy,sys;assert bpy.app.background; print(sys.version,bpy.app.version_string,numpy.__version__,bpy.ops.export_scene.gltf.get_rna_type())'
if ($LASTEXITCODE) { throw 'bpy failed' }
python -m venv .venv
if ($LASTEXITCODE) { throw 'venv failed' }
& .\.venv\Scripts\python.exe -m pip install -r tools/modeling/requirements.txt
if ($LASTEXITCODE) { throw 'pip failed' }
npm install --include=dev --include=optional --no-audit --no-fund
if ($LASTEXITCODE) { throw 'npm failed' }
Push-Location $dir
try {
  npm pack basisu@1.16.3 --silent
  tar.exe -xf basisu-1.16.3.tgz package/bin/win/x64/basisu.exe
  if ((Get-FileHash package/bin/win/x64/basisu.exe).Hash -ne '24B02C886C401168684340E5954AEE2CF5ED7838B4BE5BDFA7C6301802265BCC') { throw 'BasisU SHA256' }
  & .\package\bin\win\x64\basisu.exe -version
} finally { Pop-Location }
