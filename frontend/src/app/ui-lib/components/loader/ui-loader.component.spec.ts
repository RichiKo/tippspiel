import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UiLoaderComponent } from './ui-loader.component';

describe('UiLoaderComponent', () => {
  let fixture: ComponentFixture<UiLoaderComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [UiLoaderComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(UiLoaderComponent);
  });

  it('renders the supplied football animation and announces the translated loading status', () => {
    fixture.componentRef.setInput('label', 'Завантаження');
    fixture.componentRef.setInput('size', 'lg');
    fixture.detectChanges();

    const element = fixture.nativeElement.querySelector('.ui-loader') as HTMLElement;
    const ball = element.querySelector('.ui-loader__ball') as HTMLElement;

    expect(element.getAttribute('role')).toBe('status');
    expect(element.textContent).toContain('Завантаження');
    expect(ball.querySelector('img')?.getAttribute('src')).toBe('assets/branding/football-loader.svg');
    expect(ball.querySelector('source')?.getAttribute('srcset')).toBe('assets/branding/football-loader-ball.svg');
    expect(ball.getAttribute('aria-hidden')).toBe('true');
    expect(element.classList).toContain('ui-loader--lg');
    expect(getComputedStyle(element.querySelector('.ui-loader__label')!).color).toBe('rgb(14, 122, 85)');
    expect(getComputedStyle(ball).animationName).toBe('none');
  });

  it('renders a decorative small spinner for busy buttons', () => {
    fixture.componentRef.setInput('size', 'sm');
    fixture.detectChanges();

    const element = fixture.nativeElement.querySelector('.ui-loader') as HTMLElement;
    expect(element.classList).toContain('ui-loader--sm');
    expect(element.getAttribute('aria-hidden')).toBe('true');
    expect(element.getAttribute('role')).toBeNull();
    const ball = element.querySelector('.ui-loader__ball') as HTMLElement;
    expect(ball.classList).toContain('ui-loader__ball--compact');
    expect(ball.querySelector('img')?.getAttribute('src')).toBe('assets/branding/football-loader-ball.svg');
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      expect(getComputedStyle(ball).animationName).toContain('ui-football-spin');
    }
  });

  it('centers a larger page loader in the viewport', () => {
    fixture.componentRef.setInput('label', 'Завантаження');
    fixture.componentRef.setInput('size', 'lg');
    fixture.componentRef.setInput('page', true);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const viewport = host.getBoundingClientRect();
    const element = host.querySelector('.ui-loader') as HTMLElement;
    const content = element.getBoundingClientRect();
    const ball = element.querySelector('.ui-loader__ball') as HTMLElement;

    expect(getComputedStyle(host).position).toBe('fixed');
    expect(viewport.top).toBe(0);
    expect(viewport.left).toBe(0);
    expect(viewport.height).toBeCloseTo(document.documentElement.clientHeight, 0);
    expect(viewport.width).toBeCloseTo(document.documentElement.clientWidth, 0);
    expect(content.top + content.height / 2).toBeCloseTo(viewport.height / 2, 0);
    expect(content.left + content.width / 2).toBeCloseTo(viewport.width / 2, 0);
    expect(ball.getBoundingClientRect().height).toBe(
      window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 76 : 232,
    );
  });
});
