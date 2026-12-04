#Requires -Version 7.4

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true

$repo = (Resolve-Path (Join-Path $PSScriptRoot '../..')).Path
$local = Join-Path $repo 'infrastructure/.local'
$certificates = Join-Path $local 'certificates'
$site = Join-Path $local 'site'
$envFile = Join-Path $local 'compose.env'
$origin = 'https://localhost:8443'
$compose = @('compose', '--env-file', $envFile, '--file', 'infrastructure/docker-compose.local.yml')

function New-LocalKeyMaterial($name, [System.Security.Cryptography.X509Certificates.X509KeyUsageFlags] $usage, [switch] $Tls) {
    $rsa = [System.Security.Cryptography.RSA]::Create(2048)
    $certificate = $null
    try {
        $request = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new(
            "CN=$name", $rsa, [System.Security.Cryptography.HashAlgorithmName]::SHA256,
            [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
        $request.CertificateExtensions.Add([System.Security.Cryptography.X509Certificates.X509KeyUsageExtension]::new($usage, $true))
        if ($Tls) {
            $san = [System.Security.Cryptography.X509Certificates.SubjectAlternativeNameBuilder]::new()
            $san.AddDnsName('localhost')
            $san.AddDnsName('mailpit')
            $san.AddIpAddress([System.Net.IPAddress]::Loopback)
            $request.CertificateExtensions.Add($san.Build())
            $request.CertificateExtensions.Add([System.Security.Cryptography.X509Certificates.X509BasicConstraintsExtension]::new($true, $false, 0, $true))
        }

        $certificate = $request.CreateSelfSigned([DateTimeOffset]::UtcNow.AddMinutes(-5), [DateTimeOffset]::UtcNow.AddYears(1))
        if ($Tls) {
            Set-Content -LiteralPath (Join-Path $certificates 'localhost.crt') -Value $certificate.ExportCertificatePem() -Encoding ascii
            Set-Content -LiteralPath (Join-Path $certificates 'localhost.key') -Value $rsa.ExportPkcs8PrivateKeyPem() -Encoding ascii
        }
        else {
            [IO.File]::WriteAllBytes((Join-Path $certificates "$name.pfx"), $certificate.Export('Pfx', $certificatePassword))
        }
    }
    finally {
        if ($null -ne $certificate) { $certificate.Dispose() }
        $rsa.Dispose()
    }
}

New-Item -ItemType Directory -Path $certificates, $site -Force | Out-Null
if (-not (Test-Path -LiteralPath $envFile)) {
    $secretNames = 'LOCAL_DB_MIGRATOR_PASSWORD', 'LOCAL_DB_RUNTIME_PASSWORD', 'LOCAL_WEB_CLIENT_SECRET', 'LOCAL_IDENTITY_CERT_PASSWORD'
    $secretNames | ForEach-Object { "$_=$([Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32)))" } |
        Set-Content -LiteralPath $envFile -Encoding ascii
}

$passwordLine = Get-Content -LiteralPath $envFile | Where-Object { $_.StartsWith('LOCAL_IDENTITY_CERT_PASSWORD=') }
$certificatePassword = ($passwordLine -split '=', 2)[1]
if (-not $certificatePassword) { throw 'The local Compose configuration lacks the identity certificate password.' }
$caFile = Join-Path $certificates 'localhost.crt'
if (-not ((Test-Path -LiteralPath $caFile) -and (Test-Path -LiteralPath (Join-Path $certificates 'localhost.key')))) {
    New-LocalKeyMaterial 'localhost' 'DigitalSignature,KeyEncipherment,KeyCertSign' -Tls
}
if (-not (Test-Path -LiteralPath (Join-Path $certificates 'signing.pfx'))) {
    New-LocalKeyMaterial 'signing' 'DigitalSignature'
}
if (-not (Test-Path -LiteralPath (Join-Path $certificates 'encryption.pfx'))) {
    New-LocalKeyMaterial 'encryption' 'KeyEncipherment'
}

$variables = @{
    CATALOG_API_URL = $origin
    EXPO_PUBLIC_WEB_ORIGIN = $origin
    NODE_EXTRA_CA_CERTS = $caFile
    REQUIRE_CATALOG_API = '1'
}
$previous = @{}
Push-Location $repo
try {
    docker @compose config --quiet
    docker build --file infrastructure/docker/Dockerfile.api --tag dinaricchords-api:local .
    docker @compose up --detach --wait postgres nginx mailpit
    docker @compose run --rm migrate
    docker @compose run --rm db-roles
    docker @compose up --detach api
    docker @compose exec -T nginx nginx -t
    curl.exe --noproxy '*' --cacert $caFile --fail --silent --show-error --retry 20 --retry-connrefused --retry-delay 1 "$origin/health/ready"
    foreach ($name in $variables.Keys) {
        $previous[$name] = [Environment]::GetEnvironmentVariable($name, 'Process')
        [Environment]::SetEnvironmentVariable($name, $variables[$name], 'Process')
    }
    pnpm build:web --output-dir ($site.Replace('\', '/'))

    Write-Output "Web and REST API  $origin"
    Write-Output 'Local mailbox    http://localhost:8025'
}
finally {
    foreach ($name in $previous.Keys) {
        [Environment]::SetEnvironmentVariable($name, $previous[$name], 'Process')
    }
    Pop-Location
}
