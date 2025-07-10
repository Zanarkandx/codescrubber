import { apiRequest } from "./queryClient";
import { SanitizeRequest, SanitizeResponse } from "@shared/schema";

export async function sanitizeText(request: SanitizeRequest): Promise<SanitizeResponse> {
  const response = await apiRequest("POST", "/api/sanitize", request);
  return response.json();
}

export const defaultSanitizeOptions = {
  detectCredentials: true,
  detectServers: true,
  detectIPs: true,
  detectHighEntropy: true,
  detectNames: true,
  enableAdvancedNameDetection: false,
  outputFormat: 'plain' as const,
  replacementStyle: 'descriptive' as const,
  sensitivityLevel: 'balanced' as const,
};
