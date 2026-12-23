// Shows problems while developing. Release builds record nothing: what a member
// plays must not be kept in a log. Audio links are secrets, so they are cut out.
export function devLog(text: string) {
  if (__DEV__) console.warn(text.replace(/https?:\/\/\S+/gi, '[link]'));
}
