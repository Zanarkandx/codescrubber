# CodeScrubber - Text Sanitizer Application

## Overview

CodeScrubber is a full-stack web application designed to sanitize sensitive information from text input. The application identifies and replaces credentials, server names, IP addresses, and other sensitive data with placeholder values to help protect against data leaks. It's built with a React frontend and Express backend, following a security-first approach with zero data persistence.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React with TypeScript
- **Build Tool**: Vite for fast development and optimized builds
- **UI Framework**: Shadcn/UI components built on Radix UI primitives
- **Styling**: Tailwind CSS with custom CSS variables for theming
- **State Management**: TanStack Query for server state management
- **Routing**: Wouter for lightweight client-side routing
- **Form Handling**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express server
- **Language**: TypeScript with ES modules
- **Database**: PostgreSQL with Drizzle ORM (configured but not actively used for core functionality)
- **Database Provider**: Neon Database (serverless PostgreSQL)
- **Session Management**: PostgreSQL sessions via connect-pg-simple
- **API Design**: RESTful endpoints with structured request/response schemas

### Key Design Decisions
1. **Zero Persistence**: Core sanitization functionality operates entirely in memory - no sensitive data is stored
2. **Shared Schema**: Common TypeScript types and Zod schemas shared between frontend and backend
3. **Security-First**: Input validation, size limits, and structured error handling
4. **Modular Architecture**: Clear separation between client, server, and shared code

## Key Components

### Core Sanitization Service (`server/services/sanitizer.ts`)
- **Pattern-based Detection**: Uses regex patterns to identify various sensitive data types
- **Consistent Replacement**: Maintains mapping within a single request for deterministic output
- **Configurable Options**: Multiple detection modes and replacement styles
- **Performance Tracking**: Measures and reports processing time

### Frontend Components
- **Home Page**: Main interface with input/output areas and configuration options
- **UI Components**: Comprehensive set of reusable components from Shadcn/UI
- **Form Controls**: Checkboxes, selects, and textareas for user configuration
- **Statistics Display**: Real-time feedback on sanitization results

### API Layer
- **Request Validation**: Strict input validation using Zod schemas
- **Error Handling**: Centralized error handling with appropriate HTTP status codes
- **Type Safety**: End-to-end type safety from frontend to backend

## Data Flow

1. **User Input**: Text entered in frontend textarea component
2. **Configuration**: User selects detection options and sensitivity levels
3. **API Request**: Frontend sends structured request to `/api/sanitize` endpoint
4. **Processing**: Backend sanitizer service analyzes text using pattern matching
5. **Response**: Server returns sanitized text with statistics and replacement mappings
6. **Display**: Frontend shows results with copy/download options and detailed statistics

## External Dependencies

### Frontend Dependencies
- **React Ecosystem**: React, React DOM, React Router (Wouter)
- **UI Libraries**: Radix UI components, Lucide React icons
- **State Management**: TanStack Query for server state
- **Form Handling**: React Hook Form with Hookform Resolvers
- **Styling**: Tailwind CSS, Class Variance Authority
- **Utilities**: clsx, date-fns, cmdk

### Backend Dependencies
- **Server Framework**: Express.js
- **Database**: Drizzle ORM with PostgreSQL
- **Database Provider**: Neon Database serverless
- **Session Management**: connect-pg-simple
- **Validation**: Zod for schema validation
- **Development**: tsx for TypeScript execution

### Build Tools
- **Vite**: Frontend build tool with React plugin
- **TypeScript**: Type checking and compilation
- **ESBuild**: Backend bundling for production
- **Tailwind CSS**: Styling with PostCSS

## Deployment Strategy

### Development Setup
- **Dev Server**: Vite development server for frontend with HMR
- **Backend Server**: tsx for running TypeScript server with auto-reload
- **Database**: Drizzle Kit for schema management and migrations

### Production Build
- **Frontend**: Vite builds optimized static assets
- **Backend**: ESBuild bundles server code with external dependencies
- **Database**: Drizzle migrations for schema deployment

### Docker Deployment (Updated: 2025-01-29)
- **Container**: Single-stage Docker build with Node.js 20 Alpine using tsx
- **Orchestration**: Docker Compose with PostgreSQL database
- **Port Configuration**: Host port 8080 mapping to container port 5000 (changed from 6000 due to browser security)
- **Access**: Application available at `http://localhost:8080` when running with Docker
- **Security**: Zero-persistence design, configurable database credentials
- **Deployment Tools**: Interactive deployment script (deploy.sh) for easy setup
- **Scalability**: Ready for production with reverse proxy support
- **Update Process**: Requires `docker-compose build --no-cache` to include latest code changes

### JSON Key Preservation Fix (Updated: 2025-01-29)
- **Issue**: JSON keys like "server" and "backup_server" were being incorrectly modified instead of preserving key names while replacing only values
- **Solution**: Enhanced sanitization logic with dedicated JSON pattern handling that preserves keys and replaces only quoted values
- **Implementation**: Added specialized `jsonCredentialPatterns` and `jsonServerPatterns` with value-only replacement logic
- **Result**: JSON structure integrity maintained while sensitive values are properly sanitized
- **Testing**: Confirmed with complex JSON containing usernames, passwords, server names, and IP addresses

### YAML Username Detection Fix (Updated: 2025-01-29)
- **Issue**: Username fields in YAML with base64 values (containing equals signs) were incorrectly showing "username: value=user1" instead of proper redaction
- **Root Cause**: Logic precedence issue where equals-handling was checked before colon-handling, causing username fields to be processed as environment variables
- **Solution**: Reordered replacement logic to prioritize colon-separated key-value pairs before equals-separated environment variables
- **Result**: Username fields now properly display "username:***REDACTED***" consistent with password field behavior
- **Testing**: Confirmed with Kubernetes Secret YAML containing base64-encoded username and password values

### Server Detection Enhancement (Updated: 2025-01-29)
- **Issue**: Server names in YAML key-value format (e.g., "server: chzug-blo-vp01") were not being detected by existing patterns
- **Root Cause**: Server patterns only covered environment variables and specific naming conventions, missing generic YAML server fields
- **Solution**: Added comprehensive YAML/key-value server pattern to detect "server:", "hostname:", "host:", and "server_name:" fields
- **Result**: Server fields now properly detected and replaced with "server:server1" format
- **Testing**: Confirmed with various server naming patterns including hyphenated hostnames

### Application Rebranding (Updated: 2025-01-29)
- **Change**: Application renamed from "SecureClean" to "CodeScrubber"
- **Updates**: Updated header title, HTML title tag, and documentation
- **Rationale**: Better reflects the code-focused sanitization functionality
- **UI**: Maintains same design language with updated branding throughout interface

### Dark Mode Implementation (Updated: 2025-01-29)
- **Feature**: Added comprehensive dark mode support for better user experience
- **Components**: Theme provider with localStorage persistence and system preference detection
- **UI Elements**: Dark variants for all cards, headers, text, backgrounds, and interactive elements
- **Toggle**: Sun/moon icon toggle button in header with smooth transitions
- **Persistence**: User preference saved to localStorage and automatically applied on reload
- **System Integration**: Respects user's system dark mode preference as default
- **Coverage**: Complete dark mode support across entire application interface

### HTTP Headers Detection Enhancement (Updated: 2025-01-30)
- **Issue**: Authorization headers and server headers in HTTP requests were not being detected
- **Example**: Headers like "Authorization": "Bearer token" and "X-Server-Name": "server-name" were missed
- **Solution**: Added comprehensive HTTP header patterns for credential and server detection
- **Implementation**: Enhanced jsonCredentialPatterns with Authorization, Bearer, Basic, X-Auth-Token, X-API-Key patterns
- **Server Headers**: Added X-Server-Name, X-Hostname, Host, Server header detection to jsonServerPatterns
- **Result**: HTTP request headers now properly sanitized while preserving JSON structure

### In-Place Scrub Button Feature (Updated: 2025-01-30)
- **Feature**: Added "Scrub" button next to Paste button for in-place text sanitization
- **Functionality**: Processes text already in input box and replaces it with sanitized version
- **UI**: Button disabled when input is empty, includes Sparkles icon and blue theming
- **Integration**: Uses same sanitization engine as main Scrub Text button
- **User Experience**: Shows toast notifications for success/failure, updates all stats and mappings

### JSON Key Preservation Fix (Updated: 2025-01-30)
- **Issue**: JSON keys like "Authorization" were being incorrectly replaced instead of preserving key names while replacing only values
- **Root Cause**: Pattern processing order and position calculation errors caused JSON structure corruption
- **Solution**: 
  - Reordered pattern processing to handle JSON patterns first before regular patterns
  - Fixed position calculation for Authorization headers to correctly locate Bearer/Basic tokens
  - Enhanced overlap detection to prevent multiple patterns from conflicting
- **Result**: JSON structure integrity maintained - "Authorization": "Bearer token123" becomes "Authorization": "Bearer user1"
- **Testing**: Confirmed with HTTP headers, Bearer tokens, Basic auth, and complex nested JSON structures

### Environment Configuration
- **Database URL**: Required environment variable for PostgreSQL connection
- **Node Environment**: Different configurations for development/production
- **Replit Integration**: Special handling for Replit environment with debugging tools
- **Docker Support**: Environment variables for containerized deployment

### Security Considerations
- **Input Sanitization**: Strict input validation and size limits
- **Memory-only Processing**: No persistent storage of sensitive data
- **Error Handling**: Structured error responses without data leakage
- **CORS**: Properly configured cross-origin resource sharing