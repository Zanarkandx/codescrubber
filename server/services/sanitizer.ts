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
    // Environment variable patterns - full line
    /^([A-Z_]+(?:PASSWORD|KEY|TOKEN|SECRET))\s*=\s*"[^"]+"/gm,
    // Multi-line private keys - complete block
    /PRIVATE_KEY\s*=\s*"""[\s\S]*?"""/g,
    // Bearer tokens in quotes
    /"Bearer [A-Za-z0-9\-_\.]+"/g,
    // API Keys with sk_ prefix in quotes
    /"sk_[A-Za-z0-9_]+"/g,
    // Authorization header references
    /"Authorization":\s*[A-Z_]+/g,
    // x-api-key header references
    /"x-api-key":\s*[A-Z_]+/g,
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
    // IPv4 addresses - more comprehensive
    /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/g,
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
    
    for (const pattern of this.credentialPatterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        items.push({
          value: match[0], // Always use full match for replacement
          type: 'credential',
          startIndex: match.index,
          endIndex: match.index + match[0].length
        });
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
    const typeKey = `${item.type}_${item.value}`;
    
    if (!this.replacementCounters.has(typeKey)) {
      const count = this.replacementCounters.size + 1;
      this.replacementCounters.set(typeKey, count);
    }
    
    const counter = this.replacementCounters.get(typeKey)!;
    
    // Handle different credential formats
    if (item.type === 'credential') {
      if (item.value.includes('=')) {
        // Environment variable assignment
        const varName = item.value.split('=')[0].trim();
        return `${varName} = "credential_${counter}"`;
      } else if (item.value.startsWith('"') && item.value.endsWith('"')) {
        // Quoted value
        return `"credential_${counter}"`;
      } else {
        // Reference to variable
        return `CREDENTIAL_${counter}`;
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
        return `server_${suffix}`;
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
