export function shareCardStats(data = {}) {
  return [
    { label: 'LEVEL', value: String(Number(data.level) || 1) },
    { label: 'TOTAL XP', value: `${(Number(data.xp) || 0).toLocaleString()} XP` },
    { label: 'STREAK', value: `${Number(data.streak) || 0} days` },
    { label: 'RANK', value: data.rank ? `#${data.rank}` : 'Learner' },
  ];
}

export function createShareCardBlob(data = {}) {
  if (typeof document === 'undefined') return Promise.reject(new Error('Image cards are only available in a browser.'));
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 630;
  const context = canvas.getContext('2d');
  if (!context) return Promise.reject(new Error('Your browser could not create the share image.'));

  const styles = getComputedStyle(document.documentElement);
  const accent = styles.getPropertyValue('--color-accent').trim() || '#DC2626';
  const primary = styles.getPropertyValue('--color-text-primary').trim() || '#1D1D1F';
  const secondary = styles.getPropertyValue('--color-text-secondary').trim() || '#6E6E73';
  const surface = styles.getPropertyValue('--color-bg-surface').trim() || '#FFFFFF';
  const background = styles.getPropertyValue('--color-bg-base').trim() || '#F5F5F7';

  context.fillStyle = background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = surface;
  context.beginPath();
  context.roundRect(36, 36, 1128, 558, 32);
  context.fill();
  context.fillStyle = accent;
  context.beginPath();
  context.roundRect(36, 36, 12, 558, 6);
  context.fill();

  context.fillStyle = accent;
  context.font = '700 22px system-ui, sans-serif';
  context.fillText('TUX TUTOR', 86, 104);
  context.fillStyle = secondary;
  context.font = '600 18px system-ui, sans-serif';
  context.fillText(data.worldCompleted ? 'WORLD COMPLETED' : 'LINUX LEARNING MILESTONE', 86, 160);
  context.fillStyle = primary;
  context.font = '700 52px system-ui, sans-serif';
  context.fillText(String(data.name || 'Linux learner').slice(0, 28), 86, 226);
  context.fillStyle = secondary;
  context.font = '400 23px system-ui, sans-serif';
  context.fillText(data.worldCompleted ? `Completed ${data.worldCompleted}` : 'Building real Linux skills, one mission at a time.', 86, 273);

  const stats = shareCardStats(data);
  stats.forEach((stat, index) => {
    const x = 86 + index * 264;
    const y = 360;
    context.fillStyle = background;
    context.beginPath();
    context.roundRect(x, y, 238, 132, 20);
    context.fill();
    context.fillStyle = secondary;
    context.font = '600 15px system-ui, sans-serif';
    context.fillText(stat.label, x + 20, y + 36);
    context.fillStyle = primary;
    context.font = '700 29px system-ui, sans-serif';
    context.fillText(stat.value, x + 20, y + 83);
  });

  context.fillStyle = secondary;
  context.font = '400 16px system-ui, sans-serif';
  context.fillText('tux-tutor', 86, 548);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error('Could not export the share image.')), 'image/png');
  });
}

export async function downloadShareCard(data) {
  const blob = await createShareCardBlob(data);
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = 'tux-tutor-achievement.png';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
