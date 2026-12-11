import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useToast } from '../../../components/Toast';
import { useLocalLibrary } from '../../library/LocalLibrary';
import { findCatalogueSong } from '../../library/libraryData';
import { LibraryArt } from '../../library/presentation/LibraryParts';
import { OptionsSheet } from '../../library/presentation/LibrarySheets';
import type { ImageSourcePropType } from 'react-native';

export type CatalogOptionTrack = {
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
  const { data, toggle } = useLocalLibrary();
  const toast = useToast();
  const song = findCatalogueSong(track.title, track.subtitle);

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
            if (song) toggle('songs', song.id);
            else toast.defer('Saving this track');
          },
        },
        {
          title: 'Share',
          icon: require('../../player/assets/option-share.png'),
          onPress: () => {
            onClose();
            toast.defer('Sharing');
          },
        },
      ]}
    />
  );
}
