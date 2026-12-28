import * as migration_20260918_151419_initial from './20260918_151419_initial';
import * as migration_20261228_164830_totp from './20261228_164830_totp';

export const migrations = [
  {
    up: migration_20260918_151419_initial.up,
    down: migration_20260918_151419_initial.down,
    name: '20260918_151419_initial',
  },
  {
    up: migration_20261228_164830_totp.up,
    down: migration_20261228_164830_totp.down,
    name: '20261228_164830_totp'
  },
];
