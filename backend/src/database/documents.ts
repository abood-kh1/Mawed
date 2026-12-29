import { Connection, Schema, InferSchemaType } from 'mongoose';
import { isUUID } from 'class-validator';

const uuid = {
  type: String,
  required: true,
  lowercase: true,
  validate: (v: string) => isUUID(v),
} as const;
const text = { type: String, required: true, trim: true } as const;
const options = {
  autoCreate: false,
  autoIndex: false,
  versionKey: false,
  strict: 'throw',
} as const;

// Reject common credential keys at any depth. Writers must also allowlist values.
function safe(value: unknown): boolean {
  if (!value || typeof value !== 'object') return true;
  return Object.entries(value).every(
    ([key, item]) =>
      !/(password|secret|token|api.?key|authorization|cookie|connection.?string|private.?key)/i.test(
        key,
      ) && safe(item),
  );
}
const metadata = {
  type: Schema.Types.Mixed,
  validate: (v: unknown) => !!v && typeof v === 'object' && !Array.isArray(v) && safe(v),
};

export const preferences = new Schema(
  {
    userId: uuid,
    theme: { type: String, enum: ['light', 'dark'], default: 'light', required: true },
    language: { type: String, enum: ['ar', 'en'], default: 'ar', required: true },
    emailNotifications: { type: Boolean, default: true, required: true },
  },
  { ...options, collection: 'user_preferences', timestamps: { createdAt: false, updatedAt: true } },
);
preferences.index({ userId: 1 }, { unique: true });

export const notifications = new Schema(
  {
    userId: uuid,
    type: text,
    title: text,
    message: text,
    data: metadata,
    isRead: { type: Boolean, default: false, required: true },
  },
  { ...options, collection: 'notifications', timestamps: { createdAt: true, updatedAt: false } },
);
notifications.index({ userId: 1, createdAt: -1 });

export const activities = new Schema(
  { userId: uuid, action: text, entityType: text, entityId: uuid, metadata },
  { ...options, collection: 'activity_logs', timestamps: { createdAt: true, updatedAt: false } },
);
activities.index({ entityType: 1, entityId: 1, createdAt: -1 });

export type Preference = InferSchemaType<typeof preferences>;
export type Notification = InferSchemaType<typeof notifications>;
export type Activity = InferSchemaType<typeof activities>;

export const models = [
  { name: 'Preference', schema: preferences },
  { name: 'Notification', schema: notifications },
  { name: 'Activity', schema: activities },
];
export function documents(c: Connection) {
  return {
    prefs: c.model('Preference', preferences),
    notices: c.model('Notification', notifications),
    logs: c.model('Activity', activities),
  };
}
export async function ensureIndexes(c: Connection, stage?: (value: string) => void) {
  for (const model of Object.values(documents(c))) {
    stage?.('createIndexes:' + model.collection.name);
    await model.createIndexes();
    stage?.('listIndexes:' + model.collection.name);
    const indexes = await model.listIndexes();
    stage?.('verifyIndexes:' + model.collection.name);
    for (const [key, opts] of model.schema.indexes()) {
      if (
        !indexes.some(
          (i) => JSON.stringify(i.key) === JSON.stringify(key) && !!i.unique === !!opts.unique,
        )
      )
        throw new Error('Missing index on ' + model.collection.name);
    }
  }
}
