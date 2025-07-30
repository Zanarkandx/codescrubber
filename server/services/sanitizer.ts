import { SanitizeRequest, SanitizeResponse } from "@shared/schema";

interface DetectedItem {
  value: string;
  type: 'credential' | 'server' | 'ip' | 'high_entropy' | 'name';
  startIndex: number;
  endIndex: number;
  context?: string; // For JSON keys like "password", "username", etc.
}

interface ReplacementMapping {
  original: string;
  replacement: string;
  type: 'credential' | 'server' | 'ip' | 'high_entropy' | 'name';
}

export class TextSanitizer {
  private credentialPatterns = [
    // Environment variables with equals (no quotes)
    /^([A-Z_]*(?:PASSWORD|KEY|TOKEN|SECRET|USER|PASS)[A-Z_]*)\s*=\s*([^'"\s][^\s]*)/gm,
    // Environment variables with double quotes
    /^([A-Z_]*(?:PASSWORD|KEY|TOKEN|SECRET|USER|PASS)[A-Z_]*)\s*=\s*"([^"]+)"/gm,
    // Environment variables with single quotes
    /^([A-Z_]*(?:PASSWORD|KEY|TOKEN|SECRET|USER|PASS)[A-Z_]*)\s*=\s*'([^']+)'/gm,
    // Export statements with single quotes
    /export\s+([A-Za-z_]*(?:password|key|token|secret|user|pass)[A-Za-z_]*)\s*=\s*'([^']+)'/gmi,
    // Export statements with double quotes
    /export\s+([A-Za-z_]*(?:password|key|token|secret|user|pass)[A-Za-z_]*)\s*=\s*"([^"]+)"/gmi,
    // Export statements without quotes
    /export\s+([A-Za-z_]*(?:password|key|token|secret|user|pass)[A-Za-z_]*)\s*=\s*([^'"\s][^\s]*)/gmi,
    // Python variable assignments for credentials
    /^(\w*(?:password|key|token|secret|username|pass)\w*)\s*=\s*"([^"]+)"/gm,
    // Multi-line private keys
    /PRIVATE_KEY\s*=\s*'''[\s\S]*?'''/g,
    // JWT tokens and other long tokens (but exclude JSON context)
    /(?<!")(?:\b)(ey[A-Za-z0-9_-]+\.{1,2}[A-Za-z0-9_-]*\.?[A-Za-z0-9_-]*)(?!")(?:\b)/g,
    // Common password patterns in text (non-JSON)
    /(?<!["':]\s*)password[:\s=]+([A-Za-z0-9!@#$%^&*()_+-=]+)(?!["\s]*[,}])/gi,
    // Common username patterns in text (non-JSON)
    /(?<!["':]\s*)username[:\s]+([A-Za-z0-9+/=_-]+)(?!["\s]*[,}])/gi,
    // Shell variable assignments for credentials
    /^([A-Z_]*(?:PASSWORD|KEY|TOKEN|SECRET|USER|PASS)[A-Z_]*)\s*=\s*"([^"]+)"/gm,
  ];

  // Special JSON patterns that preserve keys and only replace values
  private jsonCredentialPatterns = [
    // Standard credential fields (excluding Authorization to avoid conflicts)
    /"(username|password|user|session_token|token|api_key|auth_token|access_token|pass|pwd|secret)"\s*:\s*"([^"]+)"/g,
    // HTTP Authorization headers - Bearer tokens (only capture the token part after "Bearer ")
    /"(Authorization)"\s*:\s*"Bearer\s+([A-Za-z0-9_-]+)"/g,
    // HTTP Authorization headers - Basic auth (only capture the token part after "Basic ")
    /"(Authorization)"\s*:\s*"Basic\s+([A-Za-z0-9+/=]+)"/g,
    // Other auth-related headers (excluding Authorization)
    /"(X-Auth-Token|X-API-Key|X-Access-Token|Authentication)"\s*:\s*"([^"]+)"/g,
  ];

  // YAML patterns - removed as they cause conflicts with basic patterns

  private jsonServerPatterns = [
    /"(server|backup_server|hostname|host|server_name)"\s*:\s*"([^"]+)"/g,
    // HTTP Server-related headers
    /"(X-Server-Name|X-Hostname|X-Host|Host|Server|X-Forwarded-Host)"\s*:\s*"([^"]+)"/g,
    // Handle multiline JSON/object formats with flexible whitespace
    /"(X-Server-Name|X-Hostname|X-Host|Host|Server|X-Forwarded-Host)"\s*:\s*"([^"]+)"/gm,
  ];

  private serverPatterns = [
    // YAML/Key-value server patterns (check these first)
    /(?:server|hostname|host|server_name)\s*:\s*[A-Za-z0-9\-_.]+/gi,
    // Environment variables for server names with quotes
    /^([A-Z_]*(?:SERVER|HOST)[A-Z_]*)\s*=\s*"([^"]+)"/gm,
    // Environment variables for server names without quotes
    /^([A-Z_]*(?:SERVER|HOST)[A-Z_]*)\s*=\s*([^'"\s][^\s]*)/gm,
    // Production/staging servers (specific server values, not in quotes)
    /\b((?:prod|staging|dev|test)-(?:db|app|web|api)-[A-Za-z0-9\-]+)\b/g,
    // Backup servers (specific server values, not in quotes)
    /\b(backup-[A-Za-z0-9\-]+)\b/g,
    // Server names with ser pattern
    /\b([A-Za-z0-9\-]+-ser-[A-Za-z0-9]+)\b/g,
    // General hostname patterns
    /\b([A-Za-z0-9\-]+\.(?:internal|local|corp|company)(?:\.[A-Za-z0-9\-_.]+)?)\b/g,
  ];

  private ipPatterns = [
    // IPv4 addresses - more comprehensive
    /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/g,
    // IPv6 addresses (simplified)
    /\b(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}\b/g,
  ];

  private namePatterns = [
    // Simple key:value pairs (like "name:john")
    /^(name|author|created_by|contact|username|owner|admin|first_name|last_name|full_name|display_name)\s*:\s*([A-Za-z0-9\s\-_.]+)$/gmi,
    // Environment variables for names
    /^([A-Z_]*(?:NAME|AUTHOR|CREATED_BY|CONTACT|OWNER|ADMIN|USER)[A-Z_]*)\s*=\s*"([^"]+)"/gmi,
    /^([A-Z_]*(?:NAME|AUTHOR|CREATED_BY|CONTACT|OWNER|ADMIN|USER)[A-Z_]*)\s*=\s*'([^']+)'/gmi,
    /^([A-Z_]*(?:NAME|AUTHOR|CREATED_BY|CONTACT|OWNER|ADMIN|USER)[A-Z_]*)\s*=\s*([^'"\s][^\s]*)/gmi,
    // JSON key-value pairs for names
    /"(name|author|created_by|contact|username|owner|admin|first_name|last_name|full_name|display_name)"\s*:\s*"([^"]+)"/gi,
    // Python variable assignments for names
    /^(\w*(?:name|author|created_by|contact|username|owner|admin|user)\w*)\s*=\s*"([^"]+)"/gmi,
    // Export statements for names
    /export\s+([A-Za-z_]*(?:name|author|created_by|contact|username|owner|admin|user)[A-Za-z_]*)\s*=\s*'([^']+)'/gmi,
    /export\s+([A-Za-z_]*(?:name|author|created_by|contact|username|owner|admin|user)[A-Za-z_]*)\s*=\s*"([^"]+)"/gmi,
    /export\s+([A-Za-z_]*(?:name|author|created_by|contact|username|owner|admin|user)[A-Za-z_]*)\s*=\s*([^'"\s][^\s]*)/gmi,
    // Email addresses that might contain names
    /\b[A-Za-z]+\.[A-Za-z]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
    // Names in email contexts
    /(?:User|From:|To:)\s+([A-Za-z]+\.[A-Za-z]+)(?:\s|@)/gi,
    // Names in log contexts
    /User\s+([A-Za-z]+\.[A-Za-z]+)\s+logged/gi,
    // Legacy patterns for backwards compatibility
    /(?:first[_-]?name|firstname)['":\s=]*['"]*([A-Za-z]{2,20})['"]*(?:\s|$|,|})/gi,
    /(?:last[_-]?name|lastname|surname)['":\s=]*['"]*([A-Za-z]{2,30})['"]*(?:\s|$|,|})/gi,
    /(?:full[_-]?name|fullname|name)['":\s=]*['"]*([A-Za-z\s]{3,50})['"]*(?:\s|$|,|})/gi,
    /(?:user[_-]?name|username)['":\s=]*['"]*([A-Za-z0-9\-_.]{3,30})['"]*(?:\s|$|,|})/gi,
    /(?:display[_-]?name|displayname)['":\s=]*['"]*([A-Za-z0-9\s\-_.]{3,50})['"]*(?:\s|$|,|})/gi,
  ];

  private replacementCounters: Map<string, number> = new Map();

  sanitize(request: SanitizeRequest): SanitizeResponse {
    const startTime = Date.now();
    this.replacementCounters.clear();
    
    const detectedItems: DetectedItem[] = [];
    let text = request.text;

    // Detect credentials
    if (request.options.detectCredentials) {
      detectedItems.push(...this.detectCredentials(text));
    }

    // Detect servers
    if (request.options.detectServers) {
      detectedItems.push(...this.detectServers(text));
    }

    // Detect IPs
    if (request.options.detectIPs) {
      detectedItems.push(...this.detectIPs(text));
    }

    // Detect high entropy strings
    if (request.options.detectHighEntropy) {
      detectedItems.push(...this.detectHighEntropy(text, request.options.sensitivityLevel));
    }

    // Detect names
    if (request.options.detectNames) {
      detectedItems.push(...this.detectNames(text));
      
      // Future: Add NLP-based name detection when enableAdvancedNameDetection is true
      if (request.options.enableAdvancedNameDetection) {
        // TODO: Implement spaCy-based name detection in future release
        // This would use natural language processing to identify personal names
        // beyond simple pattern matching (e.g., "John Smith worked on this project")
      }
    }

    // Remove duplicates first
    const uniqueItems = this.removeDuplicates(detectedItems);
    
    // Sort by position (reverse order to maintain indices during replacement)
    uniqueItems.sort((a, b) => b.startIndex - a.startIndex);

    // Generate replacements and apply them
    const mappings: ReplacementMapping[] = [];
    let sanitizedText = text;

    for (const item of uniqueItems) {
      const replacement = this.generateReplacement(item, request.options.replacementStyle);
      mappings.push({
        original: item.value,
        replacement,
        type: item.type
      });

      sanitizedText = sanitizedText.substring(0, item.startIndex) + 
                     replacement + 
                     sanitizedText.substring(item.endIndex);
    }

    // Calculate statistics
    const stats = this.calculateStats(mappings);
    const processingTimeMs = Date.now() - startTime;

    return {
      sanitizedText,
      stats,
      mappings: mappings.reverse(), // Reverse to show in original order
      processingTimeMs
    };
  }

  private detectCredentials(text: string): DetectedItem[] {
    const items: DetectedItem[] = [];
    
    // FIRST: Handle JSON credential patterns - preserve keys, replace only values
    for (const pattern of this.jsonCredentialPatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const key = match[1];
        const value = match[2];
        const fullMatchStart = match.index;
        const fullMatchEnd = match.index + match[0].length;
        
        // For JSON credential patterns, replace only the value part while preserving the key
        let valueStartIndex, valueEndIndex;
        
        if (key === 'Authorization') {
          // For Authorization headers, find the token after "Bearer " or "Basic " within the match
          const fullMatchText = match[0]; 
          const bearerStart = fullMatchText.indexOf('Bearer ');
          const basicStart = fullMatchText.indexOf('Basic ');
          
          if (bearerStart !== -1) {
            const tokenStart = bearerStart + 7; // After "Bearer "
            valueStartIndex = match.index + tokenStart;
            valueEndIndex = valueStartIndex + value.length;
          } else if (basicStart !== -1) {
            const tokenStart = basicStart + 6; // After "Basic "
            valueStartIndex = match.index + tokenStart;
            valueEndIndex = valueStartIndex + value.length;
          } else {
            // Fallback to finding the value directly
            const valuePos = fullMatchText.lastIndexOf(value);
            valueStartIndex = match.index + valuePos;
            valueEndIndex = valueStartIndex + value.length;
          }
        } else {
          // For regular JSON values, find the quoted value position
          const valueIndex = match[0].indexOf('"' + value + '"') + 1; // +1 to skip opening quote
          valueStartIndex = match.index + valueIndex;
          valueEndIndex = valueStartIndex + value.length;
        }
        
        items.push({
          value: value, // Only replace the value content (without quotes)
          type: 'credential',
          startIndex: valueStartIndex,
          endIndex: valueEndIndex,
          context: key === 'Authorization' ? 'auth_token' : key
        });
      }
    }
    
    // SECOND: Handle YAML username fields with special processing to ensure redaction
    const yamlUsernamePattern = /^(\s*)(username):\s*([A-Za-z0-9+/=!@#$%^&*()_+-]+)$/gm;
    let yamlUsernameMatch;
    while ((yamlUsernameMatch = yamlUsernamePattern.exec(text)) !== null) {
      const startIdx = yamlUsernameMatch.index;
      const endIdx = yamlUsernameMatch.index + yamlUsernameMatch[0].length;
      
      // Check if this overlaps with existing JSON detections
      const overlaps = items.some(item => 
        (startIdx >= item.startIndex && startIdx < item.endIndex) ||
        (endIdx > item.startIndex && endIdx <= item.endIndex) ||
        (startIdx <= item.startIndex && endIdx >= item.endIndex)
      );
      
      if (!overlaps) {
        items.push({
          value: yamlUsernameMatch[0], // Full match for replacement
          type: 'credential',
          startIndex: startIdx,
          endIndex: endIdx,
          context: 'force_redact_username' // Special context to force redaction
        });
      }
    }
    
    // THIRD: Handle regular credential patterns (excluding overlapping matches)
    for (const pattern of this.credentialPatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const startIdx = match.index;
        const endIdx = match.index + match[0].length;
        
        // Check if this overlaps with existing detections (JSON or YAML patterns)
        const overlaps = items.some(item => 
          (startIdx >= item.startIndex && startIdx < item.endIndex) ||
          (endIdx > item.startIndex && endIdx <= item.endIndex) ||
          (startIdx <= item.startIndex && endIdx >= item.endIndex)
        );
        
        // Skip if overlaps with existing detections
        if (!overlaps) {
          items.push({
            value: match[0], // Always use full match for replacement
            type: 'credential',
            startIndex: startIdx,
            endIndex: endIdx
          });
        }
      }
    }
    
    return items;
  }

  private detectServers(text: string): DetectedItem[] {
    const items: DetectedItem[] = [];
    
    // First, handle JSON server patterns - preserve keys, replace only values
    for (const pattern of this.jsonServerPatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        // For JSON patterns, we want to replace only the value part while preserving the key
        const key = match[1];
        const value = match[2];
        const valueStartIndex = match.index + match[0].indexOf('"' + value + '"') + 1; // +1 to skip opening quote
        
        items.push({
          value: value, // Only replace the value content (without quotes)
          type: 'server',
          startIndex: valueStartIndex,
          endIndex: valueStartIndex + value.length,
          context: key // Store the JSON key for context
        });
      }
    }
    
    // Create a modified text with JSON values masked to prevent false matches
    let maskedText = text;
    const jsonMatches: Array<{ original: string, masked: string, startIndex: number }> = [];
    
    // Mask JSON key-value pairs to prevent false positives
    const jsonPattern = /"([^"]+)"\s*:\s*"([^"]+)"/g;
    let jsonMatch;
    while ((jsonMatch = jsonPattern.exec(text)) !== null) {
      const original = jsonMatch[0];
      const key = jsonMatch[1];
      const value = jsonMatch[2];
      // Replace with a safe placeholder that won't match server patterns
      const masked = `"${key}": "PLACEHOLDER_${jsonMatches.length}"`;
      jsonMatches.push({ original, masked, startIndex: jsonMatch.index });
      
      maskedText = maskedText.substring(0, jsonMatch.index) + 
                   masked + 
                   maskedText.substring(jsonMatch.index + original.length);
    }
    
    // Now apply regular server patterns to the masked text
    for (const pattern of this.serverPatterns) {
      let match;
      while ((match = pattern.exec(maskedText)) !== null) {
        // Map back to original text position
        let actualIndex = match.index;
        let lengthAdjustment = 0;
        
        // Adjust for any JSON masking that occurred before this match
        for (const jsonMatch of jsonMatches) {
          if (jsonMatch.startIndex < actualIndex) {
            lengthAdjustment += jsonMatch.original.length - jsonMatch.masked.length;
          }
        }
        
        const realStartIndex = actualIndex + lengthAdjustment;
        const realValue = text.substring(realStartIndex, realStartIndex + match[0].length);
        
        items.push({
          value: realValue,
          type: 'server',
          startIndex: realStartIndex,
          endIndex: realStartIndex + realValue.length
        });
      }
    }
    
    return items;
  }

  private detectIPs(text: string): DetectedItem[] {
    const items: DetectedItem[] = [];
    
    for (const pattern of this.ipPatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        items.push({
          value: match[0],
          type: 'ip',
          startIndex: match.index,
          endIndex: match.index + match[0].length
        });
      }
    }
    
    return items;
  }

  private detectHighEntropy(text: string, sensitivityLevel: string): DetectedItem[] {
    const items: DetectedItem[] = [];
    const minLength = sensitivityLevel === 'aggressive' ? 16 : sensitivityLevel === 'balanced' ? 20 : 24;
    const minEntropy = sensitivityLevel === 'aggressive' ? 3.5 : sensitivityLevel === 'balanced' ? 4.0 : 4.5;

    // Look for high-entropy strings that might be secrets
    const words = text.match(/\b[A-Za-z0-9+/=]{16,}\b/g) || [];
    
    for (const word of words) {
      if (word.length >= minLength && this.calculateEntropy(word) >= minEntropy) {
        const index = text.indexOf(word);
        if (index !== -1) {
          items.push({
            value: word,
            type: 'high_entropy',
            startIndex: index,
            endIndex: index + word.length
          });
        }
      }
    }
    
    return items;
  }

  private detectNames(text: string): DetectedItem[] {
    const items: DetectedItem[] = [];
    
    for (const pattern of this.namePatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        items.push({
          value: match[0], // Always use full match for replacement like credentials
          type: 'name',
          startIndex: match.index,
          endIndex: match.index + match[0].length
        });
      }
    }
    
    return items;
  }

  private calculateEntropy(str: string): number {
    const freqMap: Map<string, number> = new Map();
    
    for (const char of str) {
      freqMap.set(char, (freqMap.get(char) || 0) + 1);
    }
    
    let entropy = 0;
    for (const freq of Array.from(freqMap.values())) {
      const probability = freq / str.length;
      entropy -= probability * Math.log2(probability);
    }
    
    return entropy;
  }

  private removeDuplicates(items: DetectedItem[]): DetectedItem[] {
    const unique: DetectedItem[] = [];
    
    for (const item of items) {
      // Check if this item overlaps with any existing item
      const overlaps = unique.some(existing => 
        (item.startIndex >= existing.startIndex && item.startIndex < existing.endIndex) ||
        (item.endIndex > existing.startIndex && item.endIndex <= existing.endIndex) ||
        (item.startIndex <= existing.startIndex && item.endIndex >= existing.endIndex)
      );
      
      if (!overlaps) {
        unique.push(item);
      }
    }
    
    return unique;
  }

  private generateReplacement(item: DetectedItem, style: string): string {
    // Create a unique key based on the actual value being replaced, not the full match
    let actualValue = item.value;
    if (item.value.includes('=')) {
      actualValue = item.value.split('=')[1].trim().replace(/['"]/g, '');
    } else if (item.value.includes(':')) {
      actualValue = item.value.split(':')[1].trim().replace(/['"]/g, '');
    }
    
    const typeKey = `${item.type}_${actualValue}`;
    
    if (!this.replacementCounters.has(typeKey)) {
      // Use a type-specific counter
      const typeCount = Array.from(this.replacementCounters.keys())
        .filter(key => key.startsWith(`${item.type}_`)).length + 1;
      this.replacementCounters.set(typeKey, typeCount);
    }
    
    const counter = this.replacementCounters.get(typeKey)!;
    
    // Handle different formats for credentials, names, and servers
    if (item.type === 'credential' || item.type === 'name' || item.type === 'server') {
      const originalValue = item.value;
      
      // Special handling for Authorization Bearer/Basic tokens - always redact first
      if (item.context === 'auth_token' || item.context === 'Authorization') {
        return '***REDACTED***';
      }
      
      // For credentials, check if this should be redacted
      const shouldRedact = item.type === 'credential' && (
        originalValue.toLowerCase().includes('password') || 
        originalValue.toLowerCase().includes('secret') || 
        originalValue.toLowerCase().includes('key') || 
        originalValue.toLowerCase().includes('token') ||
        originalValue.toLowerCase().includes('pass') ||
        // Also check context (for YAML/JSON patterns where context contains the key name)
        (item.context && (
          item.context.toLowerCase().includes('password') ||
          item.context.toLowerCase().includes('secret') ||
          item.context.toLowerCase().includes('key') ||
          item.context.toLowerCase().includes('token') ||
          item.context.toLowerCase().includes('pass') ||
          item.context.toLowerCase().includes('username')
        ))
      );
      
      // JSON key-value pair or simple colon format (check this BEFORE equals)
      if (originalValue.includes(':')) {
        const parts = originalValue.split(':');
        const key = parts[0].trim();
        const value = parts[1].trim();
        const keyName = key.replace(/"/g, '');
        
        const keyShouldRedact = item.type === 'credential' && (
          keyName.toLowerCase().includes('password') ||
          keyName.toLowerCase().includes('secret') ||
          keyName.toLowerCase().includes('key') ||
          keyName.toLowerCase().includes('token') ||
          keyName.toLowerCase().includes('pass') ||
          keyName.toLowerCase().includes('user') ||
          keyName.toLowerCase() === 'username'
        );
        
        if (keyShouldRedact) {
          // For JSON format with quotes
          if (key.startsWith('"') && key.endsWith('"')) {
            return `${key}: "***REDACTED***"`;
          } else {
            // For simple format like "name:john"
            return `${key}:***REDACTED***`;
          }
        } else {
          // For JSON format with quotes  
          const prefix = item.type === 'server' ? 'server' : 'user';
          if (key.startsWith('"') && key.endsWith('"')) {
            return `${key}: "${prefix}${counter}"`;
          } else {
            // For simple format like "name:john"
            return `${key}:${prefix}${counter}`;
          }
        }
      }
      
      // Python assignment (must have = as separator, not just containing =)
      if (originalValue.includes('=') && !originalValue.startsWith('export') && !originalValue.includes(':')) {
        const parts = originalValue.split('=');
        const varName = parts[0].trim();
        
        const varShouldRedact = item.type === 'credential' && (
          varName.toLowerCase().includes('password') ||
          varName.toLowerCase().includes('secret') ||
          varName.toLowerCase().includes('key') ||
          varName.toLowerCase().includes('token') ||
          varName.toLowerCase().includes('pass') ||
          varName.toLowerCase().includes('username')
        );
        
        if (varShouldRedact) {
          return `${varName} = "***REDACTED***"`;
        } else {
          const prefix = item.type === 'server' ? 'server' : 'user';
          return `${varName} = "${prefix}${counter}"`;
        }
      }
      
      // Export statement
      if (originalValue.startsWith('export')) {
        const match = originalValue.match(/export\s+([^=]+)=(.+)/);
        if (match) {
          const varName = match[1].trim();
          const value = match[2].trim();
          const varShouldRedact = item.type === 'credential' && (
            varName.toLowerCase().includes('password') ||
            varName.toLowerCase().includes('secret') ||
            varName.toLowerCase().includes('key') ||
            varName.toLowerCase().includes('token') ||
            varName.toLowerCase().includes('pass')
          );
          
          if (varShouldRedact) {
            if (value.startsWith('"') && value.endsWith('"')) {
              return `export ${varName}="***REDACTED***"`;
            } else if (value.startsWith("'") && value.endsWith("'")) {
              return `export ${varName}='***REDACTED***'`;
            } else {
              return `export ${varName}=***REDACTED***`;
            }
          } else {
            const prefix = item.type === 'server' ? 'server' : 'user';
            if (value.startsWith('"') && value.endsWith('"')) {
              return `export ${varName}="${prefix}${counter}"`;
            } else if (value.startsWith("'") && value.endsWith("'")) {
              return `export ${varName}='${prefix}${counter}'`;
            } else {
              return `export ${varName}=${prefix}${counter}`;
            }
          }
        }
      }
      
      // Multi-line private key
      if (originalValue.includes('PRIVATE_KEY')) {
        return `PRIVATE_KEY = '***REDACTED***'`;
      }
      
      // Handle quoted JSON values (from our special JSON patterns)
      if (originalValue.startsWith('"') && originalValue.endsWith('"')) {
        const unquotedValue = originalValue.slice(1, -1);
        // For credentials, check if it should be redacted based on JSON key context or content
        const jsonShouldRedact = item.type === 'credential' && (
          // Check JSON key context first
          (item.context && (
            item.context.toLowerCase().includes('password') ||
            item.context.toLowerCase().includes('secret') ||
            item.context.toLowerCase().includes('key') ||
            item.context.toLowerCase().includes('token') ||
            item.context.toLowerCase().includes('pass') ||
            item.context.toLowerCase().includes('pwd')
          )) ||
          // Then check value content
          unquotedValue.toLowerCase().includes('password') ||
          unquotedValue.toLowerCase().includes('secret') ||
          unquotedValue.toLowerCase().includes('key') ||
          unquotedValue.toLowerCase().includes('token') ||
          unquotedValue.toLowerCase().includes('pass') ||
          // Also check for complex password patterns
          (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(unquotedValue) && unquotedValue.length > 8)
        );
        
        if (jsonShouldRedact) {
          return '"***REDACTED***"';
        } else {
          const prefix = item.type === 'server' ? 'server' : 'user';
          return `"${prefix}${counter}"`;
        }
      }
      
      // Special handling for forced redaction (YAML username fields)
      if (item.context === 'force_redact_username') {
        const match = item.value.match(/^(\s*)(username):\s*([A-Za-z0-9+/=!@#$%^&*()_+-]+)$/);
        if (match) {
          const indentation = match[1];
          return `${indentation}username:***REDACTED***`;
        }
      }
      
      // Default fallback - fix TypeScript errors by ensuring type compatibility
      if (shouldRedact) {
        return '***REDACTED***';
      } else {
        let prefix = 'user';
        if (item.type === 'server') prefix = 'server';
        else if (item.type === 'ip') prefix = 'ip_';
        else if (item.type === 'high_entropy') prefix = 'ip_';
        return `${prefix}${counter}`;
      }
    }
    
    switch (style) {
      case 'descriptive':
        return this.generateDescriptive(item.type, counter.toString());
      case 'generic':
        return `placeholder${counter}`;
      case 'redacted':
        return '[REDACTED]';
      default:
        return this.generateDescriptive(item.type, counter.toString());
    }
  }

  private generateDescriptive(type: string, suffix: string): string {
    switch (type) {
      case 'credential':
        return `credential_${suffix}`;
      case 'server':
        return `server${suffix}`;
      case 'ip':
        return `ip_${suffix}`;
      case 'high_entropy':
        return `secret_${suffix}`;
      case 'name':
        return `user_${suffix}`;
      default:
        return `placeholder_${suffix}`;
    }
  }

  private generateSuffix(counter: number): string {
    return counter.toString().padStart(2, '0');
  }

  private calculateStats(mappings: ReplacementMapping[]) {
    const stats = {
      credentials: 0,
      servers: 0,
      ips: 0,
      names: 0,
      totalReplacements: mappings.length
    };

    for (const mapping of mappings) {
      switch (mapping.type) {
        case 'credential':
        case 'high_entropy':
          stats.credentials++;
          break;
        case 'server':
          stats.servers++;
          break;
        case 'ip':
          stats.ips++;
          break;
        case 'name':
          stats.names++;
          break;
      }
    }

    return stats;
  }
}
