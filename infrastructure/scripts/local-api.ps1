#Requires -Version 7.4

param(
    [uri] $WebOrigin = 'http://localhost:8081',
    [uri] $ApiOrigin = ($env:DINARICCHORDS_DEV_API_ORIGIN ?? 'http://127.0.0.1:61709')
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

foreach ($origin in $WebOrigin, $ApiOrigin) {
    if (!$origin.IsAbsoluteUri -or !$origin.IsLoopback -or $origin.Scheme -ne 'http' -or
        $origin.PathAndQuery -ne '/' -or $origin.Fragment -or $origin.UserInfo) {
        throw 'WebOrigin and ApiOrigin must be loopback HTTP origins.'
    }
}

$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$project = Join-Path $repo 'backend/src/DinaricChords.Api'
$mailbox = Join-Path $repo 'infrastructure/.local/account-mail'
$web = $WebOrigin.GetLeftPart([UriPartial]::Authority)
$api = $ApiOrigin.GetLeftPart([UriPartial]::Authority)
Write-Output "Expo web origin: $web"
Write-Output "Account email directory: $mailbox"
dotnet run --project $project --no-launch-profile -- --environment Development --urls $api `
    --Identity:LocalExpo=true --Identity:Issuer=$web --Identity:WebOrigin=$web --Catalog:WebOrigin=$web
