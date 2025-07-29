# How to Update Docker with Latest Changes

## The Issue
Your Docker containers are running an older version of CodeScrubber that doesn't include:
- ✗ New "CodeScrubber" branding and sparkle icon
- ✗ Syntax highlighting for sanitized output
- ✗ Latest bug fixes for username/server detection

## Solution: Rebuild Docker Images

### Step 1: Stop Current Containers
```bash
docker-compose down
```

### Step 2: Remove Old Images (Optional but Recommended)
```bash
# Remove the old app image to force complete rebuild
docker rmi $(docker images -q "*codescrubber*" "*sanitizer*" "*secure*" 2>/dev/null) 2>/dev/null || true
```

### Step 3: Rebuild with Latest Code
```bash
# Build from scratch with no cache
docker-compose build --no-cache

# Start the updated containers
docker-compose up -d
```

### Step 4: Verify the Update
1. Open: `http://localhost:8080`
2. Check for:
   - ✅ "CodeScrubber" title (not "SecureClean")
   - ✅ Sparkle icon (✨) in header
   - ✅ "Sanitized Output" section with syntax highlighting
   - ✅ Color-coded output for different data types

### Step 5: Test Latest Fixes
Paste this YAML to verify recent bug fixes work:
```yaml
apiVersion: v1
kind: Secret
metadata:
  name: db-secret
type: Opaque
data:
  username: amRibG9ja3VzZXI=
  password: watermelonpassword
server: chzug-blo-vp01
ip: 10.0.0.1
```

Expected output should show:
- `username:***REDACTED***` ✅
- `password:***REDACTED***` ✅
- `server:server1` ✅
- `ip: ip_1` ✅

## Troubleshooting

### If Build Fails
```bash
# Clean everything and start fresh
docker system prune -f
docker-compose build --no-cache --pull
docker-compose up -d
```

### If Port Issues Persist
```bash
# Check what's using port 8080
lsof -i :8080
# Or try a different port in docker-compose.yml:
# ports: - "3000:5000"
```

### Verify Latest Version
The updated version should have:
1. **Header**: "CodeScrubber" with sparkle icon
2. **UI**: Syntax-highlighted output section
3. **Functionality**: All recent bug fixes working
4. **Branding**: No references to "SecureClean"

## Why This Happened
Docker builds a snapshot of your code at build time. When you first built the image, it captured an older version. This rebuild ensures Docker has all the latest updates including:
- Recent UI improvements
- New branding (CodeScrubber)
- Bug fixes for username/server detection
- Syntax highlighting features