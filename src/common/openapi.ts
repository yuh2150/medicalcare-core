import { applyDecorators, Type } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import {
  ApiExtraModels,
  ApiOkResponse,
  DocumentBuilder,
  getSchemaPath,
  SwaggerModule,
} from '@nestjs/swagger';
import {
  ReferenceObject,
  SchemaObject,
} from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';

export function pageSchema(
  items: SchemaObject | ReferenceObject,
): SchemaObject {
  return {
    type: 'object',
    required: ['data', 'pagination'],
    properties: {
      data: { type: 'array', items },
      pagination: {
        type: 'object',
        required: [
          'page',
          'limit',
          'total',
          'totalPages',
          'hasNext',
          'hasPrev',
        ],
        properties: {
          page: { type: 'integer', minimum: 1 },
          limit: { type: 'integer', minimum: 1, maximum: 100 },
          total: { type: 'integer', minimum: 0 },
          totalPages: { type: 'integer', minimum: 0 },
          hasNext: { type: 'boolean' },
          hasPrev: { type: 'boolean' },
        },
      },
    },
  };
}

export function ApiPageResponse(item?: Type<unknown>) {
  const response = ApiOkResponse({
    schema: pageSchema(
      item ? { $ref: getSchemaPath(item) } : { type: 'object' },
    ),
  });
  return item ? applyDecorators(ApiExtraModels(item), response) : response;
}

export function createApiDocument(app: NestExpressApplication) {
  // Paths already include the global prefix; adding it to servers duplicates /api/v1.
  const server =
    (process.env.PUBLIC_API_URL ?? '/')
      .replace(/\/api\/v1\/?$/, '')
      .replace(/\/$/, '') || '/';
  const config = new DocumentBuilder()
    .setTitle('Medical Care API')
    .setDescription(
      'MedicalCare versioned API; successful JSON responses use the shared envelope.',
    )
    .setVersion('1.0.0')
    .addServer(server)
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'JWT-auth',
    )
    .build();
  const document = SwaggerModule.createDocument(app, config);
  for (const path of Object.values(document.paths)) {
    if (!path) continue;
    for (const method of [
      'get',
      'post',
      'put',
      'patch',
      'delete',
      'options',
      'head',
    ] as const) {
      const operation = path[method];
      if (!operation) continue;
      for (const [status, response] of Object.entries(operation.responses)) {
        if (
          !response ||
          !/^2\d\d$/.test(status) ||
          status === '204' ||
          '$ref' in response
        )
          continue;
        if (response.content && !response.content['application/json']) continue;
        const media = response.content?.['application/json'] ?? {};
        media.schema = {
          type: 'object',
          required: ['success', 'data', 'timestamp', 'path'],
          properties: {
            success: { type: 'boolean', enum: [true] },
            data: media.schema ?? {},
            timestamp: { type: 'string', format: 'date-time' },
            path: { type: 'string' },
          },
        };
        response.content = { ...response.content, 'application/json': media };
      }
    }
  }
  return document;
}
