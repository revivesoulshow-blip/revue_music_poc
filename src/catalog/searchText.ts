// Phone keyboards type curly quotes, and stored titles may have either kind or
// accents that members leave out. Fold both sides before comparing.
export const foldText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u2018\u2019\u201B\u02BC\u0060\u00B4]/g, "'")
    .replace(/[\u201C\u201D\u201E]/g, '"')
    .toLowerCase();
