import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router } from '@angular/router';
import { HttpErrorResponse } from '@angular/common/http';
import { switchMap } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { I18nService } from '../../core/i18n.service';
import { errorMessage, lockedMinutes } from '../../core/api-error';
import { LoginBackdrop } from './login-backdrop';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    LoginBackdrop,
  ],
  templateUrl: './login.html',
  styleUrl: './login.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  protected readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', Validators.required],
    password: ['', Validators.required],
    rememberMe: [false],
  });
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected submit(): void {
    if (this.form.invalid || this.busy()) {
      this.form.markAllAsTouched();
      return;
    }
    const { username, password, rememberMe } = this.form.getRawValue();
    this.busy.set(true);
    this.error.set(null);
    this.auth
      .login(username.trim(), password, rememberMe)
      .pipe(switchMap(() => this.auth.loadProfile()))
      .subscribe({
        next: () => void this.router.navigate(['/']),
        error: (e: unknown) => {
          this.busy.set(false);
          this.form.controls.password.reset('');
          if (e instanceof HttpErrorResponse && (e.status === 401 || e.status === 403)) {
            this.error.set(this.i18n.t('login.invalid'));
          } else if (lockedMinutes(e) !== null) {
            this.error.set(this.i18n.t('login.locked').replace('{minutes}', String(lockedMinutes(e))));
          } else if (e instanceof HttpErrorResponse && e.status === 429) {
            this.error.set(this.i18n.t('login.tooMany'));
          } else {
            this.error.set(errorMessage(e, this.i18n.t('login.failed')));
          }
          this.auth.expire();
        },
      });
  }
}
