import { z } from 'zod';
import { insertDocumentSchema, documents, templates } from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

// Define FormatOptions schema for runtime validation
export const formatOptionsSchema = z.object({
  templateId: z.number().optional(),
  headerText: z.string().optional(),
  footerText: z.string().optional(),
  logoStoragePath: z.string().optional(),
  logoPosition: z.enum(['left', 'center', 'right']).optional(),
  includePageNumbers: z.boolean().optional(),
});

export const api = {
  documents: {
    list: {
      method: 'GET' as const,
      path: '/api/documents',
      responses: {
        200: z.array(z.custom<typeof documents.$inferSelect>()),
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/documents/:id',
      responses: {
        200: z.custom<typeof documents.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/documents',
      input: insertDocumentSchema,
      responses: {
        201: z.custom<typeof documents.$inferSelect>(),
        400: errorSchemas.validation,
      },
    },
    analyze: {
      method: 'POST' as const,
      path: '/api/documents/:id/analyze',
      responses: {
        200: z.object({ message: z.string(), status: z.string() }),
        404: errorSchemas.notFound,
      },
    },
    format: {
      method: 'POST' as const,
      path: '/api/documents/:id/format',
      input: formatOptionsSchema,
      responses: {
        200: z.object({ message: z.string(), status: z.string() }),
        404: errorSchemas.notFound,
      },
    },
    download: {
      method: 'GET' as const,
      path: '/api/documents/:id/download',
      responses: {
        200: z.object({ url: z.string() }),
        404: errorSchemas.notFound,
      },
    },
    delete: {
      method: 'DELETE' as const,
      path: '/api/documents/:id',
      responses: {
        204: z.void(),
        404: errorSchemas.notFound,
      },
    }
  },
  templates: {
    list: {
      method: 'GET' as const,
      path: '/api/templates',
      responses: {
        200: z.array(z.custom<typeof templates.$inferSelect>()),
      },
    }
  },
  batch: {
    process: {
      method: 'POST' as const,
      path: '/api/batch/process',
      input: z.object({
        documentIds: z.array(z.number()),
        options: formatOptionsSchema
      }),
      responses: {
        200: z.object({ jobId: z.string() })
      }
    },
    status: {
      method: 'GET' as const,
      path: '/api/batch/:jobId/status',
      responses: {
        200: z.object({
          status: z.enum(['pending', 'processing', 'completed', 'failed']),
          progress: z.number(),
          message: z.string().optional()
        }),
        404: errorSchemas.notFound
      }
    },
    download: {
      method: 'GET' as const,
      path: '/api/batch/:jobId/download',
      responses: {
        200: z.object({ url: z.string() }),
        404: errorSchemas.notFound
      }
    }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

export type DocumentInput = z.infer<typeof api.documents.create.input>;
export type FormatOptionsInput = z.infer<typeof api.documents.format.input>;
