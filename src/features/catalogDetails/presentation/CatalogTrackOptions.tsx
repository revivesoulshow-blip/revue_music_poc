import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToast } from '../../../components/Toast';
import { useLinks } from '../../../links';
import { useLibrary } from '../../library/LibraryContext';
import { LibraryArt } from '../../library/presentation/LibraryParts';
import { OptionsSheet } from '../../library/presentation/LibrarySheets';
import type { ImageSourcePropType } from 'react-native';

export type CatalogOptionTrack = {
  id?: string;
  title: string;
  subtitle: string;
  artwork?: ImageSourcePropType;
};

export function CatalogTrackOptions({
  track,
  onClose,
}: {
  track: CatalogOptionTrack;
  onClose: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const { data, songFor, toggleSong } = useLibrary();
  const toast = useToast();
  const links = useLinks();
  const song = songFor(track);

  return (
    <OptionsSheet
      inset={bottom}
      title={track.title}
      subtitle={track.subtitle}
      artwork={<LibraryArt artwork={track.artwork} size={48} />}
      onClose={onClose}
      options={[
        {
          title:
            song && data.songs.includes(song.id)
              ? 'Remove from Favorites'
              : 'Add to Favorites',
          icon: require('../../player/assets/option-heart.png'),
          onPress: () => {
            onClose();
            if (song) toggleSong(song);
            else toast.defer('Saving this track');
          },
        },
        {
          title: 'Share',
          icon: require('../../player/assets/option-share.png'),
          onPress: () => {
            onClose();
            links.share(
              {
                kind: 'track',
                id: track.id,
                title: track.title,
                by: track.subtitle,
              },
              { afterSheet: true },
            );
          },
        },
      ]}
    />
  );
}
