import { SanitizeRequest, SanitizeResponse } from "@shared/schema";

interface DetectedItem {
  value: string;
  type: 'credential' | 'server' | 'ip' | 'high_entropy' | 'name';
  startIndex: number;
  endIndex: number;
}

interface ReplacementMapping {
  original: string;
  replacement: string;
  type: 'credential' | 'server' | 'ip' | 'high_entropy' | 'name';
}

export class TextSanitizer {
  private credentialPatterns = [
    // Environment variable patterns (most specific first)
    /\b([A-Z_]+(?:KEY|TOKEN|SECRET|PASSWORD))\s*[=:]\s*['"]*([A-Za-z0-9\-_!@#$%^&*]{6,})['"]*(?:\s|$)/g,
    // API Keys
    /(?:api[_-]?key|apikey)['":\s=]*['"]*([A-Za-z0-9\-_]{8,})['"]*(?:\s|$|,|})/gi,
    // Secret keys
    /(?:secret[_-]?key|secretkey)['":\s=]*['"]*([A-Za-z0-9\-_]{8,})['"]*(?:\s|$|,|})/gi,
    // Passwords (including DB_PASSWORD)
    /(?:password|pwd|pass|db_password|database_password)['":\s=]*['"]*([A-Za-z0-9!@#$%^&*\-_]{6,})['"]*(?:\s|$|,|})/gi,
    // Access tokens
    /(?:access[_-]?token|accesstoken|bearer[_-]?token)['":\s=]*['"]*([A-Za-z0-9\-_]{10,})['"]*(?:\s|$|,|})/gi,
    // JWT tokens
    /(?:jwt|token)['":\s=]*['"]*([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)['"]*(?:\s|$|,|})/gi,
    // Database URLs
    /(?:db_url|database_url)['":\s=]*['"]*([A-Za-z0-9\-_.:/@]+)['"]*(?:\s|$|,|})/gi,
    // Common service keys
    /(?:stripe|sendgrid|aws|gcp|github|gitlab)[_-]?(?:secret|key|token)['":\s=]*['"]*([A-Za-z0-9\-_]{10,})['"]*(?:\s|$|,|})/gi,
    // Generic key patterns
    /(?:private[_-]?key|public[_-]?key|client[_-]?secret|refresh[_-]?token)['":\s=]*['"]*([A-Za-z0-9\-_]{10,})['"]*(?:\s|$|,|})/gi,
  ];

  private serverPatterns = [
    // Server names with common patterns
    /(?:server[_-]?name|hostname)['":\s=]*['"]*([A-Za-z0-9\-_.]+)['"]*(?:\s|$|,|})/gi,
    // Windows server naming
    /\b([A-Za-z0-9]+_ser_[0-9]+)\b/gi,
    // Production/staging servers
    /\b((?:prod|staging|dev|test)[_-]?(?:db|app|web|api)[_-]?[0-9]*(?:\.[A-Za-z0-9\-_.]+)?)\b/gi,
    // General hostname patterns
    /\b([A-Za-z0-9\-]+\.(?:internal|local|corp|company)(?:\.[A-Za-z0-9\-_.]+)?)\b/gi,
    // Backup servers
    /\b(backup[_-]?(?:server|db)?(?:\.[A-Za-z0-9\-_.]+)?)\b/gi,
  ];

  private ipPatterns = [
    // IPv4 addresses
    /\b(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\b/g,
    // IPv6 addresses (simplified)
    /\b(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}\b/g,
  ];

  private namePatterns = [
    // Common first names in various formats
    /(?:first[_-]?name|firstname)['":\s=]*['"]*([A-Za-z]{2,20})['"]*(?:\s|$|,|})/gi,
    // Last names
    /(?:last[_-]?name|lastname|surname)['":\s=]*['"]*([A-Za-z]{2,30})['"]*(?:\s|$|,|})/gi,
    // Full name patterns
    /(?:full[_-]?name|fullname|name)['":\s=]*['"]*([A-Za-z\s]{3,50})['"]*(?:\s|$|,|})/gi,
    // User names
    /(?:user[_-]?name|username)['":\s=]*['"]*([A-Za-z0-9\-_.]{3,30})['"]*(?:\s|$|,|})/gi,
    // Display names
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
    }

    // Sort by position (reverse order to maintain indices during replacement)
    detectedItems.sort((a, b) => b.startIndex - a.startIndex);

    // Remove duplicates and overlapping matches
    const uniqueItems = this.removeDuplicates(detectedItems);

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
    
    for (const pattern of this.credentialPatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        // For environment variable pattern, capture the full assignment
        if (pattern.source.includes('A-Z_]+(?:KEY|TOKEN|SECRET|PASSWORD)')) {
          items.push({
            value: match[0], // Full match including variable name
            type: 'credential',
            startIndex: match.index,
            endIndex: match.index + match[0].length
          });
        } else {
          // For other patterns, capture the value part
          const value = match[1] || match[0];
          items.push({
            value: match[0], // Full match
            type: 'credential',
            startIndex: match.index,
            endIndex: match.index + match[0].length
          });
        }
      }
    }
    
    return items;
  }

  private detectServers(text: string): DetectedItem[] {
    const items: DetectedItem[] = [];
    
    for (const pattern of this.serverPatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        items.push({
          value: match[1] || match[0],
          type: 'server',
          startIndex: match.index,
          endIndex: match.index + match[0].length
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
          value: match[1] || match[0],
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
    for (const freq of freqMap.values()) {
      const probability = freq / str.length;
      entropy -= probability * Math.log2(probability);
    }
    
    return entropy;
  }

  private removeDuplicates(items: DetectedItem[]): DetectedItem[] {
    const unique: DetectedItem[] = [];
    const seen = new Set<string>();
    
    for (const item of items) {
      const key = `${item.value}-${item.type}`;
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(item);
      }
    }
    
    return unique;
  }

  private generateReplacement(item: DetectedItem, style: string): string {
    const typeKey = `${item.type}_${item.value}`;
    
    if (!this.replacementCounters.has(typeKey)) {
      const count = this.replacementCounters.size + 1;
      this.replacementCounters.set(typeKey, count);
    }
    
    const counter = this.replacementCounters.get(typeKey)!;
    const suffix = this.generateSuffix(counter);
    
    switch (style) {
      case 'descriptive':
        return this.generateDescriptive(item.type, suffix);
      case 'generic':
        return `placeholder${counter}`;
      case 'redacted':
        return '[REDACTED]';
      default:
        return this.generateDescriptive(item.type, suffix);
    }
  }

  private generateDescriptive(type: string, suffix: string): string {
    switch (type) {
      case 'credential':
        return `api_key_${suffix}`;
      case 'server':
        return `server${this.replacementCounters.size}`;
      case 'ip':
        return `ip_${this.replacementCounters.size}`;
      case 'high_entropy':
        return `secret_${suffix}`;
      case 'name':
        return `user_${this.replacementCounters.size}`;
      default:
        return `placeholder_${suffix}`;
    }
  }

  private generateSuffix(counter: number): string {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    let num = counter;
    
    for (let i = 0; i < 6; i++) {
      result += chars[num % chars.length];
      num = Math.floor(num / chars.length);
    }
    
    return result;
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
