import { useLiveQuery } from 'dexie-react-hooks';
import { db, generateId, incrementChangeCounter } from '../core/db/database';
import type { ModuleRecord } from '../core/types/core';

export function useModuleRecords(
  moduleId: string,
  classId?: string,
  filter?: { dateJalali?: string; type?: string; studentId?: string }
): ModuleRecord[] {
  const result = useLiveQuery(async () => {
    if (!classId) return [];
    let list = await db.moduleRecords
      .where('[moduleId+classId]')
      .equals([moduleId, classId])
      .toArray();
    list = list.filter((r) => !r.deletedAt);
    if (filter?.dateJalali) {
      list = list.filter((r) => r.dateJalali === filter.dateJalali);
    }
    if (filter?.type) {
      list = list.filter((r) => r.type === filter.type);
    }
    if (filter?.studentId) {
      list = list.filter((r) => r.studentId === filter.studentId);
    }
    return list.sort((a, b) => a.createdAt - b.createdAt);
  }, [moduleId, classId, filter?.dateJalali, filter?.type, filter?.studentId]);

  return result ?? [];
}

export function useStudentModuleRecords(moduleId: string, studentId: string): ModuleRecord[] {
  const result = useLiveQuery(async () => {
    const list = await db.moduleRecords
      .where('[moduleId+studentId]')
      .equals([moduleId, studentId])
      .toArray();
    return list.filter((r) => !r.deletedAt).sort((a, b) => b.updatedAt - a.updatedAt);
  }, [moduleId, studentId]);

  return result ?? [];
}

export async function saveModuleRecord(
  record: Omit<ModuleRecord, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'> & {
    id?: string;
    createdAt?: number;
    updatedAt?: number;
    deletedAt?: number | null;
  }
): Promise<string> {
  const now = Date.now();
  const id = record.id ?? generateId(record.moduleId.slice(0, 3));
  const existing = await db.moduleRecords.get(id);
  await db.moduleRecords.put({
    ...record,
    id,
    createdAt: existing?.createdAt ?? record.createdAt ?? now,
    updatedAt: now,
    deletedAt: null,
  });
  await incrementChangeCounter();
  return id;
}

export async function softDeleteModuleRecord(id: string): Promise<void> {
  const existing = await db.moduleRecords.get(id);
  if (!existing) return;
  await db.moduleRecords.put({
    ...existing,
    deletedAt: Date.now(),
    updatedAt: Date.now(),
  });
  await incrementChangeCounter();
}

export function useModuleSetting<T extends object>(
  settingId: string,
  defaultValue: T
): T {
  const rec = useLiveQuery(() => db.moduleSettings.get(settingId), [settingId]);
  return (rec?.value as unknown as T) ?? defaultValue;
}

export async function saveModuleSetting<T extends object>(
  settingId: string,
  moduleId: string,
  value: T
): Promise<void> {
  await db.moduleSettings.put({
    id: settingId,
    moduleId,
    value: value as unknown as Record<string, unknown>,
    updatedAt: Date.now(),
  });
}
