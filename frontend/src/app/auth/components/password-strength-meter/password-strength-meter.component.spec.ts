import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  PasswordStrengthMeterComponent,
  passwordStrength,
} from './password-strength-meter.component';

describe('PasswordStrengthMeterComponent', () => {
  let fixture: ComponentFixture<PasswordStrengthMeterComponent>;

  const activeSegments = () =>
    fixture.nativeElement.querySelectorAll('.strength-meter span.is-active').length;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [PasswordStrengthMeterComponent] }).compileComponents();
    fixture = TestBed.createComponent(PasswordStrengthMeterComponent);
  });

  it('scores length, uppercase, digit and special character', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('abcdefgh')).toBe(1);
    expect(passwordStrength('Abcdefgh')).toBe(2);
    expect(passwordStrength('Abcdefg1')).toBe(3);
    expect(passwordStrength('Abcdef1!')).toBe(4);
  });

  it('renders four segments and activates one per point', () => {
    fixture.componentRef.setInput('password', 'Abcdefg1');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.strength-meter span').length).toBe(4);
    expect(activeSegments()).toBe(3);
    expect(fixture.nativeElement.querySelector('.strength-meter').getAttribute('data-score')).toBe('3');
  });

  it('treats null as an empty password', () => {
    fixture.componentRef.setInput('password', null);
    fixture.detectChanges();
    expect(activeSegments()).toBe(0);
  });
});
