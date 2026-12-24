// The queue is edited by position, from the queue screen as well as while audio
// links are prepared. Two edits at once would move or remove the wrong song, so
// they take turns. Keep network requests outside: everything else waits.
// An edit must not call withQueue itself.

let last: Promise<unknown> = Promise.resolve();

export function withQueue<T>(edit: () => Promise<T>): Promise<T> {
  const result = last.then(edit);
  last = result.catch(() => {});
  return result;
}
