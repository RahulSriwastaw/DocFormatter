# DocFormatter.ai

## Overview

DocFormatter.ai is an AI-powered document formatting tool that processes Word/Text files by analyzing content structure and applying programmatic formatting. The key innovation is that AI identifies and maps document content without directly modifying text, then generates Python code that applies precise formatting—ensuring zero content loss during the transformation process.

The application follows a multi-step workflow: upload → AI analysis → code generation → formatting execution → download. Documents progress through status states (uploaded, analyzing, analyzed, formatting, completed, error) with real-time polling for status updates.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter (lightweight client-side routing)
- **State Management**: TanStack React Query for server state with automatic polling for document status updates
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with CSS variables for theming
- **File Uploads**: Uppy with AWS S3-compatible presigned URL flow
- **Build Tool**: Vite with custom plugins for Replit integration

### Backend Architecture
- **Runtime**: Node.js with Express
- **Language**: TypeScript (ESM modules)
- **API Design**: REST endpoints defined in shared/routes.ts with Zod validation
- **Database ORM**: Drizzle ORM with PostgreSQL
- **AI Integration**: Anthropic Claude API for document analysis and code generation
- **File Processing**: Python scripts (python-docx) spawned from Node.js for document formatting

### Data Flow
1. Client uploads file to Replit Object Storage via presigned URLs
2. Document record created in PostgreSQL with storage path reference
3. AI analyzes document content and generates structure map
4. AI produces Python formatting code based on user options
5. Python script executes formatting on the document
6. Formatted file saved to object storage, path updated in database

### Shared Code Pattern
The `shared/` directory contains code used by both frontend and backend:
- `schema.ts`: Drizzle table definitions and Zod schemas
- `routes.ts`: API route definitions with type-safe request/response schemas

## External Dependencies

### Database
- **PostgreSQL**: Primary database via Drizzle ORM
- **Connection**: DATABASE_URL environment variable required

### AI Services
- **Anthropic Claude**: Document analysis and Python code generation
- **Environment Variables**: 
  - `AI_INTEGRATIONS_ANTHROPIC_API_KEY`
  - `AI_INTEGRATIONS_ANTHROPIC_BASE_URL`

### File Storage
- **Replit Object Storage**: Google Cloud Storage-compatible service
- **Integration**: Custom ObjectStorageService class with presigned URL generation
- **Sidecar Endpoint**: `http://127.0.0.1:1106` for credential management

### Python Runtime
- **python-docx**: Required for document formatting scripts
- **Execution**: Spawned via child_process from Node.js backend

### Key npm Dependencies
- `@anthropic-ai/sdk`: Claude AI integration
- `@google-cloud/storage`: Object storage client
- `@uppy/core`, `@uppy/aws-s3`, `@uppy/dashboard`: File upload handling
- `drizzle-orm`, `drizzle-kit`: Database ORM and migrations
- `@tanstack/react-query`: Server state management
- `date-fns`: Date formatting utilities