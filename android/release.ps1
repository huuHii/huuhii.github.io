$ErrorActionPreference = 'Stop'
Push-Location $PSScriptRoot
try {
    .\gradlew.bat :app:assembleRelease :app:testDebugUnitTest --console=plain
    if ($LASTEXITCODE) { throw 'Build or tests failed' }
    $dir = Join-Path $HOME '.android/nopeustesti-release'
    $tools = Join-Path $HOME 'AppData/Local/Android/Sdk/build-tools/36.0.0'
    $output = 'app/build/outputs/apk/release'
    $build = (Get-Content "$output/output-metadata.json" -Raw | ConvertFrom-Json).elements[0]
    $apk = "$output/Nopeustesti-$($build.versionCode).apk"
    $password = Get-Content "$dir/password.dpapi" | ConvertTo-SecureString
    $env:NOPEUSTESTI_PASSWORD = [System.Net.NetworkCredential]::new('', $password).Password
    & "$tools/apksigner.bat" sign --ks "$dir/release.p12" --ks-key-alias nopeustesti --ks-pass env:NOPEUSTESTI_PASSWORD --out $apk "$output/$($build.outputFile)"
    if ($LASTEXITCODE) { throw 'Signing failed' }
    & "$tools/apksigner.bat" verify --print-certs $apk
    if ($LASTEXITCODE) { throw 'Signature verification failed' }
    Get-FileHash $apk
} finally {
    $env:NOPEUSTESTI_PASSWORD = $null
    Pop-Location
}
