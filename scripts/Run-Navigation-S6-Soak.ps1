param([string]$Serial = 'emulator-5554', [switch]$SelfCheck)
$ErrorActionPreference = 'Stop'
function Test-S6Continuity([double]$Seconds) { return $Seconds -le 45 -and $Seconds -ge -1 }
if ($SelfCheck) {
    foreach ($sample in @(@(0, $true), @(2, $true), @(45, $true), @(46, $false), @(18000, $false), @(-2, $false))) {
        if ((Test-S6Continuity $sample[0]) -ne $sample[1]) { throw 'Continuity boundary self-check failed.' }
    }
    Write-Output 'S6 continuity self-check: 6 PASS'
    return
}
if ($Serial -notmatch '^emulator-\d+$') { throw 'This replay is restricted to an Android emulator.' }
$s6Root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$s6Adb = Join-Path $env:LOCALAPPDATA 'Android/Sdk/platform-tools/adb.exe'
$s6Analyzer = Join-Path $env:LOCALAPPDATA 'Android/Sdk/cmdline-tools/latest/bin/apkanalyzer.bat'
$s6Package = 'com.travel.mobile.s6qa'
$s6Apk = Join-Path $s6Root '.expo/navigation-s6/wego-s6-qa-release-x86_64.apk'
$s6Stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$s6Output = Join-Path $s6Root ".expo/navigation-s6/soak-$s6Stamp"
New-Item -ItemType Directory -Force -Path $s6Output | Out-Null
$s6Id = (& $s6Analyzer manifest application-id $s6Apk | Out-String).Trim()
if ($LASTEXITCODE -ne 0 -or $s6Id -ne $s6Package) { throw 'APK must be the isolated S6 QA application.' }
function Invoke-S6Adb {
    $s6Arguments = $args
    $value = & $s6Adb -s $Serial @s6Arguments 2>&1
    if ($LASTEXITCODE -ne 0) { throw "ADB operation failed: $($s6Arguments[0])" }
    return $value
}
$s6Airplane = (Invoke-S6Adb shell settings get global airplane_mode_on | Out-String).Trim()
$s6Font = (Invoke-S6Adb shell settings get system font_scale | Out-String).Trim()
$s6Size = Invoke-S6Adb shell wm size | Out-String
$s6Override = [regex]::Match($s6Size, 'Override size: (\d+x\d+)').Groups[1].Value
$s6Seen = [Collections.Generic.HashSet[string]]::new()
$s6Start = [DateTime]::UtcNow
$s6Original = @{ airplane = $s6Airplane; fontScale = $s6Font; displayOverride = $s6Override }
@{ serial = $Serial; package = $s6Package; apkSha256 = (Get-FileHash -LiteralPath $s6Apk -Algorithm SHA256).Hash;
   startedAt = $s6Start.ToString('o'); original = $s6Original; scope = 'Isolated release fixture, native GPS, no maps/provider calls';
   awakeMode = 'Temporary system-sleep prevention; screen lock/display policy unchanged'; maximumHostGapSeconds = 45 } |
    ConvertTo-Json -Depth 4 | Set-Content (Join-Path $s6Output 'run.json')
if (-not ('NavigationS6.PowerState' -as [type])) {
    Add-Type -TypeDefinition @'
using System.Runtime.InteropServices;
namespace NavigationS6 {
    public static class PowerState {
        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern uint SetThreadExecutionState(uint flags);
    }
}
'@
}
if ([NavigationS6.PowerState]::SetThreadExecutionState([uint32]2147483649) -eq 0) { throw 'Cannot hold system awake for the controlled soak.' }
try {
    Invoke-S6Adb install -r $s6Apk | Out-Null
    Invoke-S6Adb shell pm grant $s6Package android.permission.ACCESS_COARSE_LOCATION | Out-Null
    Invoke-S6Adb shell pm grant $s6Package android.permission.ACCESS_FINE_LOCATION | Out-Null
    Invoke-S6Adb shell settings put system font_scale 1.5 | Out-Null
    Invoke-S6Adb shell wm size 960x1700 | Out-Null
    Invoke-S6Adb shell cmd connectivity airplane-mode enable | Out-Null
    Invoke-S6Adb emu geo fix 108 16 | Out-Null
    Invoke-S6Adb shell am start -n "$s6Package/com.travel.mobile.MainActivity" | Out-Null
    $s6Start = [DateTime]::UtcNow
    $s6Deadline = $s6Start.AddMinutes(31)
    $s6NextSample = $s6Start.AddSeconds(10)
    $s6NextLifecycle = $s6Start.AddMinutes(5)
    $s6LastLoop = $s6Start
    $s6Iteration = 0
    Write-Output "S6 soak started; artifacts: $s6Output"
    while ($true) {
        $s6Now = [DateTime]::UtcNow
        $s6Gap = ($s6Now - $s6LastLoop).TotalSeconds
        if (-not (Test-S6Continuity $s6Gap)) { throw 'Host clock/suspend gap interrupted the controlled replay; do not count this run as passed.' }
        $s6LastLoop = $s6Now
        if ($s6Now -ge $s6Deadline) { break }
        $s6Latitude = (16.0001 + ($s6Iteration % 20) * .000005).ToString('F6', [Globalization.CultureInfo]::InvariantCulture)
        Invoke-S6Adb emu geo fix 108 $s6Latitude | Out-Null
        $s6Iteration++
        if ($s6Now -ge $s6NextLifecycle) {
            Invoke-S6Adb shell am start -a android.intent.action.MAIN -c android.intent.category.HOME | Out-Null
            Start-Sleep -Seconds 2
            Invoke-S6Adb shell am start -n "$s6Package/com.travel.mobile.MainActivity" | Out-Null
            $s6NextLifecycle = $s6Now.AddMinutes(5)
        }
        if ($s6Now -ge $s6NextSample) {
            $s6Pid = (Invoke-S6Adb shell pidof $s6Package | Out-String).Trim()
            if (-not $s6Pid) { throw 'QA process exited before completing the soak.' }
            $s6Lines = Invoke-S6Adb logcat -d "--pid=$s6Pid" -s ReactNativeJS
            foreach ($s6Line in $s6Lines) {
                if ($s6Line -notmatch 'S6_RELEASE') { continue }
                $s6First = $s6Line.IndexOf('{'); $s6Last = $s6Line.LastIndexOf('}')
                if ($s6First -lt 0 -or $s6Last -lt $s6First) { continue }
                $s6Json = $s6Line.Substring($s6First, $s6Last - $s6First + 1)
                if ($s6Seen.Add($s6Json)) { Add-Content -LiteralPath (Join-Path $s6Output 'telemetry.log') -Value "S6_RELEASE $s6Json" }
            }
            $s6Memory = Invoke-S6Adb shell dumpsys meminfo $s6Package | Out-String
            $s6Pss = [regex]::Match($s6Memory, 'TOTAL PSS:\s+(\d+)').Groups[1].Value
            $s6Rss = [regex]::Match($s6Memory, 'TOTAL RSS:\s+(\d+)').Groups[1].Value
            $s6CpuLine = Invoke-S6Adb shell dumpsys cpuinfo | Where-Object { $_ -match [regex]::Escape("/${s6Package}:") } | Select-Object -First 1
            [pscustomobject]@{ seconds = [Math]::Round(($s6Now - $s6Start).TotalSeconds); pssKiB = $s6Pss; rssKiB = $s6Rss; cpu = $s6CpuLine } |
                Export-Csv -LiteralPath (Join-Path $s6Output 'resources.csv') -Append -NoTypeInformation
            $s6NextSample = $s6Now.AddSeconds(30)
        }
        Start-Sleep -Seconds 2
    }
    Invoke-S6Adb shell dumpsys meminfo $s6Package | Set-Content (Join-Path $s6Output 'final-memory.txt')
    Invoke-S6Adb shell dumpsys battery | Set-Content (Join-Path $s6Output 'emulator-battery.txt')
    & node (Join-Path $s6Root 'scripts/verify-navigation-s6.mjs') (Join-Path $s6Output 'telemetry.log') (Join-Path $s6Output 'verification.json')
    if ($LASTEXITCODE -ne 0) { throw 'S6 telemetry verification failed; retained artifacts for review.' }
} finally {
    [NavigationS6.PowerState]::SetThreadExecutionState([uint32]2147483648) | Out-Null
    & $s6Adb -s $Serial shell am force-stop $s6Package | Out-Null
    & $s6Adb -s $Serial shell cmd connectivity airplane-mode $(if ($s6Airplane -eq '1') { 'enable' } else { 'disable' }) | Out-Null
    if ($s6Font -eq 'null') { & $s6Adb -s $Serial shell settings delete system font_scale | Out-Null }
    else { & $s6Adb -s $Serial shell settings put system font_scale $s6Font | Out-Null }
    & $s6Adb -s $Serial shell wm size $(if ($s6Override) { $s6Override } else { 'reset' }) | Out-Null
    $s6ActualSize = Invoke-S6Adb shell wm size | Out-String
    $s6Actual = @{ airplane = (Invoke-S6Adb shell settings get global airplane_mode_on | Out-String).Trim();
        fontScale = (Invoke-S6Adb shell settings get system font_scale | Out-String).Trim();
        displayOverride = [regex]::Match($s6ActualSize, 'Override size: (\d+x\d+)').Groups[1].Value }
    $s6Verified = $s6Actual.airplane -eq $s6Airplane -and $s6Actual.fontScale -eq $s6Font -and $s6Actual.displayOverride -eq $s6Override
    @{ endedAt = [DateTime]::UtcNow.ToString('o'); requested = $s6Original; actual = $s6Actual; verified = $s6Verified } |
        ConvertTo-Json -Depth 3 | Set-Content (Join-Path $s6Output 'restored.json')
    if (-not $s6Verified) { throw 'Original emulator settings were not restored; inspect run.json before further tests.' }
}
