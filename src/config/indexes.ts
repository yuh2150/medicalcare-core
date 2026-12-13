import {
  AssistantHealthRecordSchema,
  AssistantReminderSchema,
  AssistantDraftSchema,
  AssistantSpecialtyRouteSchema,
} from '../modules/assistant/assistant.schemas';
import { ManagedDocumentSchema } from '../modules/documents/document.schema';
import {
  ArticleSchema,
  AuditSchema,
  MediaSchema,
  ContactSchema,
  OrderSchema,
} from '../modules/content/content.schemas';
import { Connection, mongo } from 'mongoose';
import { DoctorSchema } from '../modules/doctors/schemas/doctor.schema';
import { SpecialistSchema } from '../modules/specialists/schemas/specialist.schema';
import { UserSchema } from '../modules/users/schemas/user.schema';
import { PlanSchema } from '../modules/plans/schemas/plan.schema';
import { AppointmentSchema } from '../modules/appointments/schemas/appointment.schema';

const definitions = [
  { collection: 'documents', schema: ManagedDocumentSchema },
  {
    collection: 'assistant_specialty_routes',
    schema: AssistantSpecialtyRouteSchema,
  },
  {
    collection: 'assistant_health_records',
    schema: AssistantHealthRecordSchema,
  },
  { collection: 'assistant_reminders', schema: AssistantReminderSchema },
  { collection: 'assistant_clinical_drafts', schema: AssistantDraftSchema },
  { collection: 'doctors', schema: DoctorSchema },
  { collection: 'specialists', schema: SpecialistSchema },
  { collection: 'media', schema: MediaSchema },
  { collection: 'contacts', schema: ContactSchema },
  { collection: 'orders', schema: OrderSchema },
  { collection: 'articles', schema: ArticleSchema },
  { collection: 'audit_events', schema: AuditSchema },
  { collection: 'users', schema: UserSchema },
  { collection: 'plans', schema: PlanSchema },
  { collection: 'appointments', schema: AppointmentSchema },
];

export async function provisionIndexes(
  connection: Connection,
  apply = false,
): Promise<string[]> {
  if (!connection.db) throw new Error('Database is not connected');
  const pending: string[] = [];
  for (const { collection, schema } of definitions) {
    const databaseCollection = connection.db.collection(collection);
    const existing: mongo.IndexDescriptionInfo[] = await databaseCollection
      .listIndexes()
      .toArray()
      .catch((error: unknown): mongo.IndexDescriptionInfo[] => {
        if (error instanceof mongo.MongoServerError && error.code === 26)
          return [];
        throw error;
      });
    for (const [keys, options] of schema.indexes()) {
      const name =
        options.name ??
        Object.entries(keys)
          .map(([key, direction]) => `${key}_${String(direction)}`)
          .join('_');
      const installed = existing.find((index) => index.name === name);
      if (installed) {
        if (
          JSON.stringify(installed.key) !== JSON.stringify(keys) ||
          Boolean(installed.unique) !== Boolean(options.unique) ||
          JSON.stringify(installed.partialFilterExpression) !==
            JSON.stringify(options.partialFilterExpression)
        )
          throw new Error(
            `Index ${collection}.${name} has unexpected options; review migration before changing it`,
          );
        continue;
      }
      pending.push(`${collection}.${name}`);
      // Additive only: no dropIndexes/syncIndexes, deletes, or automatic data rewrites.
      if (apply)
        await databaseCollection.createIndex(
          Object.entries(keys).map(([field, direction]): [string, 1 | -1] => {
            if (direction !== 1 && direction !== -1)
              throw new Error('This migration accepts ordered indexes only');
            return [field, direction];
          }),
          {
            name,
            unique: Boolean(options.unique),
            ...(options.sparse !== undefined ? { sparse: options.sparse } : {}),
            ...(options.partialFilterExpression
              ? { partialFilterExpression: options.partialFilterExpression }
              : {}),
          },
        );
    }
  }
  return pending;
}
