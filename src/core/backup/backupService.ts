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
  const backupAt = Date.now();
  await db.appSettings.bulkPut([
    { key: 'lastBackupAt', value: backupAt, updatedAt: backupAt },
    { key: 'changesSinceBackup', value: 0, updatedAt: backupAt },
  ]);

  // فایل پشتیبان نیز باید وضعیت نهایی تنظیمات پشتیبان‌گیری را داشته باشد.
  envelope.data.appSettings = [
    ...envelope.data.appSettings.filter(
      (item) => item.key !== 'lastBackupAt' && item.key !== 'changesSinceBackup'
    ),
    { key: 'lastBackupAt', value: backupAt, updatedAt: backupAt },
    { key: 'changesSinceBackup', value: 0, updatedAt: backupAt },
  ];

  const json = JSON.stringify(envelope, null, 2);
  const safeDate = envelope.exportedJalali.replace(/\\//g, '-');
  const filename = `moallem-yar-backup-${safeDate}.json`;
  const blob = new Blob([json], { type: 'application/json' });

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
        // اگر کاربر کنسل کرد، دانلود معمولی انجام شود.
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
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

export function validateBackupJson(rawText: string): BackupEnvelope {
  const parsed = JSON.parse(rawText) as Partial<BackupEnvelope>;
  const data = parsed?.data;

  if (
    !parsed ||
    parsed.app !== 'moallem-yar' ||
    !data ||
    !Array.isArray(data.classes) ||
    !Array.isArray(data.students) ||
    !Array.isArray(data.moduleRecords) ||
    !Array.isArray(data.moduleSettings) ||
    (data.appSettings !== undefined && !Array.isArray(data.appSettings))
  ) {
    throw new Error('فایل انتخاب‌شده معتبر نیست یا متعلق به معلم‌یار نمی‌باشد.');
  }

  return {
    ...(parsed as BackupEnvelope),
    data: {
      classes: data.classes,
      students: data.students,
      moduleRecords: data.moduleRecords,
      moduleSettings: data.moduleSettings,
      appSettings: data.appSettings ?? [],
    },
  };
}

/**
 * ادغام هوشمند بر اساس جدیدترین updatedAt؛ تنظیمات برنامه نیز با کلید یکتای خود ادغام می‌شوند.
 */
export async function restoreBackup(
  envelope: BackupEnvelope,
  mode: 'merge' | 'replace'
): Promise<{ addedOrUpdated: number }> {
  let count = 0;
  const incomingAppSettings = envelope.data.appSettings ?? [];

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
          db.appSettings.clear(),
        ]);

        await Promise.all([
          db.classes.bulkPut(envelope.data.classes ?? []),
          db.students.bulkPut(envelope.data.students ?? []),
          db.moduleRecords.bulkPut(envelope.data.moduleRecords ?? []),
          db.moduleSettings.bulkPut(envelope.data.moduleSettings ?? []),
          db.appSettings.bulkPut(incomingAppSettings),
        ]);

        count =
          (envelope.data.classes?.length ?? 0) +
          (envelope.data.students?.length ?? 0) +
          (envelope.data.moduleRecords?.length ?? 0) +
          (envelope.data.moduleSettings?.length ?? 0) +
          incomingAppSettings.length;
      } else {
        const mergeById = async <T extends { id: string; updatedAt: number }>(
          table: {
            get: (id: string) => Promise<T | undefined>;
            put: (item: T) => Promise<unknown>;
          },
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

        for (const item of incomingAppSettings) {
          const existing = await db.appSettings.get(item.key);
          if (!existing || (item.updatedAt ?? 0) > (existing.updatedAt ?? 0)) {
            await db.appSettings.put(item);
            count++;
          }
        }
      }

      const restoredAt = Date.now();
      await db.appSettings.bulkPut([
        { key: 'lastBackupAt', value: restoredAt, updatedAt: restoredAt },
        { key: 'changesSinceBackup', value: 0, updatedAt: restoredAt },
      ]);
    }
  );

  eventBus.emit('data:restored', { mode });
  return { addedOrUpdated: count };
}
