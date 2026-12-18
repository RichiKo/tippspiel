import { registerDecorator, ValidationOptions } from 'class-validator';
import { exceedsPasswordMaxBytes } from '../password-reset.rules';

export function MaxPasswordBytes(
  options?: ValidationOptions,
): PropertyDecorator {
  return (target: object, propertyName: string | symbol): void => {
    registerDecorator({
      name: 'maxPasswordBytes',
      target: target.constructor,
      propertyName: String(propertyName),
      options,
      validator: {
        validate(value: unknown): boolean {
          return typeof value !== 'string' || !exceedsPasswordMaxBytes(value);
        },
      },
    });
  };
}
