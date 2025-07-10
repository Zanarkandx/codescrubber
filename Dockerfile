# Use Node.js 20 Alpine as base image
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install all dependencies (including dev dependencies that are needed at runtime)
RUN npm ci

# Copy source code
COPY . .

# Build the application (frontend only since we'll run server with tsx)
RUN npm run build

# Create the correct directory structure for static files
RUN mkdir -p server && cp -r dist/public server/public

# Create a non-root user
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nextjs -u 1001

# Change ownership of the app directory
RUN chown -R nextjs:nodejs /app
USER nextjs

# Expose port (app runs on 5000 internally)
EXPOSE 5000

# Set environment variable
ENV NODE_ENV=production

# Start the application using tsx directly instead of bundled version
CMD ["npx", "tsx", "server/index.ts"]