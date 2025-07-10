# Use Node.js 20 Alpine as base image
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install all dependencies (we need some dev dependencies for runtime)
RUN npm ci

# Copy source code
COPY . .

# Build frontend only
RUN npm run build

# Create a simple start script that doesn't use the bundled backend
RUN echo '#!/bin/sh\nNODE_ENV=production exec tsx server/index.ts' > start.sh && chmod +x start.sh

# Create a non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nextjs -u 1001

# Change ownership of the app directory
RUN chown -R nextjs:nodejs /app
USER nextjs

# Expose port
EXPOSE 5000

# Set environment variable
ENV NODE_ENV=production

# Start the application using tsx directly
CMD ["./start.sh"]