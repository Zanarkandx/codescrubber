import type { Express } from "express";
import { createServer, type Server } from "http";
import { sanitizeRequestSchema, sanitizeResponseSchema } from "@shared/schema";
import { TextSanitizer } from "./services/sanitizer";

export async function registerRoutes(app: Express): Promise<Server> {
  const sanitizer = new TextSanitizer();

  // Sanitize text endpoint
  app.post("/api/sanitize", async (req, res) => {
    try {
      // Validate request body
      const validationResult = sanitizeRequestSchema.safeParse(req.body);
      
      if (!validationResult.success) {
        return res.status(400).json({
          error: "Invalid request",
          details: validationResult.error.errors
        });
      }

      const request = validationResult.data;
      
      // Process the sanitization
      const response = sanitizer.sanitize(request);
      
      // Validate response (for development safety)
      const responseValidation = sanitizeResponseSchema.safeParse(response);
      
      if (!responseValidation.success) {
        console.error("Response validation failed:", responseValidation.error);
        return res.status(500).json({
          error: "Internal processing error"
        });
      }

      res.json(response);
    } catch (error) {
      console.error("Sanitization error:", error);
      res.status(500).json({
        error: "Internal server error"
      });
    }
  });

  // Health check endpoint
  app.get("/api/health", (req, res) => {
    res.json({
      status: "ok",
      timestamp: new Date().toISOString(),
      service: "SecureClean Text Sanitizer"
    });
  });

  const httpServer = createServer(app);
  return httpServer;
}
