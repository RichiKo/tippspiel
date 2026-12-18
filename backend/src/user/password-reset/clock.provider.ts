import { Provider } from '@nestjs/common';

export const CLOCK = Symbol('CLOCK');

export interface Clock {
  now(): Date;
}

export const clockProvider: Provider = {
  provide: CLOCK,
  useValue: { now: (): Date => new Date() } satisfies Clock,
};
