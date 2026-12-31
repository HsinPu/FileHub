import { Type, type Static } from 'typebox';
import { ResourceSchema, ResourceQuerySchema } from './files.js';

export const TEXT_PAGE_BYTES = 65536;
export const PreviewContentQuerySchema = Type.Object({
  ...ResourceQuerySchema.properties,
  page: Type.Optional(Type.String({ pattern: '^[1-9][0-9]{0,11}$' })),
}, { additionalProperties: false });
export const PreviewResponseSchema = Type.Object({
  resource: ResourceSchema,
  kind: Type.Union([Type.Literal('image'), Type.Literal('text'), Type.Literal('pdf'), Type.Literal('unsupported')]),
  reason: Type.Union([Type.Literal('supported'), Type.Literal('type'), Type.Literal('size'), Type.Literal('invalid')]),
}, { additionalProperties: false });
export type PreviewResponse = Static<typeof PreviewResponseSchema>;
