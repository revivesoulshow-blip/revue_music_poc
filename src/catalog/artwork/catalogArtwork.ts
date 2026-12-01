import type { ImageSourcePropType } from 'react-native';

export const catalogArtwork = {
  sevenTrumpets: require('./cover-01.jpg'),
  stillStanding: require('./cover-02.jpg'),
  blessedFiReal: require('./cover-03.jpg'),
  zari: require('./cover-05.jpg'),
  loveDontRun: require('./cover-06.jpg'),
  kingdomAfterDark: require('./cover-07.jpg'),
  chosenAndRoyal: require('./cover-08.jpg'),
  blessingsOnMe: require('./cover-09.jpg'),
  gospelWorship: require('./cover-10.jpg'),
} satisfies Record<string, ImageSourcePropType>;

export const topGlow: ImageSourcePropType = require('./glow-form.png');
