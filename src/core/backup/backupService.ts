import { db } from '../db/database';
import type {
  AppSettingRecord,
  ClassRoom,
  ModuleRecord,
  ModuleSetting,
  Student,
} from '../types/core';
import { todayJalali } from '../../sdk/jalali';
import { eventBus } from '../event-bus/eventBus';

export interface BackupEnvelope {
  app: 'moallem-yar';
  schemaVersion: number;
  exportedAt: number;
  exportedJalali: string;
  stats: {
    classes: number;
    students: number;
    moduleRecords: number;
  };
  data: {
    classes: ClassRoom[];
    students: Student[];
    moduleRecords: ModuleRecord[];
    moduleSettings: ModuleSetting[];
    appSettings: AppSettingRecord[];
  };
}

export async function createBackupEnvelope(): Promise<BackupEnvelope> {
  const [classes, students, moduleRecords, moduleSettings, appSettings] = await Promise.all([
    db.classes.toArray(),
    db.students.toArray(),
    db.moduleRecords.toArray(),
    db.moduleSettings.toArray(),
    db.appSettings.toArray(),
  ]);

  return {
    app: 'moallem-yar',
    schemaVersion: 1,
    exportedAt: Date.now(),
    exportedJalali: todayJalali(),
    stats: {
      classes: classes.filter((c) => !c.deletedAt).length,
      students: students.filter((s) => !s.deletedAt).length,
      moduleRecords: moduleRecords.filter((r) => !r.deletedAt).length,
    },
    data: { classes, students, moduleRecords, moduleSettings, appSettings },
  };
}

export async function exportBackupFile(preferShare = false): Promise<'shared' | 'downloaded'> {
  const envelope = await createBackupEnvelope();
  const json = JSON.stringify(envelope, null, 2);
  const safeDate = envelope.exportedJalali.replace(/\//g, '-');
  const filename = `moallem-yar-backup-${safeDate}.json`;
  const blob = new Blob([json], { type: 'application/json' });

  await db.appSettings.bulkPut([
    { key: 'lastBackupAt', value: Date.now(), updatedAt: Date.now() },
    { key: 'changesSinceBackup', value: 0, updatedAt: Date.now() },
  ]);

  if (preferShare && typeof navigator !== 'undefined' && navigator.share && navigator.canShare) {
    const file = new File([blob], filename, { type: 'application/json' });
    if (navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          title: 'پشتیبان معلم‌یار',
          text: `فایل پشتیبان کامل معلم‌یار (${envelope.exportedJalali})`,
          files: [file],
        });
        return 'shared';
      } catch {
        // اگر کاربر کنسل کرد، دانلود معمولی انجام شود
      }
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return 'downloaded';
}

export function validateBackupJson(rawText: string): BackupEnvelope {
  const parsed = JSON.parse(rawText) as BackupEnvelope;
  if (!parsed || parsed.app !== 'moallem-yar' || !parsed.data) {
    throw new Error('فایل انتخاب‌شده معتبر نیست یا متعلق به معلم‌یار نمی‌باشد.');
  }
  return parsed;
}

/**
 * ادغام هوشمند (Merge) بر اساس جدیدترین updatedAt برای همگام‌سازی بدون خطا بین گوشی و لپ‌تاپ
 */
export async function restoreBackup(
  envelope: BackupEnvelope,
  mode: 'merge' | 'replace'
): Promise<{ addedOrUpdated: number }> {
  let count = 0;

  await db.transaction(
    'rw',
    [db.classes, db.students, db.moduleRecords, db.moduleSettings, db.appSettings],
    async () => {
      if (mode === 'replace') {
        await Promise.all([
          db.classes.clear(),
          db.students.clear(),
          db.moduleRecords.clear(),
          db.moduleSettings.clear(),
        ]);
        await db.classes.bulkPut(envelope.data.classes ?? []);
        await db.students.bulkPut(envelope.data.students ?? []);
        await db.moduleRecords.bulkPut(envelope.data.moduleRecords ?? []);
        await db.moduleSettings.bulkPut(envelope.data.moduleSettings ?? []);
        count =
          (envelope.data.classes?.length ?? 0) +
          (envelope.data.students?.length ?? 0) +
          (envelope.data.moduleRecords?.length ?? 0);
      } else {
        const mergeById = async <T extends { id: string; updatedAt: number }>(
          table: { get: (id: string) => Promise<T | undefined>; put: (item: T) => Promise<unknown> },
          incoming: T[]
        ) => {
          for (const item of incoming) {
            const existing = await table.get(item.id);
            if (!existing || (item.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
              await table.put(item);
              count++;
            }
          }
        };

        await mergeById(db.classes, envelope.data.classes ?? []);
        await mergeById(db.students, envelope.data.students ?? []);
        await mergeById(db.moduleRecords, envelope.data.moduleRecords ?? []);
        await mergeById(db.moduleSettings, envelope.data.moduleSettings ?? []);
      }

      await db.appSettings.put({
        key: 'lastBackupAt',
        value: Date.now(),
        updatedAt: Date.now(),
      });
      await db.appSettings.put({
        key: 'changesSinceBackup',
        value: 0,
        updatedAt: Date.now(),
      });
    }
  );

  eventBus.emit('data:restored', { mode });
  return { addedOrUpdated: count };
}
