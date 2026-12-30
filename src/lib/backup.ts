import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export async function saveProgressBackup(json: string, filename = 'sight-words-progress.json'): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    return 'Progress file downloaded.';
  }

  const written = await Filesystem.writeFile({
    path: filename,
    data: json,
    directory: Directory.Cache,
    encoding: Encoding.UTF8,
  });

  await Share.share({
    title: 'Sight Words progress',
    text: 'Progress backup for both boys.',
    url: written.uri,
    dialogTitle: 'Save progress backup',
  });
  return 'Choose where to save the progress file.';
}
