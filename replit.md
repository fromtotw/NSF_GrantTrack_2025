# Overview

This is a full-stack NSF Grants Explorer application that provides a modern web interface for browsing, filtering, and analyzing National Science Foundation research grants. The application fetches grant data from the NSF API, stores it locally using a file-based system, and presents it through an intuitive dashboard with advanced filtering and search capabilities.

The system is built as a React frontend with an Express.js backend, featuring a comprehensive UI component library and real-time data management capabilities.

# Recent Changes

## September 18, 2025
- ✅ **Grant Notification Subscription System**: Built complete automated notification system for users
- ✅ **User-Based Subscriptions**: Users can create custom notification subscriptions with keywords, email preferences, and frequency settings
- ✅ **Automated Scheduling**: Background service runs hourly to check for due notifications and analyze new grants
- ✅ **Smart AI Analysis**: Integrates with existing Gemini AI service to analyze grants against user keywords and relevance thresholds
- ✅ **Multi-Frequency Options**: Support for 5-day, 15-day, and monthly notification frequencies
- ✅ **Email Integration**: Leverages existing multi-email service infrastructure for reliable notification delivery
- ✅ **Complete CRUD Management**: Users can create, edit, delete, and toggle active status of their subscriptions via Profile page
- ✅ **Database Integration**: Full PostgreSQL schema with user isolation and audit logging
- ✅ **Authentication Security**: All subscription endpoints properly secured with user authentication requirements

## August 24, 2025
- ✅ **AI Agent System**: Built complete AI-powered grant analysis agent with OpenAI GPT-5 integration
- ✅ **Multi-Email Support**: Added support for Gmail, Outlook, Resend, Mailgun, and custom SMTP providers
- ✅ **Intelligent Analysis**: Implemented keyword-based grant relevance scoring with configurable thresholds
- ✅ **Automated Notifications**: Email reports automatically sent when new grants match user criteria
- ✅ **Graceful Error Handling**: Added quota limit handling and fallback email service options
- ✅ **Agent Navigation**: Added navigation between Dashboard and AI Agent configuration pages
- ✅ **Resend Integration**: Successfully configured Resend as primary email service with user's API key
- ✅ **Email Functionality**: Test emails sending successfully with formatted grant reports
- ✅ **NSF URL Integration**: Added direct NSF links to each grant in email reports for easy access

## August 13, 2025
- ✅ **Critical Data Persistence Bug Fix**: Fixed automatic refresh system that was overwriting existing data
- ✅ **Merge Functionality**: Implemented proper data merging to avoid losing grants during refresh
- ✅ **Data Validation**: Added duplicate detection by grant ID to prevent data corruption
- ✅ **Refresh System Optimization**: Fixed 7-day incremental refresh to properly append new grants
- ✅ **File System Integrity**: Ensured all refreshed grants are permanently saved to monthly CSV/JSON files

## August 8, 2025
- ✅ **Fund Program Search Interface**: Created searchable dropdown for all 511 fund programs
- ✅ **Top 50 Programs Display**: Shows most popular programs by default with search functionality
- ✅ **Selected Programs Tags**: Added removable blue tags showing selected fund programs
- ✅ **Dual Pagination Controls**: Added pagination at both top and bottom of grants list
- ✅ **Default Page Size Update**: Changed from 25 to 50 grants per page
- ✅ **Date Logic Fix**: Corrected data fetching to exclude current incomplete month

## August 3, 2025
- ✅ **NSF Grants Dashboard Completed**: Built comprehensive React + Express.js dashboard
- ✅ **Real Data Integration**: Successfully fetched 24,768 NSF grants from January 2023-July 2025 ($12.9B+ in funding)
- ✅ **Monthly File Storage**: Changed from category-based to monthly CSV/JSON file organization
- ✅ **Historical Data Fetch**: Added functionality to download ALL grants from January 2023 to present
- ✅ **Automatic Refresh**: Implemented 3-day automatic refresh cycle (no manual refresh needed)
- ✅ **Advanced Filtering**: Added search, date range, funding amount, and category filters
- ✅ **Responsive UI**: Created dashboard with grant cards, statistics, and pagination
- ✅ **NSF API Integration**: Connected to live NSF Awards API with rate limiting and error handling
- ✅ **Data Organization**: Grants organized by month with CSV export and JSON loading capabilities

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter for lightweight client-side routing
- **UI Components**: Comprehensive shadcn/ui component library with Radix UI primitives
- **Styling**: Tailwind CSS with CSS custom properties for theming
- **State Management**: TanStack Query for server state management
- **HTTP Client**: Axios for API requests
- **Build Tool**: Vite with React plugin

## Backend Architecture
- **Runtime**: Node.js with Express.js server
- **Language**: TypeScript with ES modules
- **API Pattern**: RESTful API design
- **File Storage**: JSON-based file system for grant data storage
- **Data Processing**: In-memory filtering and pagination
- **External API Integration**: NSF Awards API for data fetching

## Data Storage Solutions
- **Primary Storage**: File-based CSV/JSON storage organized by month (YYYY-MM format)
- **Database Configuration**: Drizzle ORM configured for PostgreSQL (not used per user preference)
- **Data Organization**: Grants stored in monthly CSV files with JSON copies for efficient loading
- **Historical Coverage**: Complete data from January 2023 to present day
- **Automatic Refresh**: Background refresh every 3 days with no manual intervention needed

## Authentication and Authorization
- **Current State**: No authentication implemented
- **Session Management**: Express session configuration present but not utilized
- **Security**: Basic CORS and request logging middleware

## External Service Integrations
- **NSF API**: Direct integration with National Science Foundation Awards API
- **Data Refresh**: Manual and automated data synchronization from NSF endpoints
- **Error Handling**: Comprehensive error handling for external API failures

## Key Architectural Decisions

### File-Based Storage Choice
- **Problem**: Need for fast data access without database complexity
- **Solution**: JSON file storage organized by grant categories
- **Rationale**: Simplifies deployment, reduces infrastructure requirements, and provides adequate performance for read-heavy workloads
- **Trade-offs**: Limited scalability but sufficient for current data volumes

### React Query Integration
- **Problem**: Complex client-server state synchronization
- **Solution**: TanStack Query for declarative data fetching and caching
- **Benefits**: Automatic background updates, optimistic updates, and comprehensive error handling

### Component Library Strategy
- **Problem**: Need for consistent, accessible UI components
- **Solution**: shadcn/ui with Radix UI primitives
- **Benefits**: Pre-built accessible components, consistent design system, and TypeScript support

### Monolithic File Structure
- **Problem**: Separation of concerns between frontend and backend
- **Solution**: Unified project structure with shared TypeScript schemas
- **Benefits**: Simplified development, shared type definitions, and reduced code duplication

# External Dependencies

## Core Framework Dependencies
- **React 18**: Frontend framework with modern hooks and concurrent features
- **Express.js**: Backend web server framework
- **TypeScript**: Type-safe development across frontend and backend
- **Vite**: Fast build tool and development server

## UI and Styling
- **Tailwind CSS**: Utility-first CSS framework
- **Radix UI**: Accessible component primitives
- **shadcn/ui**: Pre-built component library
- **Lucide React**: Icon library for consistent iconography

## Data Management
- **TanStack Query**: Server state management and caching
- **Drizzle ORM**: Database toolkit (configured for PostgreSQL)
- **Zod**: Schema validation for runtime type checking
- **Axios**: HTTP client for API requests

## Development Tools
- **Drizzle Kit**: Database migration and schema management
- **PostCSS**: CSS processing with Autoprefixer
- **ESBuild**: Fast JavaScript bundler for production builds

## External APIs
- **NSF Awards API**: Primary data source for grant information
- **Neon Database**: Serverless PostgreSQL (configured but not actively used)

## Development Environment
- **Replit Integration**: Development environment with hot reloading and error overlays
- **TypeScript Configuration**: Strict type checking with path mapping for clean imports