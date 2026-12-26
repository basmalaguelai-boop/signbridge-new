const WINDOW_MS = 9000;

// Signs arrive one word at a time. Consecutive lines from the same side, close
// in time, are read back as one running sentence.
export function groupCaptions(lines = [], maxGroups = 3) {
  const groups = [];

  lines.forEach((line) => {
    const at = new Date(line.createdAt || 0).getTime();
    const last = groups[groups.length - 1];
    const lastName = last ? new Date(last.createdAt).getTime() : 0;

    if (last && last.source === line.source && Math.abs(at - lastName) < WINDOW_MS) {
      last.text = `${last.text} ${line.text}`;
      last.createdAt = line.createdAt || last.createdAt;
      last.id = line.id ?? last.id;
      return;
    }

    groups.push({ id: line.id, source: line.source, text: line.text, createdAt: line.createdAt || 0 });
  });

  return groups.slice(-maxGroups);
}