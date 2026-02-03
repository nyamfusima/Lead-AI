# Generate JWT token (dummy secret)
$Header = @{ alg = "HS256"; typ = "JWT" }
$Payload = @{
    sub = "demo_user"
    iat = [int][double]::Parse((Get-Date -UFormat %s))
    exp = [int][double]::Parse((Get-Date -UFormat %s)) + 3600  # expires in 1 hour
}

# Convert header and payload to Base64Url
function Base64UrlEncode($input) {
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($input)
    $base64 = [Convert]::ToBase64String($bytes)
    return $base64.TrimEnd('=') -replace '\+', '-' -replace '/', '_'
}

$headerEncoded = Base64UrlEncode ((ConvertTo-Json $Header -Compress))
$payloadEncoded = Base64UrlEncode ((ConvertTo-Json $Payload -Compress))

# Dummy secret
$Secret = "my_secret_key"
$SecretBytes = [System.Text.Encoding]::UTF8.GetBytes($Secret)

# Create HMAC SHA256 signature
$hmac = New-Object System.Security.Cryptography.HMACSHA256
$hmac.Key = $SecretBytes
$signatureBytes = $hmac.ComputeHash([System.Text.Encoding]::UTF8.GetBytes("$headerEncoded.$payloadEncoded"))
$signature = [Convert]::ToBase64String($signatureBytes).TrimEnd('=') -replace '\+', '-' -replace '/', '_'

# Full JWT token
$JWT = "$headerEncoded.$payloadEncoded.$signature"
Write-Host "Generated JWT: $JWT"

# Make the API request
$Industry = "plumber"
$Location = "Cape Town"
$Url = "http://127.0.0.1:8000/search?industry=$Industry&location=$Location"

$response = Invoke-RestMethod -Uri $Url -Method Get -Headers @{ Authorization = "Bearer $JWT" }

Write-Host "Search results:"
$response | ConvertTo-Json -Depth 5
