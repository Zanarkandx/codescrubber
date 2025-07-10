import { z } from "zod";

// Request schema for sanitization
export const sanitizeRequestSchema = z.object({
  text: z.string().min(1).max(50000), // Limit input size for security
  options: z.object({
    detectCredentials: z.boolean().default(true),
    detectServers: z.boolean().default(true),
    detectIPs: z.boolean().default(true),
    detectHighEntropy: z.boolean().default(true),
    detectNames: z.boolean().default(true),
    enableAdvancedNameDetection: z.boolean().default(false), // Future NLP-based name detection with spaCy
    outputFormat: z.enum(['plain', 'json', 'diff']).default('plain'),
    replacementStyle: z.enum(['descriptive', 'generic', 'redacted']).default('descriptive'),
    sensitivityLevel: z.enum(['conservative', 'balanced', 'aggressive']).default('balanced')
  }).default({})
});

// Response schema for sanitization
export const sanitizeResponseSchema = z.object({
  sanitizedText: z.string(),
  stats: z.object({
    credentials: z.number(),
    servers: z.number(),
    ips: z.number(),
    names: z.number(),
    totalReplacements: z.number()
  }),
  mappings: z.array(z.object({
    original: z.string(),
    replacement: z.string(),
    type: z.enum(['credential', 'server', 'ip', 'high_entropy', 'name'])
  })),
  processingTimeMs: z.number()
});

export type SanitizeRequest = z.infer<typeof sanitizeRequestSchema>;
export type SanitizeResponse = z.infer<typeof sanitizeResponseSchema>;
