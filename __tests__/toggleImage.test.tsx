import { Image, StyleSheet } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ToggleImage } from '../src/components/ToggleImage';

it('changes which picture shows without changing any picture’s source', async () => {
  let view!: ReactTestRenderer;
  const show = (active: boolean) =>
    act(async () => {
      const picture = (
        <ToggleImage
          active={active}
          on={{ uri: 'pause' }}
          off={{ uri: 'play' }}
          style={{ width: 32 }}
        />
      );
      if (view) view.update(picture);
      else view = create(picture);
    });
  const images = () => view.root.findAllByType(Image);
  const shown = () =>
    images()
      .filter(image => StyleSheet.flatten(image.props.style).opacity !== 0)
      .map(image => image.props.source.uri);

  await show(false);
  const before = images();
  expect(shown()).toEqual(['play']);
  await show(true);
  expect(shown()).toEqual(['pause']);
  // That would let iOS reuse the hidden picture's view.
  images().forEach(image =>
    expect(StyleSheet.flatten(image.props.style).display).toBeUndefined(),
  );
  images().forEach((image, i) => expect(image).toBe(before[i]));
  expect(images().map(image => image.props.source.uri)).toEqual([
    'play',
    'pause',
  ]);
  await act(() => view.unmount());
});
