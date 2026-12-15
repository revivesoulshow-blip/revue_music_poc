import { useMemo } from 'react';
import { useCatalog } from '../../../catalog/CatalogProvider';
import { useLibrary } from '../LibraryContext';
import { AddSongsSheet } from './LibrarySheets';

// Adds songs from the live catalogue, the same set that Search looks through.
export function CatalogueSongsSheet(
  props: Omit<
    React.ComponentProps<typeof AddSongsSheet>,
    'songs' | 'status' | 'onRetry' | 'searchable'
  >,
) {
  const { songFor } = useLibrary();
  const load = useCatalog('library:songs', source => source.searchIndex());
  const songs = useMemo(
    () =>
      (load.data?.records ?? []).flatMap(item => {
        const song = item.kind === 'Songs' ? songFor(item) : undefined;
        return song ? [song] : [];
      }),
    [load.data, songFor],
  );
  return (
    <AddSongsSheet
      {...props}
      songs={songs}
      status={load.status}
      onRetry={load.retry}
      searchable
    />
  );
}
