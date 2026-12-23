import { act, create } from 'react-test-renderer';
import { Image } from 'react-native';
import { mapGenre } from '../src/catalog/base44Mapping';
import { CoverBackdrop } from '../src/components/CoverBackdrop';

it('shows the design artwork when a genre image no longer loads', async () => {
  const genre = mapGenre({
    id: 'g',
    name: 'Soul/ Funk',
    image_url: 'https://example.test/expired.jpg',
  });
  let tree!: ReturnType<typeof create>;
  await act(async () => {
    tree = create(
      <CoverBackdrop
        artwork={genre.artwork}
        fallback={genre.fallback}
        stops={[[0, 0]]}
      />,
    );
  });
  const image = () => tree.root.findByType(Image).props;
  expect(image().source).toEqual({ uri: 'https://example.test/expired.jpg' });
  await act(async () => image().onError());
  expect(image().source).toBe(genre.fallback);
  expect(image().source).not.toBe(mapGenre({ id: 'x', name: 'Polka' }).artwork);
  await act(async () => tree.unmount());
});
