import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { LoginComponent } from './login/login.component';
import { RegisterComponent } from './register/register.component';
import { MaterialModule } from '../../material.module';
import { TranslateModule } from '@ngx-translate/core';

@Component({
  selector: 'app-auth-landing',
  standalone: true,
  imports: [LoginComponent, RegisterComponent, MaterialModule, TranslateModule, RouterLink],
  templateUrl: './auth-landing.component.html',
  styleUrls: ['./auth-landing.component.scss'],
})
export class AuthLandingComponent {
  private readonly route = inject(ActivatedRoute);
  showLogin = this.route.snapshot.queryParamMap.get('mode') !== 'register';
  switchToRegister() {
    this.showLogin = false;
  }
  switchToLogin() {
    this.showLogin = true;
  }
}
